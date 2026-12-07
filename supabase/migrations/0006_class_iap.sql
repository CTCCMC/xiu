alter table public.classes add column iap_product_id text unique;

-- Store purchase of a class (RevenueCat NON_RENEWING_PURCHASE webhook). Records a paid order with the 15% store fee.
create or replace function public.iap_class_purchase(p_secret text, p_user uuid, p_product text, p_txn text, p_platform text) returns text
language plpgsql security definer set search_path = public as $$
declare c public.classes; price int; oid uuid;
begin
  perform private.check_secret(p_secret);
  select * into c from public.classes where iap_product_id = p_product;
  if c.id is null then return 'unknown_product'; end if;
  if exists (select 1 from public.orders where provider_ref = p_txn) then return 'duplicate'; end if;
  price := coalesce(c.price_iap_vnd, c.price_vnd);
  insert into public.orders (user_id, class_id, product, channel, method, amount_vnd, store_fee_vnd, status, provider_ref, paid_at)
  values (p_user, c.id, 'class', case when p_platform = 'android' then 'android' else 'ios' end, 'iap', price, round(price * 0.15), 'paid', p_txn, now())
  returning id into oid;
  insert into public.enrollments (class_id, user_id, order_id) values (c.id, p_user, oid) on conflict do nothing;
  update public.classes set student_count = student_count + 1 where id = c.id;
  return 'ok';
end $$;
revoke execute on function public.iap_class_purchase(text, uuid, text, text, text) from public, authenticated;
grant execute on function public.iap_class_purchase(text, uuid, text, text, text) to anon;
