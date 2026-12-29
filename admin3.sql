-- Corre depois do admin2.sql
alter table public.profiles add column if not exists level int;
alter table public.app_config add column if not exists welcome text not null default 'Bem-vindo! Obrigado por fazeres parte. Um dia de cada vez.';
alter table public.app_config add column if not exists welcome_by text;

create or replace function public.hello(nivel int) returns json language plpgsql security definer set search_path='' as $$
begin
  if not public.can_use() then return null; end if;
  update public.profiles set level=greatest(1,least(nivel,9999)) where user_id=auth.uid();
  return (select json_build_object('text',welcome,'by',coalesce(welcome_by,(select p.username from public.profiles p join public.admins a using(user_id) limit 1))) from public.app_config where id=1);
end $$;

create or replace function public.admin_levels() returns json language plpgsql security definer set search_path='' as $$
begin
  if not public.is_admin() then raise exception 'sem permissao'; end if;
  return (select coalesce(json_object_agg(user_id,level),'{}') from public.profiles);
end $$;

create or replace function public.set_welcome(texto text) returns void language plpgsql security definer set search_path='' as $$
begin
  if not public.is_admin() then raise exception 'sem permissao'; end if;
  update public.app_config set welcome=left(trim(texto),500), welcome_by=(select username from public.profiles where user_id=auth.uid()) where id=1;
end $$;

revoke execute on function public.hello(int), public.admin_levels(), public.set_welcome(text) from public, anon;
grant execute on function public.hello(int), public.admin_levels(), public.set_welcome(text) to authenticated;

alter table public.app_config add column if not exists notice text not null default '';
create table if not exists public.feedback(id bigint generated always as identity primary key, user_id uuid references auth.users(id) on delete cascade, body text not null, created_at timestamptz default now());
alter table public.feedback enable row level security;

create or replace function public.hello(nivel int) returns json language plpgsql security definer set search_path='' as $$
begin
  if not public.can_use() then return null; end if;
  update public.profiles set level=greatest(1,least(nivel,9999)) where user_id=auth.uid();
  return (select json_build_object('text',welcome,'notice',notice,'by',coalesce(welcome_by,(select p.username from public.profiles p join public.admins a using(user_id) limit 1))) from public.app_config where id=1);
end $$;

create or replace function public.set_notice(texto text) returns void language plpgsql security definer set search_path='' as $$
begin
  if not public.is_admin() then raise exception 'sem permissao'; end if;
  update public.app_config set notice=left(trim(texto),500) where id=1;
end $$;

create or replace function public.send_feedback(texto text) returns void language plpgsql security definer set search_path='' as $$
begin
  if not public.can_use() then raise exception 'sem acesso'; end if;
  if (select count(*) from public.feedback where user_id=auth.uid() and created_at>now()-interval '1 day')>=5 then raise exception 'limite de 5 mensagens por dia'; end if;
  insert into public.feedback(user_id,body) values(auth.uid(),left(trim(texto),500));
end $$;

create or replace function public.admin_feedback(apagar bigint default null) returns json language plpgsql security definer set search_path='' as $$
begin
  if not public.is_admin() then raise exception 'sem permissao'; end if;
  delete from public.feedback where id=apagar;
  return (select coalesce(json_agg(json_build_object('id',f.id,'body',f.body,'name',p.username) order by f.id desc),'[]') from public.feedback f left join public.profiles p using(user_id));
end $$;

revoke execute on function public.set_notice(text), public.send_feedback(text), public.admin_feedback(bigint) from public, anon;
grant execute on function public.set_notice(text), public.send_feedback(text), public.admin_feedback(bigint) to authenticated;
