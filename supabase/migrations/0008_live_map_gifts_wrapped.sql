-- Phase 3: Phòng thi Live, Bản đồ chữ, gifts and cosmetics, milestones, group chest, Wrapped,
-- daily picks, push tokens, exam date, Chuẩn thanh votes, Bài mini, post tags.

-- ---------- profile settings ----------
alter table public.profiles add column if not exists exam_date date;
alter table public.profiles add column if not exists theme text not null default 'giay-do';
alter table public.profiles add column if not exists frame text;

-- ---------- cosmetics ----------
insert into public.cosmetics (id, kind, name, price_vnd, earned_by) values
  ('seal-tuan', 'seal', 'Dấu Tuần', null, 'streak7'),
  ('seal-doi', 'seal', 'Dấu Đôi', null, 'pair7'),
  ('frame-tri-ky', 'frame', 'Khung Tri kỷ', null, 'pair30'),
  ('frame-thu-phong', 'frame', 'Khung Thư phòng', null, 'group_chest')
on conflict (id) do nothing;

-- Equipping a style needs ownership (free items need none). Style values are cosmetic ids without the kind prefix.
create or replace function public.can_use_cosmetic(uid uuid, cid text) returns boolean language sql stable security definer set search_path = public as $$
  select cid is null
    or exists (select 1 from public.cosmetics c where c.id = cid and c.price_vnd = 0)
    or exists (select 1 from public.owned_cosmetics o where o.user_id = uid and o.cosmetic_id = cid);
$$;

create or replace function public.guard_profile() returns trigger language plpgsql set search_path = public as $$
begin
  if current_user = 'authenticated' then
    new.is_creator := old.is_creator; new.creator_verified := old.creator_verified;
    new.is_admin := old.is_admin; new.streak_freezes := old.streak_freezes; new.invite_code := old.invite_code;
    new.referred_by := old.referred_by;
    if new.seal_style is distinct from old.seal_style and not public.can_use_cosmetic(new.id, 'seal-' || new.seal_style) then new.seal_style := old.seal_style; end if;
    if new.theme is distinct from old.theme and not public.can_use_cosmetic(new.id, 'theme-' || new.theme) then new.theme := old.theme; end if;
    if new.frame is distinct from old.frame and new.frame is not null and not public.can_use_cosmetic(new.id, 'frame-' || new.frame) then new.frame := old.frame; end if;
  end if;
  return new;
end $$;

-- ---------- milestones ----------
-- Grants every earned item the caller qualifies for. Returns the newly granted ids for a celebration.
create or replace function public.claim_milestones() returns text[] language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s int; got text[] := '{}'; p record; pd int; r text;
begin
  if uid is null then return got; end if;
  s := public.current_streak(uid);
  for r in select id from public.cosmetics where earned_by in ('streak7','streak30','streak100','streak365')
    and (case when earned_by like 'streak%' then substr(earned_by, 7)::int else 99999 end) <= s loop
    insert into public.owned_cosmetics (user_id, cosmetic_id, source) values (uid, r, 'earned') on conflict do nothing;
    if found then got := got || r; end if;
  end loop;
  for p in select id, user_a, user_b from public.pair_streaks where status = 'active' and uid in (user_a, user_b) loop
    pd := public.pair_streak_days(p.id);
    if pd >= 7 then
      insert into public.owned_cosmetics (user_id, cosmetic_id, source) values (uid, 'seal-doi', 'earned') on conflict do nothing;
      if found then got := got || 'seal-doi'::text; end if;
      insert into public.owned_cosmetics (user_id, cosmetic_id, source) values (case when p.user_a = uid then p.user_b else p.user_a end, 'seal-doi', 'earned') on conflict do nothing;
    end if;
    if pd >= 30 then
      insert into public.owned_cosmetics (user_id, cosmetic_id, source) values (uid, 'frame-tri-ky', 'earned') on conflict do nothing;
      if found then got := got || 'frame-tri-ky'::text; end if;
      insert into public.owned_cosmetics (user_id, cosmetic_id, source) values (case when p.user_a = uid then p.user_b else p.user_a end, 'frame-tri-ky', 'earned') on conflict do nothing;
    end if;
  end loop;
  return got;
end $$;
revoke execute on function public.claim_milestones() from public, anon;
grant execute on function public.claim_milestones() to authenticated;

-- ---------- gifts ----------
create table public.gifts (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references public.profiles(id) on delete cascade,
  to_user uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('freeze','cosmetic')),
  cosmetic_id text references public.cosmetics(id),
  note text check (char_length(note) <= 120),
  seen_at timestamptz,
  created_at timestamptz not null default now(),
  check (from_user <> to_user)
);
create index on public.gifts (to_user, created_at desc);
alter table public.gifts enable row level security;
create policy "own gifts" on public.gifts for select using (auth.uid() in (from_user, to_user));

create or replace function public.are_friends(a uuid, b uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.follows where (follower = a and followee = b) or (follower = b and followee = a))
      or exists (select 1 from public.pair_streaks where (user_a = a and user_b = b) or (user_a = b and user_b = a))
      or exists (select 1 from public.group_members x join public.group_members y on x.group_id = y.group_id where x.user_id = a and y.user_id = b);
$$;

-- Give one of your own streak freezes to a friend. One freeze gift per friend per week.
create or replace function public.send_freeze_gift(p_to uuid, p_note text default null) returns text
language plpgsql security definer set search_path = public as $$
declare f int;
begin
  if auth.uid() is null or p_to = auth.uid() then return 'invalid'; end if;
  if not public.are_friends(auth.uid(), p_to) then return 'not_friends'; end if;
  if exists (select 1 from public.gifts where from_user = auth.uid() and to_user = p_to and kind = 'freeze' and created_at > now() - interval '7 days') then return 'weekly_limit'; end if;
  select streak_freezes into f from public.profiles where id = auth.uid() for update;
  if coalesce(f, 0) < 1 then return 'no_freeze'; end if;
  update public.profiles set streak_freezes = streak_freezes - 1 where id = auth.uid();
  update public.profiles set streak_freezes = streak_freezes + 1 where id = p_to;
  insert into public.gifts (from_user, to_user, kind, note) values (auth.uid(), p_to, 'freeze', left(p_note, 120));
  return 'ok';
end $$;
revoke execute on function public.send_freeze_gift(uuid, text) from public, anon;
grant execute on function public.send_freeze_gift(uuid, text) to authenticated;

create or replace function public.mark_gifts_seen() returns void language sql security definer set search_path = public as $$
  update public.gifts set seen_at = now() where to_user = auth.uid() and seen_at is null;
$$;
revoke execute on function public.mark_gifts_seen() from public, anon;
grant execute on function public.mark_gifts_seen() to authenticated;

-- Seal styles are bought on the web (for yourself or as a gift). Store builds never sell them.
alter table public.orders drop constraint if exists orders_product_check;
alter table public.orders add constraint orders_product_check check (product in ('class','pro_month','pro_year','cosmetic'));
alter table public.orders add column if not exists cosmetic_id text references public.cosmetics(id);
alter table public.orders add column if not exists gift_to uuid references public.profiles(id);
alter table public.orders add column if not exists gift_note text;

create or replace function public.create_cosmetic_order(p_cosmetic text, p_to uuid default null, p_note text default null) returns public.orders
language plpgsql security definer set search_path = public as $$
declare o public.orders; c public.cosmetics; owner uuid := coalesce(p_to, auth.uid());
begin
  if auth.uid() is null then raise exception 'login required'; end if;
  select * into c from public.cosmetics where id = p_cosmetic;
  if c.id is null or coalesce(c.price_vnd, 0) <= 0 then raise exception 'not for sale'; end if;
  if p_to is not null and not public.are_friends(auth.uid(), p_to) then raise exception 'not friends'; end if;
  if exists (select 1 from public.owned_cosmetics where user_id = owner and cosmetic_id = p_cosmetic) then raise exception 'already owned'; end if;
  insert into public.orders (user_id, product, channel, method, amount_vnd, gateway_fee_vnd, cosmetic_id, gift_to, gift_note)
  values (auth.uid(), 'cosmetic', 'web', 'payos', c.price_vnd, round(c.price_vnd * 0.01), c.id, p_to, left(p_note, 120)) returning * into o;
  return o;
end $$;
revoke execute on function public.create_cosmetic_order(text, uuid, text) from public, anon;
grant execute on function public.create_cosmetic_order(text, uuid, text) to authenticated;

create or replace function public.confirm_order(p_secret text, p_order uuid, p_provider_ref text, p_amount int) returns text
language plpgsql security definer set search_path = public as $$
declare o public.orders; cur timestamptz;
begin
  perform private.check_secret(p_secret);
  select * into o from public.orders where id = p_order for update;
  if o.id is null then return 'not_found'; end if;
  if o.status = 'paid' then return 'already_paid'; end if;
  if p_amount < o.amount_vnd then return 'amount_mismatch'; end if;
  update public.orders set status = 'paid', paid_at = now(), provider_ref = p_provider_ref where id = o.id;
  if o.product = 'class' then
    insert into public.enrollments (class_id, user_id, order_id) values (o.class_id, o.user_id, o.id) on conflict do nothing;
    update public.classes set student_count = student_count + 1 where id = o.class_id;
  elsif o.product = 'cosmetic' then
    insert into public.owned_cosmetics (user_id, cosmetic_id, source) values (coalesce(o.gift_to, o.user_id), o.cosmetic_id, case when o.gift_to is null then 'purchase' else 'gift' end) on conflict do nothing;
    if o.gift_to is not null then
      insert into public.gifts (from_user, to_user, kind, cosmetic_id, note) values (o.user_id, o.gift_to, 'cosmetic', o.cosmetic_id, o.gift_note);
    end if;
  else
    select greatest(coalesce(expires_at, now()), now()) into cur from public.subscriptions where user_id = o.user_id and status in ('active','trial','grace');
    perform public.set_subscription(p_secret, o.user_id, 'web', o.product, 'active',
      coalesce(cur, now()) + case when o.product = 'pro_year' then interval '365 days' else interval '30 days' end);
  end if;
  return 'ok';
end $$;
revoke execute on function public.confirm_order(text, uuid, text, int) from public, authenticated;
grant execute on function public.confirm_order(text, uuid, text, int) to anon;

-- ---------- Thư phòng weekly chest ----------
create table public.group_chests (
  group_id uuid not null references public.study_groups(id) on delete cascade,
  week date not null,
  opened_by uuid references public.profiles(id) on delete set null,
  opened_at timestamptz not null default now(),
  primary key (group_id, week)
);
alter table public.group_chests enable row level security;
create policy "members see chests" on public.group_chests for select using (exists (select 1 from public.group_members m where m.group_id = group_chests.group_id and m.user_id = auth.uid()));

create or replace function public.vn_week_start() returns date language sql stable set search_path = public as $$
  select date_trunc('week', (now() at time zone 'Asia/Ho_Chi_Minh'))::date;
$$;

create or replace function public.group_week_progress(p_group uuid) returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'cards', (select count(*) from public.review_logs r join public.group_members m on m.user_id = r.user_id
              where m.group_id = p_group and r.reviewed_at >= (public.vn_week_start()::timestamp at time zone 'Asia/Ho_Chi_Minh')),
    'goal', (select weekly_goal from public.study_groups where id = p_group),
    'opened', exists (select 1 from public.group_chests where group_id = p_group and week = public.vn_week_start()))
  where exists (select 1 from public.group_members where group_id = p_group and user_id = auth.uid());
$$;
revoke execute on function public.group_week_progress(uuid) from public, anon;
grant execute on function public.group_week_progress(uuid) to authenticated;

create or replace function public.open_group_chest(p_group uuid) returns text language plpgsql security definer set search_path = public as $$
declare prog json;
begin
  prog := public.group_week_progress(p_group);
  if prog is null then return 'not_member'; end if;
  if (prog->>'opened')::boolean then return 'already_opened'; end if;
  if (prog->>'cards')::int < (prog->>'goal')::int then return 'not_yet'; end if;
  insert into public.group_chests (group_id, week, opened_by) values (p_group, public.vn_week_start(), auth.uid());
  update public.profiles set streak_freezes = streak_freezes + 2 where id in (select user_id from public.group_members where group_id = p_group);
  insert into public.owned_cosmetics (user_id, cosmetic_id, source) select user_id, 'frame-thu-phong', 'earned' from public.group_members where group_id = p_group on conflict do nothing;
  return 'ok';
end $$;
revoke execute on function public.open_group_chest(uuid) from public, anon;
grant execute on function public.open_group_chest(uuid) to authenticated;

-- ---------- posts: map, tags, mini lessons, Chuẩn thanh ----------
alter table public.posts add column if not exists lat double precision check (lat between -90 and 90);
alter table public.posts add column if not exists lng double precision check (lng between -180 and 180);
alter table public.posts add column if not exists place text check (char_length(place) <= 80);
alter table public.posts add column if not exists city text check (char_length(city) <= 40);
alter table public.posts add column if not exists tags text[] not null default '{}';
alter table public.posts add column if not exists cards jsonb;
alter table public.posts add column if not exists tone_count int not null default 0;
alter table public.posts add constraint posts_lesson_cards check (kind <> 'lesson' or (jsonb_typeof(cards) = 'array' and jsonb_array_length(cards) between 5 and 10));
alter table public.posts add constraint posts_tags_len check (cardinality(tags) <= 20);
create index if not exists posts_geo on public.posts (lat, lng) where lat is not null and status = 'visible';

drop policy "write own post" on public.posts;
create policy "write own post" on public.posts for insert with check (
  auth.uid() = author_id
  and (kind <> 'lesson' or exists (select 1 from public.profiles p where p.id = auth.uid() and p.creator_verified))
  and (class_id is null or exists (select 1 from public.classes c where c.id = class_id and c.creator_id = auth.uid()))
);

create table public.post_tone_votes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.post_tone_votes enable row level security;
create policy "tone votes readable" on public.post_tone_votes for select using (true);
create policy "tone vote" on public.post_tone_votes for insert with check (auth.uid() = user_id and exists (select 1 from public.posts p where p.id = post_id and p.kind = 'voice' and p.author_id <> auth.uid()));
create policy "undo tone vote" on public.post_tone_votes for delete using (auth.uid() = user_id);
create or replace function public.on_tone_vote() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then update public.posts set tone_count = tone_count + 1 where id = new.post_id;
  else update public.posts set tone_count = greatest(tone_count - 1, 0) where id = old.post_id; end if;
  return null;
end $$;
create trigger post_tone_votes_count after insert or delete on public.post_tone_votes for each row execute function public.on_tone_vote();

-- Signs on the map inside a box (the viewport).
create or replace function public.map_posts(p_s double precision, p_w double precision, p_n double precision, p_e double precision, p_limit int default 300)
returns setof public.posts language sql stable security invoker set search_path = public as $$
  select * from public.posts where status = 'visible' and lat between p_s and p_n and lng between p_w and p_e
  order by like_count desc, created_at desc limit least(p_limit, 500);
$$;
grant execute on function public.map_posts(double precision, double precision, double precision, double precision, int) to authenticated, anon;

-- ---------- daily picks ----------
create or replace function public.daily_pick() returns json language sql stable security definer set search_path = public as $$
  with d as (select (now() at time zone 'Asia/Ho_Chi_Minh')::date as day),
  w as (select words.* from public.words, d where level <= 2 order by md5(word || d.day::text) limit 1),
  b as (select p.id from public.posts p, d where p.status = 'visible' and p.class_id is null
          and p.created_at >= ((d.day - 1)::timestamp at time zone 'Asia/Ho_Chi_Minh')
          and p.created_at < (d.day::timestamp at time zone 'Asia/Ho_Chi_Minh')
          order by p.like_count + 3 * p.use_count + p.tone_count - 2 * p.downvote_count desc limit 1)
  select json_build_object('day', (select day from d), 'word', (select row_to_json(w) from w), 'best_post_id', (select id from b));
$$;
grant execute on function public.daily_pick() to authenticated, anon;

-- ---------- Phòng thi Live ----------
-- Weekly battle every Sunday 20:00 Vietnam time. 30 questions, 15 s to answer plus 5 s reveal = 10 minutes.
-- Practice rooms start 20 s after the first player joins and have 10 questions.
create table public.quiz_rooms (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('weekly','practice')),
  starts_at timestamptz not null,
  question_count int not null,
  player_count int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.quiz_rooms (kind, starts_at);
create table public.quiz_questions (
  room_id uuid not null references public.quiz_rooms(id) on delete cascade,
  idx int not null,
  hanzi text not null,
  qtype text not null,
  prompt text not null,
  options text[] not null,
  answer int not null,
  primary key (room_id, idx)
);
create table public.quiz_players (
  room_id uuid not null references public.quiz_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  score int not null default 0,
  correct int not null default 0,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create table public.quiz_answers (
  room_id uuid not null references public.quiz_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  idx int not null,
  choice int not null,
  correct boolean not null,
  points int not null,
  answered_at timestamptz not null default now(),
  primary key (room_id, user_id, idx)
);
alter table public.quiz_rooms enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_players enable row level security;
alter table public.quiz_answers enable row level security;
create policy "rooms readable" on public.quiz_rooms for select using (true);
create policy "players readable" on public.quiz_players for select using (true);
create policy "own answers" on public.quiz_answers for select using (auth.uid() = user_id);
-- quiz_questions: no policy, only reachable through quiz_state so answers never leak early.

create or replace function public.quiz_next_weekly() returns timestamptz language sql stable set search_path = public as $$
  with n as (select now() at time zone 'Asia/Ho_Chi_Minh' as t),
  s as (select (date_trunc('week', t) + interval '6 days 20 hours') as sun from n)
  select (case when (select t from n) > sun + interval '10 minutes' then sun + interval '7 days' else sun end) at time zone 'Asia/Ho_Chi_Minh' from s;
$$;
grant execute on function public.quiz_next_weekly() to authenticated, anon;

create or replace function public.quiz_make_room(p_kind text, p_start timestamptz, p_n int) returns uuid
language plpgsql security definer set search_path = public as $$
declare rid uuid; c record; i int := 0; qt text; opts text[]; correct text; pos int;
begin
  insert into public.quiz_rooms (kind, starts_at, question_count) values (p_kind, p_start, p_n) returning id into rid;
  for c in select * from public.characters where level <= 2 and meaning is not null order by random() limit p_n loop
    qt := (array['meaning','pinyin','hanviet'])[1 + floor(random() * 3)::int];
    if qt = 'hanviet' and c.hanviet is null then qt := 'meaning'; end if;
    if qt = 'meaning' then
      correct := split_part(c.meaning, ',', 1);
      select array_agg(x) into opts from (select split_part(meaning, ',', 1) x from public.characters
        where hanzi <> c.hanzi and meaning is not null and split_part(meaning, ',', 1) <> correct order by random() limit 3) z;
    elsif qt = 'pinyin' then
      correct := c.pinyin;
      select array_agg(x) into opts from (select x from (select distinct pinyin x from public.characters where pinyin <> c.pinyin) y order by random() limit 3) z;
    else
      correct := c.hanviet;
      select array_agg(x) into opts from (select x from (select distinct hanviet x from public.characters where hanviet is not null and hanviet <> c.hanviet) y order by random() limit 3) z;
    end if;
    pos := floor(random() * 4)::int;
    opts := opts[1:pos] || correct || opts[pos + 1:3];
    insert into public.quiz_questions (room_id, idx, hanzi, qtype, prompt, options, answer)
    values (rid, i, c.hanzi, qt, case qt when 'meaning' then 'Nghĩa là gì?' when 'pinyin' then 'Đọc thế nào?' else 'Âm Hán Việt?' end, opts, pos);
    i := i + 1;
  end loop;
  return rid;
end $$;
revoke execute on function public.quiz_make_room(text, timestamptz, int) from public, anon, authenticated;

create or replace function public.quiz_join(p_practice boolean default false) returns json
language plpgsql security definer set search_path = public as $$
declare st timestamptz; rid uuid;
begin
  if auth.uid() is null then raise exception 'login required'; end if;
  -- already in a room that has not finished
  select r.id into rid from public.quiz_players p join public.quiz_rooms r on r.id = p.room_id
    where p.user_id = auth.uid() and r.kind = case when p_practice then 'practice' else 'weekly' end
      and now() < r.starts_at + make_interval(secs => r.question_count * 20)
    order by r.starts_at desc limit 1;
  if rid is not null then return json_build_object('room', rid); end if;
  if p_practice then
    select id into rid from public.quiz_rooms where kind = 'practice' and starts_at > now() + interval '3 seconds' and player_count < 50
      order by starts_at limit 1 for update skip locked;
    if rid is null then rid := public.quiz_make_room('practice', now() + interval '20 seconds', 10); end if;
  else
    st := public.quiz_next_weekly();
    if now() < st - interval '15 minutes' then return json_build_object('error', 'not_open', 'starts_at', st); end if;
    if now() > st + interval '2 minutes' then return json_build_object('error', 'closed', 'starts_at', st); end if;
    select id into rid from public.quiz_rooms where kind = 'weekly' and starts_at = st and player_count < 50 order by created_at limit 1 for update skip locked;
    if rid is null then rid := public.quiz_make_room('weekly', st, 30); end if;
  end if;
  insert into public.quiz_players (room_id, user_id) values (rid, auth.uid()) on conflict do nothing;
  if found then update public.quiz_rooms set player_count = player_count + 1 where id = rid; end if;
  return json_build_object('room', rid);
end $$;
revoke execute on function public.quiz_join(boolean) from public, anon;
grant execute on function public.quiz_join(boolean) to authenticated;

-- Everything a client needs to draw the room, computed from the server clock.
create or replace function public.quiz_state(p_room uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare r public.quiz_rooms; el double precision; cur int; phase text; q public.quiz_questions; mine public.quiz_answers; me public.quiz_players; rk int;
begin
  select * into r from public.quiz_rooms where id = p_room;
  if r.id is null then return null; end if;
  el := extract(epoch from now() - r.starts_at);
  if el < 0 then phase := 'lobby'; cur := -1;
  elsif el >= r.question_count * 20 then phase := 'done'; cur := r.question_count;
  else cur := floor(el / 20)::int; phase := case when el - cur * 20 < 15 then 'question' else 'reveal' end;
  end if;
  if cur between 0 and r.question_count - 1 then select * into q from public.quiz_questions qq where qq.room_id = p_room and qq.idx = cur; end if;
  select * into mine from public.quiz_answers a where a.room_id = p_room and a.user_id = auth.uid() and a.idx = cur;
  select * into me from public.quiz_players p where p.room_id = p_room and p.user_id = auth.uid();
  select count(*) + 1 into rk from public.quiz_players p where p.room_id = p_room and p.score > coalesce(me.score, 0);
  return json_build_object(
    'room', r.id, 'kind', r.kind, 'starts_at', r.starts_at, 'now', now(), 'count', r.question_count, 'players', r.player_count,
    'phase', phase, 'idx', cur,
    'question', case when q.room_id is null then null else json_build_object('hanzi', q.hanzi, 'qtype', q.qtype, 'prompt', q.prompt, 'options', q.options) end,
    'answer', case when phase = 'reveal' then q.answer else null end,
    'my_choice', mine.choice, 'my_points', mine.points,
    'me', case when me.user_id is null then null else json_build_object('score', me.score, 'correct', me.correct, 'rank', rk) end,
    'board', (select coalesce(json_agg(b), '[]') from (
      select p.user_id, p.score, p.correct, pr.display_name, pr.seal_char, pr.seal_style
      from public.quiz_players p join public.profiles pr on pr.id = p.user_id
      where p.room_id = p_room order by p.score desc, p.joined_at limit case when phase = 'done' then 50 else 10 end) b)
  );
end $$;
revoke execute on function public.quiz_state(uuid) from public, anon;
grant execute on function public.quiz_state(uuid) to authenticated;

create or replace function public.quiz_answer(p_room uuid, p_idx int, p_choice int) returns json
language plpgsql security definer set search_path = public as $$
declare r public.quiz_rooms; el double precision; q public.quiz_questions; ok boolean; pts int;
begin
  select * into r from public.quiz_rooms where id = p_room;
  if not exists (select 1 from public.quiz_players where room_id = p_room and user_id = auth.uid()) then return json_build_object('error', 'not_in_room'); end if;
  el := extract(epoch from now() - r.starts_at) - p_idx * 20;
  if el < 0 or el >= 15 then return json_build_object('error', 'too_late'); end if;
  select * into q from public.quiz_questions qq where qq.room_id = p_room and qq.idx = p_idx;
  ok := q.answer = p_choice;
  pts := case when ok then 500 + round(500 * (15 - el) / 15)::int else 0 end;
  insert into public.quiz_answers (room_id, user_id, idx, choice, correct, points) values (p_room, auth.uid(), p_idx, p_choice, ok, pts)
    on conflict do nothing;
  if not found then return json_build_object('error', 'already'); end if;
  update public.quiz_players set score = score + pts, correct = correct + ok::int where room_id = p_room and user_id = auth.uid();
  if ok and r.kind = 'weekly' then insert into public.points (user_id, amount, reason, ref) values (auth.uid(), 2, 'live_quiz', p_room::text); end if;
  return json_build_object('ok', true);
end $$;
revoke execute on function public.quiz_answer(uuid, int, int) from public, anon;
grant execute on function public.quiz_answer(uuid, int, int) to authenticated;

-- ---------- Wrapped ----------
create or replace function public.my_wrapped(p_from date, p_to date) returns json
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); ts timestamptz := p_from::timestamp at time zone 'Asia/Ho_Chi_Minh';
  te timestamptz := (p_to + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh'; best int := 0; run int := 0; d date; ok boolean;
  my_reviews int; better int; total int;
begin
  if uid is null then return null; end if;
  d := p_from;
  while d <= p_to loop
    select public.day_counts(a) into ok from public.daily_activity a where a.user_id = uid and a.day = d;
    if coalesce(ok, false) then run := run + 1; best := greatest(best, run); else run := 0; end if;
    ok := null;
    d := d + 1;
  end loop;
  select count(*) into my_reviews from public.review_logs where user_id = uid and reviewed_at >= ts and reviewed_at < te;
  select count(*) filter (where z.n > my_reviews), count(*) into better, total from
    (select user_id, count(*) n from public.review_logs where reviewed_at >= ts and reviewed_at < te group by user_id) z;
  return json_build_object(
    'from', p_from, 'to', p_to,
    'days_active', (select count(*) from public.daily_activity a where a.user_id = uid and a.day between p_from and p_to and public.day_counts(a)),
    'best_streak', best,
    'reviews', my_reviews,
    'new_items', (select coalesce(sum(new_items), 0) from public.daily_activity where user_id = uid and day between p_from and p_to),
    'minutes', (select coalesce(sum(seconds), 0) / 60 from public.daily_activity where user_id = uid and day between p_from and p_to),
    'chars_known', (select count(*) from public.cards where user_id = uid and item_type = 'char' and reps > 0),
    'top_chars', (select coalesce(json_agg(item_id), '[]') from (select item_id from public.review_logs where user_id = uid and item_type = 'char'
                   and reviewed_at >= ts and reviewed_at < te group by item_id order by count(*) desc limit 3) t),
    'hardest', (select item_id from public.review_logs where user_id = uid and item_type = 'char' and rating = 1
                   and reviewed_at >= ts and reviewed_at < te group by item_id order by count(*) desc limit 1),
    'accuracy', (select round(100.0 * count(*) filter (where rating > 1) / nullif(count(*), 0)) from public.review_logs where user_id = uid and reviewed_at >= ts and reviewed_at < te),
    'posts', (select count(*) from public.posts where author_id = uid and created_at >= ts and created_at < te),
    'likes_received', (select count(*) from public.post_likes l join public.posts p on p.id = l.post_id where p.author_id = uid and l.created_at >= ts and l.created_at < te),
    'best_post', (select json_build_object('id', id, 'hanzi', hanzi, 'lines', lines, 'body', body, 'likes', like_count) from public.posts
                   where author_id = uid and created_at >= ts and created_at < te order by like_count desc limit 1),
    'points', (select coalesce(sum(amount), 0) from public.points where user_id = uid and created_at >= ts and created_at < te),
    'top_percent', case when total > 0 and my_reviews > 0 then greatest(1, ceil(100.0 * (better + 1) / total))::int else null end
  );
end $$;
revoke execute on function public.my_wrapped(date, date) from public, anon;
grant execute on function public.my_wrapped(date, date) to authenticated;

-- ---------- push ----------
create table public.push_tokens (
  token text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  platform text not null check (platform in ('ios','android')),
  updated_at timestamptz not null default now()
);
alter table public.push_tokens enable row level security;
create policy "own tokens" on public.push_tokens for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create table public.push_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  sent_at timestamptz not null default now()
);
create index on public.push_log (user_id, sent_at);
alter table public.push_log enable row level security;

create or replace function public.pushes_today(uid uuid) returns int language sql stable set search_path = public as $$
  select count(*)::int from public.push_log where user_id = uid
    and sent_at >= (((now() at time zone 'Asia/Ho_Chi_Minh')::date)::timestamp at time zone 'Asia/Ho_Chi_Minh');
$$;
revoke execute on function public.pushes_today(uuid) from public, anon, authenticated;

-- Server only. kind: 'wotd' (everyone) or 'streak' (has a streak, not studied today). Max 2 pushes a day.
create or replace function public.push_targets(p_secret text, p_kind text) returns table (user_id uuid, token text, streak int)
language plpgsql security definer set search_path = public as $$
begin
  perform private.check_secret(p_secret);
  return query
    select t.user_id, t.token, public.current_streak(t.user_id) from public.push_tokens t
    where public.pushes_today(t.user_id) < 2
      and (p_kind = 'wotd' or (p_kind = 'streak'
        and public.current_streak(t.user_id) > 0
        and not exists (select 1 from public.daily_activity a where a.user_id = t.user_id
          and a.day = (now() at time zone 'Asia/Ho_Chi_Minh')::date and public.day_counts(a))));
end $$;
revoke execute on function public.push_targets(text, text) from public, authenticated;
grant execute on function public.push_targets(text, text) to anon;

-- Nudge push: quiet hours 22:00 to 07:00, daily cap, and people under 18 only hear from people they follow.
create or replace function public.push_for_nudge(p_secret text, p_from uuid, p_to uuid) returns table (token text, from_name text)
language plpgsql security definer set search_path = public as $$
declare h int := extract(hour from now() at time zone 'Asia/Ho_Chi_Minh'); byr int;
begin
  perform private.check_secret(p_secret);
  if h >= 22 or h < 7 then return; end if;
  if not exists (select 1 from public.nudges n where n.from_user = p_from and n.to_user = p_to and n.day = (now() at time zone 'Asia/Ho_Chi_Minh')::date) then return; end if;
  if public.pushes_today(p_to) >= 2 then return; end if;
  select birth_year into byr from public.profiles where id = p_to;
  if byr is not null and extract(year from now())::int - byr < 18
     and not exists (select 1 from public.follows where follower = p_to and followee = p_from) then return; end if;
  return query select t.token, (select display_name from public.profiles where id = p_from) from public.push_tokens t where t.user_id = p_to;
end $$;
revoke execute on function public.push_for_nudge(text, uuid, uuid) from public, authenticated;
grant execute on function public.push_for_nudge(text, uuid, uuid) to anon;

create or replace function public.log_push(p_secret text, p_users uuid[], p_kind text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform private.check_secret(p_secret);
  insert into public.push_log (user_id, kind) select distinct unnest(p_users), p_kind;
end $$;
revoke execute on function public.log_push(text, uuid[], text) from public, authenticated;
grant execute on function public.log_push(text, uuid[], text) to anon;

create or replace function public.drop_push_tokens(p_secret text, p_tokens text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform private.check_secret(p_secret);
  delete from public.push_tokens where token = any(p_tokens);
end $$;
revoke execute on function public.drop_push_tokens(text, text[]) from public, authenticated;
grant execute on function public.drop_push_tokens(text, text[]) to anon;

-- ---------- bump_activity now also grants milestones ----------
create or replace function public.bump_activity(p_reviews int default 0, p_new int default 0, p_feed int default 0, p_seconds int default 0)
returns public.daily_activity language plpgsql security invoker set search_path = public as $$
declare r public.daily_activity; d date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  insert into public.daily_activity (user_id, day, reviews, new_items, feed_cards, seconds)
  values (auth.uid(), d, greatest(p_reviews,0), greatest(p_new,0), greatest(p_feed,0), greatest(p_seconds,0))
  on conflict (user_id, day) do update set
    reviews = daily_activity.reviews + greatest(p_reviews,0), new_items = daily_activity.new_items + greatest(p_new,0),
    feed_cards = daily_activity.feed_cards + greatest(p_feed,0), seconds = daily_activity.seconds + greatest(p_seconds,0)
  returning * into r;
  perform public.claim_milestones();
  return r;
end $$;
