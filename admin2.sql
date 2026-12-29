-- Corre depois do admin.sql
alter table public.profiles add column if not exists username text;

create or replace function public.set_username(nome text) returns void language plpgsql security definer set search_path='' as $$
begin
  if length(trim(nome)) not between 3 and 30 then raise exception 'nome invalido'; end if;
  update public.profiles set username=trim(nome) where user_id=auth.uid();
end $$;

create or replace function public.check_in() returns json language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from auth.users where id=auth.uid()) then return json_build_object('blocked',true,'enabled',true); end if;
  insert into public.profiles(user_id,email,last_seen) select id,email,now() from auth.users where id=auth.uid()
    on conflict(user_id) do update set last_seen=now();
  return (select json_build_object('enabled',c.enabled,'message',c.message,'blocked',p.blocked,'admin',public.is_admin(),'name',p.username)
    from public.app_config c, public.profiles p where c.id=1 and p.user_id=auth.uid());
end $$;

create or replace function public.admin_stats() returns json language plpgsql security definer set search_path='' as $$
begin
  if not public.is_admin() then raise exception 'sem permissao'; end if;
  return (select json_build_object(
    'total',count(*), 'novos7',count(*) filter(where created_at>now()-interval '7 days'),
    'hoje',count(*) filter(where last_seen>now()-interval '24 hours'),
    'ativos7',count(*) filter(where last_seen>now()-interval '7 days'),
    'enabled',(select enabled from public.app_config where id=1),
    'users',coalesce(json_agg(json_build_object('id',user_id,'name',username,'email',email,'seen',last_seen,'blocked',blocked) order by last_seen desc nulls last),'[]'))
    from public.profiles);
end $$;

revoke execute on function public.set_username(text) from public, anon;
grant execute on function public.set_username(text) to authenticated;
