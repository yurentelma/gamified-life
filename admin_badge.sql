create or replace function public.is_admin_id(u uuid) returns boolean language sql security definer set search_path='' as
$$ select exists(select 1 from public.admins where user_id=u) $$;
revoke execute on function public.is_admin_id(uuid) from public, anon;
grant execute on function public.is_admin_id(uuid) to authenticated;
notify pgrst, 'reload schema';
