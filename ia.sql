-- IA partilhada sem Edge Function. Substitui o ai_quota anterior.
create schema if not exists extensions;
create extension if not exists http with schema extensions;
alter table public.profiles add column if not exists ai_day date, add column if not exists ai_count int not null default 0;
create table if not exists public.segredos(id int primary key check(id=1), groq text not null);
alter table public.segredos enable row level security;
revoke all on public.segredos from anon, authenticated;

create or replace function public.set_ai_key(chave text) returns void language plpgsql security definer set search_path='' as $$
begin
  if not public.is_admin() then raise exception 'sem permissao'; end if;
  if trim(chave)='' then delete from public.segredos where id=1;
  elsif length(trim(chave))>20 then insert into public.segredos values(1,trim(chave)) on conflict(id) do update set groq=excluded.groq;
  else raise exception 'chave demasiado curta'; end if;
end $$;

create or replace function public.ask_ai(mensagens jsonb, contexto text default '') returns json language plpgsql security definer set search_path='' as $$
declare hoje date := (now() at time zone 'Africa/Maputo')::date; chave text; msgs jsonb; modelo text; r record;
begin
  if auth.uid() is null or not public.can_use() then raise exception 'sem acesso'; end if;
  select groq into chave from public.segredos where id=1;
  if chave is null then return json_build_object('error','A IA partilhada ainda não foi configurada.'); end if;
  if not public.is_admin() then
    update public.profiles set ai_count=case when ai_day=hoje then ai_count+1 else 1 end, ai_day=hoje
     where user_id=auth.uid() and (ai_day is distinct from hoje or ai_count<20);
    if not found then return json_build_object('error','Atingiste os 20 pedidos de hoje na IA partilhada.'); end if;
  end if;
  msgs := jsonb_build_array(jsonb_build_object('role','system','content',
    'És o Assistente GL da app Gamified Life, criada por Yuren Mathe. Responde em português, em parágrafos claros, com **negrito** nas ideias principais e listas quando ajudarem. A app tem rotina, tarefas, hábitos, estudo, finanças, diário e área Social (feed, amigos, guildas, desafios, perfil). Não inventes dados. Dados do utilizador: '||left(coalesce(contexto,''),2000)))
    || coalesce((select jsonb_agg(jsonb_build_object('role',case when m->>0='user' then 'user' else 'assistant' end,'content',left(m->>1,1500)) order by n)
       from jsonb_array_elements(mensagens) with ordinality as x(m,n) where n>jsonb_array_length(mensagens)-6),'[]'::jsonb);
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS','7000');
  if chave not like 'gsk\_%' then -- chave da Google (Gemini)
    foreach modelo in array array['gemini-3.1-flash-lite','gemini-3.8-flash'] loop
      begin
        select * into r from extensions.http(('POST','https://generativelanguage.googleapis.com/v1beta/models/'||modelo||':generateContent',
          array[extensions.http_header('x-goog-api-key',chave)],'application/json',
          jsonb_build_object('systemInstruction',jsonb_build_object('parts',jsonb_build_array(jsonb_build_object('text',msgs->0->>'content'))),
            'contents',(select jsonb_agg(jsonb_build_object('role',case when m->>'role'='user' then 'user' else 'model' end,'parts',jsonb_build_array(jsonb_build_object('text',m->>'content'))) order by n)
              from jsonb_array_elements(msgs) with ordinality x(m,n) where n>1))::text)::extensions.http_request);
        if r.status=200 then return json_build_object('reply',r.content::json->'candidates'->0->'content'->'parts'->0->>'text'); end if;
        if r.status in (400,401,403) then return json_build_object('error','A chave Gemini foi recusada.'); end if;
      exception when others then
        return json_build_object('error','A IA demorou demasiado. Tenta outra vez.');
      end;
    end loop;
    return json_build_object('error','A IA está ocupada. Tenta daqui a pouco.');
  end if;
  foreach modelo in array array['openai/gpt-oss-120b','openai/gpt-oss-20b'] loop
    begin
      select * into r from extensions.http(('POST','https://api.groq.com/openai/v1/chat/completions',
        array[extensions.http_header('Authorization','Bearer '||chave)],'application/json',
        jsonb_build_object('model',modelo,'messages',msgs,'reasoning_effort','low','max_completion_tokens',1500)::text)::extensions.http_request);
      if r.status=200 then return json_build_object('reply',r.content::json->'choices'->0->'message'->>'content'); end if;
      if r.status=401 then return json_build_object('error','A chave partilhada é inválida.'); end if;
    exception when others then
      return json_build_object('error','A IA demorou demasiado. Tenta outra vez.');
    end;
  end loop;
  return json_build_object('error','A IA está ocupada. Tenta daqui a pouco.');
end $$;
revoke execute on function public.set_ai_key(text), public.ask_ai(jsonb,text) from public, anon;
grant execute on function public.set_ai_key(text), public.ask_ai(jsonb,text) to authenticated;
notify pgrst, 'reload schema';
