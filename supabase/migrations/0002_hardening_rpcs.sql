-- Lock down internal functions and add app RPCs.
revoke execute on function public.can_vote(uuid) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.on_comment() from public, anon, authenticated;
revoke execute on function public.on_like() from public, anon, authenticated;
revoke execute on function public.on_use() from public, anon, authenticated;
revoke execute on function public.lesson_media(uuid) from public, anon;
grant execute on function public.lesson_media(uuid) to authenticated;

alter function public.check_ad_cap() set search_path = public;
alter function public.guard_profile() set search_path = public;
alter function public.is_pro(uuid) set search_path = public;
alter function public.day_counts(public.daily_activity) set search_path = public;
alter function public.current_streak(uuid, text) set search_path = public;
alter function public.member_count(uuid) set search_path = public;
alter function public.check_group_size() set search_path = public;

-- Record study activity for today (Vietnam time) for the signed-in user.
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
  return r;
end $$;

-- Spend a streak freeze to cover yesterday if it was missed.
create or replace function public.use_freeze() returns boolean language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone 'Asia/Ho_Chi_Minh')::date - 1; f int;
begin
  select streak_freezes into f from public.profiles where id = auth.uid() for update;
  if coalesce(f,0) < 1 then return false; end if;
  if exists (select 1 from public.daily_activity a where a.user_id = auth.uid() and a.day = d and public.day_counts(a)) then return false; end if;
  insert into public.daily_activity (user_id, day, frozen) values (auth.uid(), d, true)
    on conflict (user_id, day) do update set frozen = true;
  update public.profiles set streak_freezes = streak_freezes - 1 where id = auth.uid();
  return true;
end $$;
revoke execute on function public.use_freeze() from public, anon;
grant execute on function public.use_freeze() to authenticated;

-- Rewarded ad: a freeze reward adds a streak freeze (max 1 per week from ads).
create or replace function public.claim_ad_reward(p_reward text, p_ref text default null) returns text
language plpgsql security definer set search_path = public as $$
begin
  if p_reward = 'freeze' and exists (select 1 from public.ad_rewards where user_id = auth.uid() and reward = 'freeze'
     and created_at > now() - interval '7 days') then
    return 'freeze_limit';
  end if;
  insert into public.ad_rewards (user_id, reward, ref) values (auth.uid(), p_reward, p_ref);
  if p_reward = 'freeze' then update public.profiles set streak_freezes = streak_freezes + 1 where id = auth.uid(); end if;
  return 'ok';
end $$;
revoke execute on function public.claim_ad_reward(text, text) from public, anon;
grant execute on function public.claim_ad_reward(text, text) to authenticated;

-- Invite code: link the new user to the inviter once.
create or replace function public.redeem_invite(p_code text) returns boolean language plpgsql security definer set search_path = public as $$
declare inviter uuid;
begin
  select id into inviter from public.profiles where invite_code = upper(p_code);
  if inviter is null or inviter = auth.uid() then return false; end if;
  update public.profiles set referred_by = inviter where id = auth.uid() and referred_by is null;
  return found;
end $$;
revoke execute on function public.redeem_invite(text) from public, anon;
grant execute on function public.redeem_invite(text) to authenticated;

-- Pair streak day count: consecutive days on which both partners studied.
create or replace function public.pair_streak_days(p_pair uuid) returns int language plpgsql stable security definer set search_path = public as $$
declare a uuid; b uuid; d date := (now() at time zone 'Asia/Ho_Chi_Minh')::date; n int := 0;
begin
  select user_a, user_b into a, b from public.pair_streaks where id = p_pair and auth.uid() in (user_a, user_b);
  if a is null then return 0; end if;
  if not (exists (select 1 from public.daily_activity x where x.user_id = a and x.day = d and public.day_counts(x))
      and exists (select 1 from public.daily_activity x where x.user_id = b and x.day = d and public.day_counts(x))) then
    d := d - 1;
  end if;
  loop
    exit when not (exists (select 1 from public.daily_activity x where x.user_id = a and x.day = d and public.day_counts(x))
      and exists (select 1 from public.daily_activity x where x.user_id = b and x.day = d and public.day_counts(x)));
    n := n + 1; d := d - 1;
  end loop;
  return n;
end $$;
revoke execute on function public.pair_streak_days(uuid) from public, anon;
grant execute on function public.pair_streak_days(uuid) to authenticated;
