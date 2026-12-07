-- Storage, server-side secrets, payments, verified ad rewards, referrals and admin tools.

-- ---------- secrets (never exposed through the API) ----------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table private.app_secrets (name text primary key, value text not null);
-- The server secret is set once by the owner:  insert into private.app_secrets values ('server', '<random>');

create or replace function private.check_secret(p text) returns void language plpgsql security definer set search_path = private as $$
begin
  if p is null or not exists (select 1 from private.app_secrets where name = 'server' and value = p) then
    raise exception 'forbidden';
  end if;
end $$;

-- ---------- storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-media', 'post-media', true, 8388608, array['image/jpeg','image/png','image/webp','image/gif','audio/mpeg','audio/mp4','audio/webm']),
       ('class-media', 'class-media', false, 2147483648, array['video/mp4','video/quicktime','image/jpeg','image/png'])
on conflict (id) do nothing;

create policy "post media read" on storage.objects for select using (bucket_id = 'post-media');
create policy "post media upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'post-media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "post media delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'post-media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "class media upload by creator" on storage.objects for insert to authenticated
  with check (bucket_id = 'class-media' and (storage.foldername(name))[1] = auth.uid()::text
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.creator_verified));
create policy "class media read by owner" on storage.objects for select to authenticated
  using (bucket_id = 'class-media' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- ad rewards: only granted after AdMob server-side verification ----------
revoke execute on function public.claim_ad_reward(text, text) from authenticated;
create or replace function public.grant_ad_reward(p_secret text, p_user uuid, p_reward text, p_ref text) returns text
language plpgsql security definer set search_path = public as $$
begin
  perform private.check_secret(p_secret);
  if p_ref is not null and exists (select 1 from public.ad_rewards where ref = p_ref) then return 'duplicate'; end if;
  if p_reward = 'freeze' and exists (select 1 from public.ad_rewards where user_id = p_user and reward = 'freeze' and created_at > now() - interval '7 days') then
    return 'freeze_limit';
  end if;
  insert into public.ad_rewards (user_id, reward, ref) values (p_user, p_reward, p_ref);
  if p_reward = 'freeze' then update public.profiles set streak_freezes = streak_freezes + 1 where id = p_user; end if;
  return 'ok';
end $$;
revoke execute on function public.grant_ad_reward(text, uuid, text, text) from public, authenticated;
grant execute on function public.grant_ad_reward(text, uuid, text, text) to anon;

-- ---------- class orders ----------
create or replace function public.create_order(p_class uuid, p_channel text, p_method text, p_ref text default null)
returns public.orders language plpgsql security definer set search_path = public as $$
declare c public.classes; o public.orders; price int;
begin
  if auth.uid() is null then raise exception 'login required'; end if;
  select * into c from public.classes where id = p_class and status = 'live';
  if c.id is null then raise exception 'class not available'; end if;
  if exists (select 1 from public.enrollments where class_id = p_class and user_id = auth.uid()) then raise exception 'already enrolled'; end if;
  price := case when p_channel = 'web' then c.price_vnd else coalesce(c.price_iap_vnd, c.price_vnd) end;
  if public.is_pro(auth.uid()) then price := round(price * 0.8); end if;
  insert into public.orders (user_id, class_id, channel, method, ref_code, amount_vnd,
    store_fee_vnd, gateway_fee_vnd)
  values (auth.uid(), p_class, p_channel, p_method, p_ref, price,
    case when p_channel = 'web' then 0 else round(price * 0.15) end,
    case when p_channel = 'web' then round(price * 0.01) else 0 end)
  returning * into o;
  return o;
end $$;
revoke execute on function public.create_order(uuid, text, text, text) from public, anon;
grant execute on function public.create_order(uuid, text, text, text) to authenticated;

-- Called by the payment webhook (web gateway) or the store receipt handler after verifying the payment.
create or replace function public.confirm_order(p_secret text, p_order uuid, p_provider_ref text, p_amount int) returns text
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  perform private.check_secret(p_secret);
  select * into o from public.orders where id = p_order for update;
  if o.id is null then return 'not_found'; end if;
  if o.status = 'paid' then return 'already_paid'; end if;
  if p_amount < o.amount_vnd then return 'amount_mismatch'; end if;
  update public.orders set status = 'paid', paid_at = now(), provider_ref = p_provider_ref where id = o.id;
  insert into public.enrollments (class_id, user_id, order_id) values (o.class_id, o.user_id, o.id) on conflict do nothing;
  update public.classes set student_count = student_count + 1 where id = o.class_id;
  return 'ok';
end $$;
revoke execute on function public.confirm_order(text, uuid, text, int) from public, authenticated;
grant execute on function public.confirm_order(text, uuid, text, int) to anon;

-- ---------- Pro subscriptions (RevenueCat webhook or web payment) ----------
create or replace function public.set_subscription(p_secret text, p_user uuid, p_platform text, p_product text, p_status text, p_expires timestamptz) returns text
language plpgsql security definer set search_path = public as $$
begin
  perform private.check_secret(p_secret);
  insert into public.subscriptions (user_id, platform, product, status, expires_at, updated_at)
  values (p_user, p_platform, p_product, p_status, p_expires, now())
  on conflict (user_id) do update set platform = excluded.platform, product = excluded.product, status = excluded.status,
    expires_at = excluded.expires_at, updated_at = now();
  -- inviter reward: one free month when an invitee first pays
  if p_status = 'active' and p_platform <> 'gift' then
    update public.subscriptions s set expires_at = greatest(coalesce(s.expires_at, now()), now()) + interval '30 days', updated_at = now()
    from public.profiles p where p.id = p_user and p.referred_by = s.user_id
      and not exists (select 1 from public.points where user_id = s.user_id and reason = 'referral_paid' and ref = p_user::text);
    insert into public.points (user_id, amount, reason, ref)
      select p.referred_by, 0, 'referral_paid', p_user::text from public.profiles p where p.id = p_user and p.referred_by is not null
      and not exists (select 1 from public.points where reason = 'referral_paid' and ref = p_user::text);
  end if;
  return 'ok';
end $$;
revoke execute on function public.set_subscription(text, uuid, text, text, text, timestamptz) from public, authenticated;
grant execute on function public.set_subscription(text, uuid, text, text, text, timestamptz) to anon;

-- Invitee gets 14 days of Pro as a gift when they redeem an invite code.
create or replace function public.on_referred() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.referred_by is null and new.referred_by is not null then
    insert into public.subscriptions (user_id, platform, product, status, expires_at)
    values (new.id, 'gift', 'referral14', 'trial', now() + interval '14 days')
    on conflict (user_id) do nothing;
  end if;
  return new;
end $$;
revoke execute on function public.on_referred() from public, anon, authenticated;
create trigger profiles_referred after update of referred_by on public.profiles for each row execute function public.on_referred();

-- The guard trigger blocks users from setting referred_by directly; redeem_invite runs as definer, so allow it there.
create or replace function public.guard_profile() returns trigger language plpgsql set search_path = public as $$
begin
  if current_user = 'authenticated' then
    new.is_creator := old.is_creator; new.creator_verified := old.creator_verified;
    new.is_admin := old.is_admin; new.streak_freezes := old.streak_freezes; new.invite_code := old.invite_code;
    new.referred_by := old.referred_by;
  end if;
  return new;
end $$;

-- ---------- admin (Michael) ----------
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.admin_set_default(p_hanzi text, p_post uuid) returns void language plpgsql security definer set search_path = public as $$
declare author uuid;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update public.characters set default_post_id = p_post where hanzi = p_hanzi;
  select author_id into author from public.posts where id = p_post;
  if author is not null and not exists (select 1 from public.points where reason = 'default' and ref = p_post::text) then
    insert into public.points (user_id, amount, reason, ref) values (author, 50, 'default', p_post::text);
  end if;
end $$;

create or replace function public.admin_set_class_status(p_class uuid, p_status text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update public.classes set status = p_status where id = p_class;
end $$;

create or replace function public.admin_verify_creator(p_user uuid, p_verified boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update public.profiles set is_creator = p_verified, creator_verified = p_verified where id = p_user;
end $$;

create or replace function public.admin_moderate(p_type text, p_id text, p_status text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_type = 'post' then update public.posts set status = p_status where id = p_id::uuid;
  elsif p_type = 'comment' then update public.comments set status = p_status where id = p_id::uuid; end if;
  update public.reports set resolved = true where target_type = p_type and target_id = p_id;
end $$;

create or replace function public.admin_mark_reviewed(p_kind text, p_key text, p_reviewed boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_kind = 'char' then update public.characters set status = case when p_reviewed then 'reviewed' else 'draft' end where hanzi = p_key;
  elsif p_kind = 'word' then update public.words set status = case when p_reviewed then 'reviewed' else 'draft' end where word = p_key;
  elsif p_kind = 'component' then update public.components set status = case when p_reviewed then 'reviewed' else 'draft' end where glyph = p_key; end if;
end $$;

create policy "admin reads reports" on public.reports for select using (public.is_admin());
create policy "admin reads classes" on public.classes for select using (public.is_admin());
create policy "admin reads hidden posts" on public.posts for select using (public.is_admin());

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
revoke execute on function public.admin_set_default(text, uuid) from public, anon;
revoke execute on function public.admin_set_class_status(uuid, text) from public, anon;
revoke execute on function public.admin_verify_creator(uuid, boolean) from public, anon;
revoke execute on function public.admin_moderate(text, text, text) from public, anon;
revoke execute on function public.admin_mark_reviewed(text, text, boolean) from public, anon;
grant execute on function public.admin_set_default(text, uuid) to authenticated;
grant execute on function public.admin_set_class_status(uuid, text) to authenticated;
grant execute on function public.admin_verify_creator(uuid, boolean) to authenticated;
grant execute on function public.admin_moderate(text, text, text) to authenticated;
grant execute on function public.admin_mark_reviewed(text, text, boolean) to authenticated;
