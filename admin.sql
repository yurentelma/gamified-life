-- Corre depois do schema.sql (Supabase > SQL Editor)
create table if not exists public.profiles(user_id uuid primary key references auth.users(id) on delete cascade, email text, created_at timestamptz default now(), last_seen timestamptz, blocked boolean not null default false);
create table if not exists public.admins(user_id uuid primary key references auth.users(id) on delete cascade);
create table if not exists public.app_config(id int primary key check(id=1), enabled boolean not null default true, message text not null default '');
insert into public.app_config(id) values(1) on conflict do nothing;
insert into public.profiles(user_id,email,created_at) select id,email,created_at from auth.users on conflict do nothing;
alter table public.profiles enable row level security;
alter table public.admins enable row level security;
alter table public.app_config enable row level security;

create or replace function public.is_admin() returns boolean language sql security definer set search_path='' as
$$ select exists(select 1 from public.admins where user_id=auth.uid()) $$;

create or replace function public.can_use() returns boolean language sql security definer set search_path='' as
$$ select public.is_admin() or (
  exists(select 1 from auth.users where id=auth.uid())
  and (select enabled from public.app_config where id=1)
  and not exists(select 1 from public.profiles where user_id=auth.uid() and blocked)) $$;

create or replace function public.check_in() returns json language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from auth.users where id=auth.uid()) then return json_build_object('blocked',true,'enabled',true); end if;
  insert into public.profiles(user_id,email,last_seen) select id,email,now() from auth.users where id=auth.uid()
    on conflict(user_id) do update set last_seen=now();
  return (select json_build_object('enabled',c.enabled,'message',c.message,'blocked',p.blocked,'admin',public.is_admin())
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
    'users',coalesce(json_agg(json_build_object('id',user_id,'email',email,'seen',last_seen,'blocked',blocked) order by last_seen desc nulls last),'[]'))
    from public.profiles);
end $$;

create or replace function public.admin_action(acao text, alvo uuid default null, texto text default '') returns void language plpgsql security definer set search_path='' as $$
begin
  if not public.is_admin() then raise exception 'sem permissao'; end if;
  if alvo=auth.uid() then raise exception 'nao podes agir sobre a tua conta'; end if;
  if acao='on' then update public.app_config set enabled=true where id=1;
  elsif acao='off' then update public.app_config set enabled=false, message=texto where id=1;
  elsif acao='block' then update public.profiles set blocked=true where user_id=alvo;
  elsif acao='unblock' then update public.profiles set blocked=false where user_id=alvo;
  elsif acao='delete' then delete from auth.users where id=alvo;
  end if;
end $$;

revoke execute on function public.check_in(), public.admin_stats(), public.admin_action(text,uuid,text) from public, anon;
grant execute on function public.check_in(), public.admin_stats(), public.admin_action(text,uuid,text), public.can_use(), public.is_admin() to authenticated;

drop policy if exists "so quem pode usar" on public.app_data;
create policy "so quem pode usar" on public.app_data as restrictive for all to authenticated using (public.can_use()) with check (public.can_use());

-- ÚLTIMO PASSO: troca pelo teu email (a conta já tem de existir)
insert into public.admins select id from auth.users where email='O_TEU_EMAIL' on conflict do nothing;
