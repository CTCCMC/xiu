-- Quiz answer options use only the first, short sense of a meaning ("gần / sát" -> "gần"), without notes in () or [].
create or replace function public.short_meaning(m text) returns text language sql immutable set search_path = public as $$
  select left(btrim(regexp_replace(regexp_replace(split_part(regexp_replace(coalesce(m, ''), '\s*[/;,]\s*', '|', 'g'), '|', 1), '\s*\(.*$', ''), '\s*\[[^\]]*\]', '', 'g')), 32);
$$;
-- quiz_make_room uses short_meaning for the correct answer and the distractors (body otherwise as in 0008).
