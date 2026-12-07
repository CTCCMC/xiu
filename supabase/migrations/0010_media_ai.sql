-- Server writes AI subtitles (video) and text boxes (photos) into posts.media, and merges found characters into tags.
create or replace function public.set_media_ai(p_secret text, p_post uuid, p_media jsonb, p_tags text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform private.check_secret(p_secret);
  if jsonb_typeof(p_media) <> 'array' then raise exception 'media must be an array'; end if;
  update public.posts set media = p_media,
    tags = (select coalesce(array_agg(distinct t), '{}') from (select unnest(tags || coalesce(p_tags, '{}')) t limit 20) z)
  where id = p_post;
end $$;
revoke execute on function public.set_media_ai(text, uuid, jsonb, text[]) from public, authenticated;
grant execute on function public.set_media_ai(text, uuid, jsonb, text[]) to anon;
