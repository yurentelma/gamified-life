-- IA partilhada que também cria itens na app
alter role authenticated set statement_timeout = '30s';
create or replace function public.ask_ai2(sistema text, mensagens jsonb) returns json language plpgsql security definer set search_path='' as $$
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
  msgs := jsonb_build_array(jsonb_build_object('role','system','content',left(sistema,16000)))
    || coalesce((select jsonb_agg(jsonb_build_object('role',case when m->>0='user' then 'user' else 'assistant' end,'content',left(m->>1,3000)) order by n)
       from jsonb_array_elements(mensagens) with ordinality x(m,n)),'[]'::jsonb);
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS','25000');
  begin
    if chave not like 'gsk\_%' then
      foreach modelo in array array['gemini-3.1-flash-lite','gemini-3.8-flash'] loop
        select * into r from extensions.http(('POST','https://generativelanguage.googleapis.com/v1beta/models/'||modelo||':generateContent',
          array[extensions.http_header('x-goog-api-key',chave)],'application/json',
          jsonb_build_object('systemInstruction',jsonb_build_object('parts',jsonb_build_array(jsonb_build_object('text',msgs->0->>'content'))),
            'contents',(select jsonb_agg(jsonb_build_object('role',case when m->>'role'='user' then 'user' else 'model' end,'parts',jsonb_build_array(jsonb_build_object('text',m->>'content'))) order by n)
              from jsonb_array_elements(msgs) with ordinality x(m,n) where n>1),
            'generationConfig',jsonb_build_object('responseMimeType','application/json'))::text)::extensions.http_request);
        if r.status=200 then return json_build_object('reply',r.content::json->'candidates'->0->'content'->'parts'->0->>'text'); end if;
      end loop;
    else
      foreach modelo in array array['openai/gpt-oss-120b','openai/gpt-oss-20b'] loop
        select * into r from extensions.http(('POST','https://api.groq.com/openai/v1/chat/completions',
          array[extensions.http_header('Authorization','Bearer '||chave)],'application/json',
          jsonb_build_object('model',modelo,'messages',msgs,'response_format',jsonb_build_object('type','json_object'),'reasoning_effort','low','max_completion_tokens',3500)::text)::extensions.http_request);
        if r.status=200 then return json_build_object('reply',r.content::json->'choices'->0->'message'->>'content'); end if;
      end loop;
    end if;
  exception when others then
    return json_build_object('error','A IA demorou demasiado. Tenta um pedido mais curto.');
  end;
  return json_build_object('error', case r.status when 429 then 'Limite do serviço de IA atingido. Espera um minuto.' when 401 then 'A chave partilhada é inválida.' when 413 then 'O pedido é grande demais.' else 'A IA falhou (erro '||r.status||').' end);
end $$;
revoke execute on function public.ask_ai2(text,jsonb) from public, anon;
grant execute on function public.ask_ai2(text,jsonb) to authenticated;
notify pgrst, 'reload config';
notify pgrst, 'reload schema';
