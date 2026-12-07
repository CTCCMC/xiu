alter table public.orders add column order_code bigint generated always as identity unique;
alter table public.orders add column product text not null default 'class' check (product in ('class','pro_month','pro_year'));
alter table public.orders alter column class_id drop not null;
alter table public.orders add constraint orders_class_required check (product <> 'class' or class_id is not null);

-- Web Pro prices in VND (placeholders until the App Store Vietnam tier is confirmed).
create or replace function public.create_pro_order(p_product text) returns public.orders
language plpgsql security definer set search_path = public as $$
declare o public.orders; price int;
begin
  if auth.uid() is null then raise exception 'login required'; end if;
  price := case p_product when 'pro_month' then 249000 when 'pro_year' then 2490000 else null end;
  if price is null then raise exception 'unknown product'; end if;
  insert into public.orders (user_id, product, channel, method, amount_vnd, gateway_fee_vnd)
  values (auth.uid(), p_product, 'web', 'payos', price, round(price * 0.01)) returning * into o;
  return o;
end $$;
revoke execute on function public.create_pro_order(text) from public, anon;
grant execute on function public.create_pro_order(text) to authenticated;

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
  else
    select greatest(coalesce(expires_at, now()), now()) into cur from public.subscriptions where user_id = o.user_id and status in ('active','trial','grace');
    perform public.set_subscription(p_secret, o.user_id, 'web', o.product, 'active',
      coalesce(cur, now()) + case when o.product = 'pro_year' then interval '365 days' else interval '30 days' end);
  end if;
  return 'ok';
end $$;
revoke execute on function public.confirm_order(text, uuid, text, int) from public, authenticated;
grant execute on function public.confirm_order(text, uuid, text, int) to anon;

create or replace function public.order_by_code(p_secret text, p_code bigint) returns public.orders
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  perform private.check_secret(p_secret);
  select * into o from public.orders where order_code = p_code;
  return o;
end $$;
revoke execute on function public.order_by_code(text, bigint) from public, authenticated;
grant execute on function public.order_by_code(text, bigint) to anon;
