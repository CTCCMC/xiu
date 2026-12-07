-- Rich posts for everyone, class promotion posts, downvotes, report thresholds, AI verdicts and a ranked feed.

-- Media: video and voice allowed for everyone, up to 100 MB.
update storage.buckets set file_size_limit = 104857600,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','image/heic',
    'audio/mpeg','audio/mp4','audio/m4a','audio/x-m4a','audio/aac','audio/webm','audio/ogg','audio/wav',
    'video/mp4','video/quicktime','video/webm']
where id = 'post-media';

alter table public.posts
  add column downvote_count int not null default 0,
  add column report_count int not null default 0,
  add column ai_label text check (ai_label in ('learning','social','offtopic','spam','unsafe')),
  add column ai_quality real,
  add column ai_reason text,
  add column ai_checked_at timestamptz;

-- Everyone may post any kind except 'lesson'; a class promotion (class_id set) must come from that class's creator.
drop policy "write own post" on public.posts;
create policy "write own post" on public.posts for insert with check (
  auth.uid() = author_id
  and kind <> 'lesson'
  and (class_id is null or exists (select 1 from public.classes c where c.id = class_id and c.creator_id = auth.uid()))
);

-- Downvotes ("không hữu ích")
create table public.post_downvotes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.post_downvotes enable row level security;
create policy "own downvotes read" on public.post_downvotes for select using (auth.uid() = user_id);
create policy "downvote" on public.post_downvotes for insert with check (auth.uid() = user_id);
create policy "undo downvote" on public.post_downvotes for delete using (auth.uid() = user_id);

create or replace function public.on_downvote() returns trigger language plpgsql security definer set search_path = public as $$
declare p public.posts;
begin
  if tg_op = 'INSERT' then
    update public.posts set downvote_count = downvote_count + 1 where id = new.post_id returning * into p;
    -- Community auto-hide: at least 5 downvotes and more downvotes than likes. A reviewer can restore it.
    if p.downvote_count >= 5 and p.downvote_count > p.like_count and p.status = 'visible' then
      update public.posts set status = 'hidden' where id = p.id;
      insert into public.reports (reporter, target_type, target_id, reason)
        values (new.user_id, 'post', p.id::text, 'auto: downvotes') on conflict do nothing;
    end if;
  else
    update public.posts set downvote_count = greatest(downvote_count - 1, 0) where id = old.post_id;
  end if;
  return null;
end $$;
revoke execute on function public.on_downvote() from public, anon, authenticated;
create trigger post_downvotes_count after insert or delete on public.post_downvotes for each row execute function public.on_downvote();

-- Reports: 3 distinct reports hide a post until a reviewer decides.
create or replace function public.on_report() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.target_type = 'post' then
    update public.posts set report_count = report_count + 1,
      status = case when report_count + 1 >= 3 and status = 'visible' then 'hidden' else status end
    where id = new.target_id::uuid;
  elsif new.target_type = 'comment' then
    update public.comments set status = 'hidden' where id = new.target_id::uuid
      and (select count(*) from public.reports r where r.target_type = 'comment' and r.target_id = new.target_id) >= 3;
  end if;
  return new;
end $$;
revoke execute on function public.on_report() from public, anon, authenticated;
create trigger reports_count after insert on public.reports for each row execute function public.on_report();

-- AI verdicts are written by the server (web /api/moderate) after a post is created.
create or replace function public.post_for_moderation(p_secret text, p_post uuid) returns public.posts
language plpgsql security definer set search_path = public as $$
declare p public.posts;
begin
  perform private.check_secret(p_secret);
  select * into p from public.posts where id = p_post;
  return p;
end $$;
revoke execute on function public.post_for_moderation(text, uuid) from public, authenticated;
grant execute on function public.post_for_moderation(text, uuid) to anon;

create or replace function public.set_ai_verdict(p_secret text, p_post uuid, p_label text, p_quality real, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform private.check_secret(p_secret);
  update public.posts set ai_label = p_label, ai_quality = p_quality, ai_reason = p_reason, ai_checked_at = now(),
    status = case when p_label in ('unsafe','spam') then 'hidden' else status end
  where id = p_post;
  if p_label in ('unsafe','spam') then
    insert into public.reports (reporter, target_type, target_id, reason)
      select author_id, 'post', id::text, 'ai: ' || p_label || ' · ' || coalesce(p_reason, '') from public.posts where id = p_post
    on conflict do nothing;
  end if;
end $$;
revoke execute on function public.set_ai_verdict(text, uuid, text, real, text) from public, authenticated;
grant execute on function public.set_ai_verdict(text, uuid, text, real, text) to anon;

-- Ranked feed. Engagement (likes, uses, comments, minus downvotes) decays with age; learning content and
-- characters the viewer is studying are boosted; off-topic content is pushed down; unsafe or spam never shows.
create or replace function public.feed_posts(p_limit int default 30, p_offset int default 0)
returns setof public.posts language sql stable security invoker set search_path = public as $$
  with mine as (select item_id from public.cards where user_id = auth.uid() and item_type = 'char')
  select p.* from public.posts p
  where p.status = 'visible' and coalesce(p.ai_label, 'learning') not in ('unsafe','spam')
  order by (
    (1 + p.like_count + 3 * p.use_count + 0.5 * p.comment_count - 2 * p.downvote_count)
    / power(extract(epoch from (now() - p.created_at)) / 3600 + 2, 1.4)
    * case p.ai_label when 'learning' then 1.5 when 'social' then 1.0 when 'offtopic' then 0.2 else 1.0 end
    * (0.6 + coalesce(p.ai_quality, 0.5))
    * case when p.hanzi in (select item_id from mine) then 1.6 else 1 end
    * case when p.class_id is not null then 0.8 else 1 end
  ) desc
  limit p_limit offset p_offset;
$$;
grant execute on function public.feed_posts(int, int) to authenticated;
