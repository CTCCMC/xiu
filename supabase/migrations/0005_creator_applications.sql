create table public.creator_applications (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  proof text not null,
  links text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
alter table public.creator_applications enable row level security;
create policy "own application" on public.creator_applications for select using (auth.uid() = user_id or public.is_admin());
create policy "apply" on public.creator_applications for insert with check (auth.uid() = user_id);
create policy "reapply" on public.creator_applications for update using (auth.uid() = user_id) with check (status = 'pending');

create or replace function public.admin_verify_creator(p_user uuid, p_verified boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update public.profiles set is_creator = p_verified, creator_verified = p_verified where id = p_user;
  update public.creator_applications set status = case when p_verified then 'approved' else 'rejected' end where user_id = p_user;
end $$;
