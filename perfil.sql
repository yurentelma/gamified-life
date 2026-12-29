-- Perfis e guildas. Corre depois do social2.sql
alter table public.profiles add column if not exists visible boolean not null default false, add column if not exists show_xp boolean not null default true,
 add column if not exists show_days boolean not null default true, add column if not exists bio text, add column if not exists photo text,
 add column if not exists days int not null default 1, add column if not exists last_day date;

create or replace function public.contar_dia() returns trigger language plpgsql set search_path='' as $$
declare hoje date := (now() at time zone 'Africa/Maputo')::date;
begin
  if new.last_seen is distinct from old.last_seen and old.last_day is distinct from hoje then
    if old.last_day is not null then new.days := old.days+1; end if; new.last_day := hoje;
  end if; return new;
end $$;
drop trigger if exists contar_dia on public.profiles;
create trigger contar_dia before update on public.profiles for each row execute function public.contar_dia();

create or replace function public.save_profile(sobre text, ver boolean, xp boolean, dias boolean, foto text default null) returns void language plpgsql security definer set search_path='' as $$
begin
  if not public.can_use() then raise exception 'sem acesso'; end if;
  if foto<>'' and (length(foto)>200000 or foto !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$') then raise exception 'imagem invalida'; end if;
  update public.profiles set bio=left(sobre,160), visible=ver, show_xp=xp, show_days=dias, photo=case when foto is null then photo else nullif(foto,'') end where user_id=auth.uid();
end $$;

create or replace function public.view_profile(alvo uuid default null) returns json language plpgsql security definer set search_path='' as $$
declare u uuid := coalesce(alvo,auth.uid()); eu boolean := coalesce(alvo,auth.uid())=auth.uid() or public.is_admin();
begin
  if not public.can_use() then raise exception 'sem acesso'; end if;
  return (select json_build_object('id',user_id,'name',username,'level',level,'bio',bio,'photo',photo,'visible',visible,'show_xp',show_xp,'show_days',show_days,
    'xp',case when eu or show_xp then total_xp end,'days',case when eu or show_days then days end) from public.profiles where user_id=u and (eu or (visible and not blocked)));
end $$;

create or replace function public.people(busca text default '') returns json language sql security definer set search_path='' as $$
  select coalesce(json_agg(t),'[]') from (select user_id id,username name,level from public.profiles where public.can_use() and visible and not blocked and strpos(lower(username),lower(busca))>0 order by username limit 30) t $$;

create or replace function public.remove_photo(alvo uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  if not public.is_admin() then raise exception 'sem permissao'; end if;
  update public.profiles set photo=null, bio=null where user_id=alvo;
end $$;

-- GUILDAS
create table if not exists public.guilds(id bigint generated always as identity primary key, name text not null unique, about text, goal int not null default 1000, owner uuid not null references auth.users(id) on delete cascade);
create table if not exists public.guild_members(guild_id bigint references public.guilds(id) on delete cascade, user_id uuid references auth.users(id) on delete cascade, role text not null default 'pending', primary key(guild_id,user_id));
alter table public.guilds enable row level security;
alter table public.guild_members enable row level security;

create or replace function public.guild_list() returns json language sql security definer set search_path='' as $$
  select coalesce(json_agg(t),'[]') from (select g.id,g.name,g.about,(select role from public.guild_members where guild_id=g.id and user_id=auth.uid()) role,
  (select count(*) from public.guild_members where guild_id=g.id and role<>'pending') total from public.guilds g where public.can_use() order by g.name limit 50) t $$;

create or replace function public.guild_view(gid bigint) returns json language plpgsql security definer set search_path='' as $$
declare r text := (select role from public.guild_members where guild_id=gid and user_id=auth.uid());
begin
  if not public.can_use() or (coalesce(r,'pending')='pending' and not public.is_admin()) then raise exception 'so para membros'; end if;
  return (select json_build_object('name',g.name,'goal',g.goal,'role',r,'admin',public.is_admin(),'members',(select coalesce(json_agg(t),'[]') from (
    select p.user_id id,p.username name,m.role,coalesce(w.xp,0) xp from public.guild_members m join public.profiles p using(user_id)
    left join public.weekly_xp w on w.user_id=m.user_id and w.week_start=date_trunc('week',now() at time zone 'Africa/Maputo')::date
    where m.guild_id=gid and not p.blocked order by 4 desc) t)) from public.guilds g where g.id=gid);
end $$;

create or replace function public.guild_action(acao text, gid bigint default null, alvo uuid default null, texto text default '', sobre text default '') returns void language plpgsql security definer set search_path='' as $$
declare r text := (select role from public.guild_members where guild_id=gid and user_id=auth.uid()); novo bigint; chefe boolean;
begin
  if not public.can_use() then raise exception 'sem acesso'; end if;
  chefe := coalesce(r in ('owner','admin'),false);
  if acao='create' then
    if (select count(*) from public.guilds where owner=auth.uid())>=3 or length(trim(texto))<3 then raise exception 'nao permitido'; end if;
    insert into public.guilds(name,about,owner) values(left(trim(texto),30),left(sobre,160),auth.uid()) returning id into novo;
    insert into public.guild_members values(novo,auth.uid(),'owner');
  elsif acao='join' then insert into public.guild_members(guild_id,user_id) values(gid,auth.uid()) on conflict do nothing;
  elsif acao='leave' then
    if r='owner' then delete from public.guilds where id=gid; else delete from public.guild_members where guild_id=gid and user_id=auth.uid(); end if;
  elsif acao='accept' and chefe then update public.guild_members set role='member' where guild_id=gid and user_id=alvo and role='pending';
  elsif acao='kick' and chefe then delete from public.guild_members where guild_id=gid and user_id=alvo and (role in ('member','pending') or r='owner') and role<>'owner';
  elsif acao='promote' and r='owner' then update public.guild_members set role='admin' where guild_id=gid and user_id=alvo and role='member';
  elsif acao='goal' and chefe then update public.guilds set goal=greatest(1,texto::int) where id=gid;
  elsif acao='destroy' and public.is_admin() then delete from public.guilds where id=gid;
  end if;
end $$;

revoke execute on function public.save_profile(text,boolean,boolean,boolean,text), public.view_profile(uuid), public.people(text), public.remove_photo(uuid), public.guild_list(), public.guild_view(bigint), public.guild_action(text,bigint,uuid,text,text) from public, anon;
grant execute on function public.save_profile(text,boolean,boolean,boolean,text), public.view_profile(uuid), public.people(text), public.remove_photo(uuid), public.guild_list(), public.guild_view(bigint), public.guild_action(text,bigint,uuid,text,text) to authenticated;
