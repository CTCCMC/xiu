-- The intro course and the learner's own cast. A learner may put someone from their own life in
-- place of a folk character (Ông Bụt -> "Bố tôi"); a person you know is remembered better than one
-- you were given. One row per learner and initial; no row = Xiu's folk character.
create table if not exists public.user_cast (
  user_id uuid not null references auth.users(id) on delete cascade,
  initial text not null check (char_length(initial) <= 4),
  person text not null check (char_length(person) between 1 and 40),
  note text check (note is null or char_length(note) <= 120),
  updated_at timestamptz not null default now(),
  primary key (user_id, initial)
);
alter table public.user_cast enable row level security;
create policy "own cast" on public.user_cast for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- When the learner finished the intro course (null = not yet; the home page offers it).
alter table public.profiles add column if not exists intro_done_at timestamptz;
