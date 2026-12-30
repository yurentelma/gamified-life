-- Estudo no perfil e IA partilhada. Corre depois do perfil2.sql
alter table public.profiles add column if not exists stats jsonb, add column if not exists share_stats boolean not null default false,
 add column if not exists ai_day date, add column if not exists ai_count int not null default 0;

create or replace function public.stats(dados jsonb default null, partilhar boolean default null, alvo uuid default null) returns json language plpgsql security definer set search_path='' as $$
declare u uuid := coalesce(alvo,auth.uid());
begin
  if not public.can_use() then raise exception 'sem acesso'; end if;
  if dados is not null and length(dados::text)<6000 then update public.profiles set stats=dados where user_id=auth.uid(); end if;
  if partilhar is not null then update public.profiles set share_stats=partilhar where user_id=auth.uid(); end if;
  return (select json_build_object('share',share_stats,'stats',case when user_id=auth.uid() or public.is_admin() or (share_stats and (visible or public.ve(user_id))) then stats end) from public.profiles where user_id=u);
end $$;

create or replace function public.ai_quota() returns boolean language plpgsql security definer set search_path='' as $$
declare hoje date := (now() at time zone 'Africa/Maputo')::date;
begin
  if auth.uid() is null or not public.can_use() then return false; end if;
  if public.is_admin() then return true; end if;
  update public.profiles set ai_count=case when ai_day=hoje then ai_count+1 else 1 end, ai_day=hoje
   where user_id=auth.uid() and (ai_day is distinct from hoje or ai_count<20);
  return found;
end $$;
revoke execute on function public.stats(jsonb,boolean,uuid), public.ai_quota() from public, anon;
grant execute on function public.stats(jsonb,boolean,uuid), public.ai_quota() to authenticated;
notify pgrst, 'reload schema';
