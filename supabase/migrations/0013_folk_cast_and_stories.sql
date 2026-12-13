-- The people in the sound scenes become Vietnamese folk characters (docs/METHOD.md, section 4), and
-- each character gets one Xiu story: sound, tone, parts and meaning in one picture. A story stays
-- 'draft' until reviewed; drafts show with the draft badge.
update public.characters set scene = jsonb_set(scene, '{person}', to_jsonb(case scene->>'initial'
  when 'b' then 'Ông Bụt' when 'p' then 'Bà Tiên' when 'm' then 'Mỵ Nương' when 'f' then 'Phạm Công'
  when 'd' then 'Đam San' when 't' then 'Thạch Sanh' when 'n' then 'Nàng Bân' when 'l' then 'Lạc Long Quân'
  when 'g' then 'Thánh Gióng' when 'k' then 'Chú Cuội' when 'h' then 'Chị Hằng' when 'j' then 'Chử Đồng Tử'
  when 'q' then 'Tiên Dung' when 'x' then 'Xúy Vân' when 'zh' then 'Trạng Quỳnh' when 'ch' then 'Trạng Lợn'
  when 'sh' then 'Sơn Tinh' when 'r' then 'Rùa Vàng' when 'z' then 'Dã Tràng' when 'c' then 'Cám'
  when 's' then 'Sọ Dừa' else scene->>'person' end))
where scene is not null;

alter table public.characters add column if not exists story text;
alter table public.characters add column if not exists story_status text not null default 'draft'
  check (story_status in ('draft', 'approved'));
