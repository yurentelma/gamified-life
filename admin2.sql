-- Migração de nomes de utilizador (executar no Supabase > SQL Editor).
-- Pode ser executada novamente sem apagar contas ou dados existentes.
alter table public.profiles add column if not exists username text;

create or replace function public.set_username(nome text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_nome text := trim(coalesce(nome, ''));
begin
  if v_uid is null then raise exception 'Sessão inválida. Entra novamente na tua conta.'; end if;
  if char_length(v_nome) not between 3 and 30 then raise exception 'O nome deve ter entre 3 e 30 caracteres.'; end if;

  insert into public.profiles(user_id, email, username, last_seen)
  select u.id, u.email, v_nome, now() from auth.users u where u.id = v_uid
  on conflict (user_id) do update
    set username = excluded.username,
        email = coalesce(public.profiles.email, excluded.email),
        last_seen = now();

  if not found then raise exception 'Não foi possível localizar a conta autenticada.'; end if;
end;
$$;

create or replace function public.check_in()
returns json language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return json_build_object('blocked', true, 'enabled', true); end if;
  insert into public.profiles(user_id, email, last_seen)
  select id, email, now() from auth.users where id = auth.uid()
  on conflict (user_id) do update set last_seen = now();

  return (select json_build_object('enabled', c.enabled, 'message', c.message,
    'blocked', p.blocked, 'admin', public.is_admin(), 'name', p.username)
    from public.app_config c join public.profiles p on p.user_id = auth.uid() where c.id = 1);
end;
$$;

revoke execute on function public.set_username(text) from public, anon;
grant execute on function public.set_username(text) to authenticated;
revoke execute on function public.check_in() from public, anon;
grant execute on function public.check_in() to authenticated;
