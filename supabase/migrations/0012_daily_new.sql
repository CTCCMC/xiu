-- How many new characters a learner wants a day. Free accounts are still capped by FREE_NEW_PER_DAY
-- (plus ad unlocks); this is the learner's own goal under that cap. Range follows docs/METHOD.md.
alter table public.profiles add column if not exists daily_new integer not null default 10
  check (daily_new between 3 and 30);
