-- Xiu: initial schema
-- Content (characters, words, components) is public read-only; user data is protected by RLS.

create extension if not exists pgcrypto;

-- ---------- content ----------
create table public.characters (
  hanzi text primary key,
  level int not null,
  ord int not null,
  pinyin text not null,
  pinyin_num text not null,
  hanviet text,
  meaning text,
  en text,
  traditional text,
  components jsonb not null default '[]',
  radical text,
  strokes int,
  scene jsonb,
  examples text[] not null default '{}',
  default_post_id uuid,
  status text not null default 'draft' check (status in ('draft','reviewed'))
);
create index on public.characters (level, ord);

create table public.words (
  word text primary key,
  level int not null,
  pinyin text not null,
  hanviet text,
  meaning text,
  transfer text,
  transfer_note text,
  pos text,
  status text not null default 'draft' check (status in ('draft','reviewed'))
);

create table public.components (
  glyph text primary key,
  name text,
  hanviet text,
  meaning text,
  uses int not null default 0,
  examples text,
  status text not null default 'draft' check (status in ('draft','reviewed'))
);

-- ---------- people ----------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  handle text unique not null,
  display_name text not null,
  seal_char text not null default '学',
  seal_style text not null default 'son-do',
  birth_year int,
  invite_code text unique not null default upper(substr(md5(random()::text), 1, 7)),
  referred_by uuid references public.profiles(id),
  streak_freezes int not null default 1,
  is_creator boolean not null default false,
  creator_verified boolean not null default false,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare base text;
begin
  base := lower(regexp_replace(coalesce(new.raw_user_meta_data->>'handle', split_part(new.email, '@', 1), 'hocvien'), '[^a-z0-9_]', '', 'g'));
  if base = '' then base := 'hocvien'; end if;
  insert into public.profiles (id, handle, display_name)
  values (new.id, base || '_' || substr(new.id::text, 1, 4), coalesce(new.raw_user_meta_data->>'display_name', base));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.subscriptions (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  platform text not null check (platform in ('ios','android','web','gift')),
  product text not null,
  status text not null check (status in ('active','trial','grace','expired','cancelled')),
  expires_at timestamptz,
  updated_at timestamptz not null default now()
);

create or replace function public.is_pro(uid uuid) returns boolean language sql stable as $$
  select exists (select 1 from public.subscriptions s where s.user_id = uid
    and s.status in ('active','trial','grace') and (s.expires_at is null or s.expires_at > now()));
$$;

-- ---------- learning ----------
create table public.cards (
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_type text not null check (item_type in ('char','word','sentence','class')),
  item_id text not null,
  due timestamptz not null default now(),
  stability double precision not null default 0,
  difficulty double precision not null default 0,
  elapsed_days int not null default 0,
  scheduled_days int not null default 0,
  learning_steps int not null default 0,
  reps int not null default 0,
  lapses int not null default 0,
  state int not null default 0,
  last_review timestamptz,
  primary key (user_id, item_type, item_id)
);
create index on public.cards (user_id, due);

create table public.review_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_type text not null,
  item_id text not null,
  rating int not null check (rating between 1 and 4),
  mode text,
  answer text,
  correct boolean,
  duration_ms int,
  reviewed_at timestamptz not null default now()
);
create index on public.review_logs (user_id, reviewed_at);

create table public.daily_activity (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  reviews int not null default 0,
  new_items int not null default 0,
  feed_cards int not null default 0,
  seconds int not null default 0,
  frozen boolean not null default false,
  primary key (user_id, day)
);

-- A day counts when reviews are done (any review) or 5 feed cards, or a freeze was used.
create or replace function public.day_counts(a public.daily_activity) returns boolean language sql immutable as $$
  select a.frozen or a.reviews > 0 or a.feed_cards >= 5;
$$;

create or replace function public.current_streak(uid uuid, tz text default 'Asia/Ho_Chi_Minh') returns int
language plpgsql stable as $$
declare d date := (now() at time zone tz)::date; n int := 0; ok boolean;
begin
  -- today may still be in progress: start from today if counted, else yesterday
  select public.day_counts(a) into ok from public.daily_activity a where a.user_id = uid and a.day = d;
  if not coalesce(ok, false) then d := d - 1; end if;
  loop
    select public.day_counts(a) into ok from public.daily_activity a where a.user_id = uid and a.day = d;
    exit when not coalesce(ok, false);
    n := n + 1; d := d - 1;
  end loop;
  return n;
end $$;

-- ---------- social graph ----------
create table public.follows (
  follower uuid not null references public.profiles(id) on delete cascade,
  followee uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower, followee),
  check (follower <> followee)
);

create table public.pair_streaks (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references public.profiles(id) on delete cascade,
  user_b uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','active','ended')),
  started_on date,
  created_at timestamptz not null default now(),
  unique (user_a, user_b),
  check (user_a <> user_b)
);

-- "touches" keep a pair streak alive: study, like/comment on the partner's post, share card, challenge
create table public.pair_touches (
  pair_id uuid not null references public.pair_streaks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  kind text not null,
  primary key (pair_id, user_id, day)
);

create table public.nudges (
  id bigint generated always as identity primary key,
  from_user uuid not null references public.profiles(id) on delete cascade,
  to_user uuid not null references public.profiles(id) on delete cascade,
  context text not null default 'pair',
  day date not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date,
  created_at timestamptz not null default now(),
  unique (from_user, to_user, day)
);

create table public.study_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  seal_char text not null default '书',
  owner uuid not null references public.profiles(id) on delete cascade,
  weekly_goal int not null default 1000,
  invite_code text unique not null default upper(substr(md5(random()::text), 1, 6)),
  created_at timestamptz not null default now()
);
create table public.group_members (
  group_id uuid not null references public.study_groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create or replace function public.member_count(g uuid) returns int language sql stable as $$
  select count(*)::int from public.group_members where group_id = g;
$$;
create or replace function public.check_group_size() returns trigger language plpgsql as $$
begin
  if public.member_count(new.group_id) >= 5 then raise exception 'Thư phòng tối đa 5 người'; end if;
  return new;
end $$;
create trigger group_size before insert on public.group_members for each row execute function public.check_group_size();

-- ---------- posts (câu nhớ and creator content) ----------
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  hanzi text references public.characters(hanzi),
  kind text not null check (kind in ('poem','text','photo','link','voice','video','lesson')),
  body text,
  lines text[],
  media jsonb not null default '[]',
  url text,
  remix_of uuid references public.posts(id) on delete set null,
  class_id uuid,
  is_lucbat boolean not null default false,
  status text not null default 'visible' check (status in ('visible','hidden','removed')),
  like_count int not null default 0,
  comment_count int not null default 0,
  use_count int not null default 0,
  created_at timestamptz not null default now(),
  check (coalesce(length(body), 0) <= 2000)
);
create index on public.posts (hanzi, like_count desc);
create index on public.posts (created_at desc);
alter table public.characters add constraint characters_default_post_fk foreign key (default_post_id) references public.posts(id) on delete set null;

create table public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create table public.post_uses (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  hanzi text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, hanzi)
);
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (length(body) between 1 and 1000),
  status text not null default 'visible' check (status in ('visible','hidden','removed')),
  created_at timestamptz not null default now()
);
create index on public.comments (post_id, created_at);

create table public.reports (
  id bigint generated always as identity primary key,
  reporter uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('post','comment','class','profile')),
  target_id text not null,
  reason text not null,
  resolved boolean not null default false,
  created_at timestamptz not null default now(),
  unique (reporter, target_type, target_id)
);

-- Sáng tác points ledger
create table public.points (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount int not null,
  reason text not null,
  ref text,
  created_at timestamptz not null default now()
);
create index on public.points (user_id, created_at);

-- Anti-gaming: likes count only from accounts older than 3 days with at least one review
create or replace function public.can_vote(uid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = uid and p.created_at < now() - interval '3 days')
     and exists (select 1 from public.review_logs r where r.user_id = uid);
$$;

create or replace function public.on_like() returns trigger language plpgsql security definer set search_path = public as $$
declare author uuid;
begin
  if tg_op = 'INSERT' then
    update public.posts set like_count = like_count + 1 where id = new.post_id returning author_id into author;
    if public.can_vote(new.user_id) and author <> new.user_id then
      insert into public.points (user_id, amount, reason, ref) values (author, 1, 'like', new.post_id::text);
    end if;
  else
    update public.posts set like_count = greatest(like_count - 1, 0) where id = old.post_id returning author_id into author;
    delete from public.points where id = (select id from public.points where user_id = author and reason = 'like' and ref = old.post_id::text order by id desc limit 1);
  end if;
  return null;
end $$;
create trigger post_likes_count after insert or delete on public.post_likes for each row execute function public.on_like();

create or replace function public.on_comment() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then update public.posts set comment_count = comment_count + 1 where id = new.post_id;
  else update public.posts set comment_count = greatest(comment_count - 1, 0) where id = old.post_id; end if;
  return null;
end $$;
create trigger comments_count after insert or delete on public.comments for each row execute function public.on_comment();

create or replace function public.on_use() returns trigger language plpgsql security definer set search_path = public as $$
declare author uuid;
begin
  update public.posts set use_count = use_count + 1 where id = new.post_id returning author_id into author;
  if author <> new.user_id then insert into public.points (user_id, amount, reason, ref) values (author, 3, 'use', new.post_id::text); end if;
  return null;
end $$;
create trigger post_uses_count after insert on public.post_uses for each row execute function public.on_use();

-- ---------- classes (creator marketplace) ----------
create table public.classes (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  slug text unique not null,
  title text not null,
  description text,
  cover_glyph text default '课',
  price_vnd int not null check (price_vnd >= 0),
  price_iap_vnd int,
  hsk_level int,
  status text not null default 'draft' check (status in ('draft','review','live','paused')),
  rating_avg numeric(2,1),
  rating_count int not null default 0,
  student_count int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.posts add constraint posts_class_fk foreign key (class_id) references public.classes(id) on delete set null;

create table public.class_lessons (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  position int not null,
  title text not null,
  video_url text,
  duration_s int,
  is_trial boolean not null default false,
  transcript text,
  cards jsonb not null default '[]',
  status text not null default 'draft' check (status in ('draft','published')),
  unique (class_id, position)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  class_id uuid not null references public.classes(id),
  channel text not null check (channel in ('web','ios','android')),
  method text,
  ref_code text,
  amount_vnd int not null,
  store_fee_vnd int not null default 0,
  gateway_fee_vnd int not null default 0,
  status text not null default 'pending' check (status in ('pending','paid','refunded','failed')),
  provider_ref text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create table public.enrollments (
  class_id uuid not null references public.classes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  order_id uuid references public.orders(id),
  created_at timestamptz not null default now(),
  primary key (class_id, user_id)
);

create table public.class_reviews (
  class_id uuid not null references public.classes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  stars int not null check (stars between 1 and 5),
  body text,
  created_at timestamptz not null default now(),
  primary key (class_id, user_id)
);

create table public.payouts (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id),
  period text not null,
  gross_vnd bigint not null,
  channel_fees_vnd bigint not null,
  platform_fee_vnd bigint not null,
  tax_withheld_vnd bigint not null,
  net_vnd bigint not null,
  status text not null default 'pending' check (status in ('pending','paid')),
  created_at timestamptz not null default now(),
  unique (creator_id, period)
);

-- revenue split: platform 30% of what is left after channel fees; 0% during a creator's promo window
create or replace view public.creator_revenue with (security_invoker = true) as
select c.creator_id, date_trunc('month', o.paid_at) as month, o.channel,
  count(*) as students, sum(o.amount_vnd) as gross_vnd,
  sum(o.store_fee_vnd + o.gateway_fee_vnd) as channel_fees_vnd,
  round(sum((o.amount_vnd - o.store_fee_vnd - o.gateway_fee_vnd) * 0.30)) as platform_fee_vnd,
  round(sum((o.amount_vnd - o.store_fee_vnd - o.gateway_fee_vnd) * 0.70)) as creator_vnd
from public.orders o join public.classes c on c.id = o.class_id
where o.status = 'paid'
group by 1, 2, 3;

-- ---------- monetization ----------
create table public.ad_rewards (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reward text not null check (reward in ('new5','unlock24h','freeze','retry','feedback')),
  ref text,
  day date not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date,
  created_at timestamptz not null default now()
);
create index on public.ad_rewards (user_id, day);
create or replace function public.check_ad_cap() returns trigger language plpgsql as $$
begin
  if (select count(*) from public.ad_rewards where user_id = new.user_id and day = new.day) >= 5 then
    raise exception 'Hết lượt quảng cáo hôm nay';
  end if;
  return new;
end $$;
create trigger ad_cap before insert on public.ad_rewards for each row execute function public.check_ad_cap();

create table public.cosmetics (
  id text primary key,
  kind text not null check (kind in ('seal','theme','frame')),
  name text not null,
  price_vnd int,
  earned_by text
);
create table public.owned_cosmetics (
  user_id uuid not null references public.profiles(id) on delete cascade,
  cosmetic_id text not null references public.cosmetics(id),
  source text not null default 'purchase',
  created_at timestamptz not null default now(),
  primary key (user_id, cosmetic_id)
);

-- ---------- leaderboards ----------
create or replace view public.weekly_leaderboard with (security_invoker = true) as
select r.user_id, p.handle, p.display_name, p.seal_char, count(*) as reviews
from public.review_logs r join public.profiles p on p.id = r.user_id
where r.reviewed_at >= date_trunc('week', now())
group by 1, 2, 3, 4;

create or replace view public.creator_leaderboard with (security_invoker = true) as
select pt.user_id, p.handle, p.display_name, p.seal_char, sum(pt.amount) as points,
  (select count(*) from public.characters c join public.posts po on po.id = c.default_post_id where po.author_id = pt.user_id) as defaults
from public.points pt join public.profiles p on p.id = pt.user_id
group by 1, 2, 3, 4;

-- ---------- RLS ----------
alter table public.characters enable row level security;
alter table public.words enable row level security;
alter table public.components enable row level security;
create policy "content readable" on public.characters for select using (true);
create policy "content readable" on public.words for select using (true);
create policy "content readable" on public.components for select using (true);

alter table public.profiles enable row level security;
create policy "profiles readable" on public.profiles for select using (true);
create policy "own profile update" on public.profiles for update using (auth.uid() = id)
  with check (auth.uid() = id);

alter table public.subscriptions enable row level security;
create policy "own subscription" on public.subscriptions for select using (auth.uid() = user_id);

alter table public.cards enable row level security;
create policy "own cards" on public.cards for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
alter table public.review_logs enable row level security;
create policy "own logs read" on public.review_logs for select using (auth.uid() = user_id);
create policy "own logs write" on public.review_logs for insert with check (auth.uid() = user_id);
alter table public.daily_activity enable row level security;
create policy "activity readable" on public.daily_activity for select using (true);
create policy "own activity write" on public.daily_activity for insert with check (auth.uid() = user_id);
create policy "own activity update" on public.daily_activity for update using (auth.uid() = user_id);

alter table public.follows enable row level security;
create policy "follows readable" on public.follows for select using (true);
create policy "own follows" on public.follows for insert with check (auth.uid() = follower);
create policy "own unfollow" on public.follows for delete using (auth.uid() = follower);

alter table public.pair_streaks enable row level security;
create policy "pair members read" on public.pair_streaks for select using (auth.uid() in (user_a, user_b));
create policy "pair invite" on public.pair_streaks for insert with check (auth.uid() = user_a);
create policy "pair update" on public.pair_streaks for update using (auth.uid() in (user_a, user_b));
alter table public.pair_touches enable row level security;
create policy "touches read" on public.pair_touches for select using (
  exists (select 1 from public.pair_streaks p where p.id = pair_id and auth.uid() in (p.user_a, p.user_b)));
create policy "own touch" on public.pair_touches for insert with check (auth.uid() = user_id);

alter table public.nudges enable row level security;
create policy "nudges visible" on public.nudges for select using (auth.uid() in (from_user, to_user));
create policy "send nudge" on public.nudges for insert with check (
  auth.uid() = from_user and (
    exists (select 1 from public.pair_streaks p where p.status = 'active' and
      ((p.user_a = from_user and p.user_b = to_user) or (p.user_b = from_user and p.user_a = to_user)))
    or exists (select 1 from public.group_members a join public.group_members b on a.group_id = b.group_id
      where a.user_id = from_user and b.user_id = to_user)));

alter table public.study_groups enable row level security;
create policy "groups readable" on public.study_groups for select using (true);
create policy "create group" on public.study_groups for insert with check (auth.uid() = owner);
create policy "owner edits group" on public.study_groups for update using (auth.uid() = owner);
alter table public.group_members enable row level security;
create policy "members readable" on public.group_members for select using (true);
create policy "join group" on public.group_members for insert with check (auth.uid() = user_id);
create policy "leave group" on public.group_members for delete using (auth.uid() = user_id);

alter table public.posts enable row level security;
create policy "visible posts" on public.posts for select using (status = 'visible' or auth.uid() = author_id);
create policy "write own post" on public.posts for insert with check (
  auth.uid() = author_id and (kind not in ('video','lesson') or exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_creator)));
create policy "edit own post" on public.posts for update using (auth.uid() = author_id);
create policy "delete own post" on public.posts for delete using (auth.uid() = author_id);

alter table public.post_likes enable row level security;
create policy "likes readable" on public.post_likes for select using (true);
create policy "own like" on public.post_likes for insert with check (auth.uid() = user_id);
create policy "own unlike" on public.post_likes for delete using (auth.uid() = user_id);
alter table public.post_uses enable row level security;
create policy "own uses" on public.post_uses for select using (auth.uid() = user_id);
create policy "use post" on public.post_uses for insert with check (auth.uid() = user_id);

alter table public.comments enable row level security;
create policy "visible comments" on public.comments for select using (status = 'visible' or auth.uid() = author_id);
create policy "write comment" on public.comments for insert with check (auth.uid() = author_id);
create policy "delete own comment" on public.comments for delete using (auth.uid() = author_id);

alter table public.reports enable row level security;
create policy "file report" on public.reports for insert with check (auth.uid() = reporter);
create policy "own reports" on public.reports for select using (auth.uid() = reporter);

alter table public.points enable row level security;
create policy "points readable" on public.points for select using (true);

alter table public.classes enable row level security;
create policy "live classes" on public.classes for select using (status = 'live' or auth.uid() = creator_id);
create policy "creator makes class" on public.classes for insert with check (
  auth.uid() = creator_id and exists (select 1 from public.profiles p where p.id = auth.uid() and p.creator_verified));
create policy "creator edits class" on public.classes for update using (auth.uid() = creator_id)
  with check (status in ('draft','review','paused'));

alter table public.class_lessons enable row level security;
create policy "lesson outline" on public.class_lessons for select using (
  exists (select 1 from public.classes c where c.id = class_id and (c.status = 'live' or c.creator_id = auth.uid())));
create policy "creator lessons" on public.class_lessons for all using (
  exists (select 1 from public.classes c where c.id = class_id and c.creator_id = auth.uid()))
  with check (exists (select 1 from public.classes c where c.id = class_id and c.creator_id = auth.uid()));

-- Video URLs of paid lessons are only handed out by the server to enrolled users (see lesson_media function).
create or replace function public.lesson_media(lesson uuid) returns table (video_url text, transcript text, cards jsonb)
language sql stable security definer set search_path = public as $$
  select l.video_url, l.transcript, l.cards from public.class_lessons l join public.classes c on c.id = l.class_id
  where l.id = lesson and (l.is_trial or c.creator_id = auth.uid()
    or exists (select 1 from public.enrollments e where e.class_id = l.class_id and e.user_id = auth.uid()));
$$;
revoke all on function public.lesson_media(uuid) from anon;

alter table public.orders enable row level security;
create policy "own orders" on public.orders for select using (auth.uid() = user_id);
alter table public.enrollments enable row level security;
create policy "own enrollments" on public.enrollments for select using (
  auth.uid() = user_id or exists (select 1 from public.classes c where c.id = class_id and c.creator_id = auth.uid()));
alter table public.class_reviews enable row level security;
create policy "reviews readable" on public.class_reviews for select using (true);
create policy "buyers review" on public.class_reviews for insert with check (
  auth.uid() = user_id and exists (select 1 from public.enrollments e where e.class_id = class_reviews.class_id and e.user_id = auth.uid()));
alter table public.payouts enable row level security;
create policy "own payouts" on public.payouts for select using (auth.uid() = creator_id);

alter table public.ad_rewards enable row level security;
create policy "own ad rewards" on public.ad_rewards for select using (auth.uid() = user_id);
create policy "claim ad reward" on public.ad_rewards for insert with check (auth.uid() = user_id);

alter table public.cosmetics enable row level security;
create policy "cosmetics readable" on public.cosmetics for select using (true);
alter table public.owned_cosmetics enable row level security;
create policy "own cosmetics" on public.owned_cosmetics for select using (auth.uid() = user_id);

-- Column guard: users cannot grant themselves creator/admin flags or freezes.
create or replace function public.guard_profile() returns trigger language plpgsql as $$
begin
  if current_setting('request.jwt.claims', true)::jsonb->>'role' = 'authenticated' then
    new.is_creator := old.is_creator; new.creator_verified := old.creator_verified;
    new.is_admin := old.is_admin; new.streak_freezes := old.streak_freezes; new.invite_code := old.invite_code;
    new.referred_by := coalesce(old.referred_by, new.referred_by);
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles for each row execute function public.guard_profile();
