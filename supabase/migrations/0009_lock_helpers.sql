-- Helpers only used inside other functions or triggers are not callable from the API.
revoke execute on function public.are_friends(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.can_use_cosmetic(uuid, text) from public, anon;
grant execute on function public.can_use_cosmetic(uuid, text) to authenticated; -- guard_profile runs as the user
revoke execute on function public.on_tone_vote() from public, anon, authenticated;
