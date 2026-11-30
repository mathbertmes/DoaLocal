-- =====================================================================
-- DoaLocal — 0003: manifestação de interesse e aviso de não lidas (US04)
-- Requisitos atendidos: RF06, RF07, RN01 e RN06 (mudanças M08 e M09).
-- Executar no SQL Editor do Supabase, depois da 0002.
-- =====================================================================

-- RF06 + RN06: abre o chat do usuário autenticado com o doador do anúncio
-- ou devolve o chat que ele já tem nesse anúncio. Um chat novo começa com
-- a mensagem de interesse, que fica não lida para o doador e por isso
-- conta no indicador do menu (M09), sem uma entidade Notificação.
-- SECURITY INVOKER: as políticas de chats e mensagens continuam valendo,
-- e as duas inserções acontecem na mesma transação.
create or replace function public.manifestar_interesse(p_anuncio_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_usuario uuid := (select auth.uid());
  v_doador  uuid;
  v_chat    uuid;
begin
  if v_usuario is null then
    raise exception 'Faça login para manifestar interesse.' using errcode = '42501';
  end if;

  select c.id into v_chat
  from public.chats c
  where c.anuncio_id = p_anuncio_id and c.recebedor_id = v_usuario;
  if v_chat is not null then
    return v_chat;
  end if;

  -- O RLS só mostra anúncios disponíveis ou do próprio usuário.
  select a.doador_id into v_doador
  from public.anuncios a
  where a.id = p_anuncio_id and a.status = 'DISPONIVEL';
  if v_doador is null then
    raise exception 'Anúncio indisponível.' using errcode = 'P0002';
  end if;
  -- RN01: o doador não manifesta interesse no próprio anúncio.
  if v_doador = v_usuario then
    raise exception 'O doador não manifesta interesse no próprio anúncio.' using errcode = '42501';
  end if;

  begin
    insert into public.chats (anuncio_id, doador_id, recebedor_id)
    values (p_anuncio_id, v_doador, v_usuario)
    returning id into v_chat;
  exception when unique_violation then
    -- Dois cliques simultâneos: o outro pedido já criou o chat (RN06).
    select c.id into v_chat
    from public.chats c
    where c.anuncio_id = p_anuncio_id and c.recebedor_id = v_usuario;
    return v_chat;
  end;

  insert into public.mensagens (chat_id, remetente_id, conteudo)
  values (v_chat, v_usuario, 'Olá! Tenho interesse neste item.');

  return v_chat;
end;
$$;

-- RF07: quantidade de chats com mensagens recebidas e não lidas pelo
-- usuário autenticado. O RLS de mensagens limita a contagem aos chats de
-- que ele participa.
create or replace function public.contar_chats_nao_lidos()
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select count(distinct m.chat_id)::integer
  from public.mensagens m
  where not m.lida
    and m.remetente_id <> (select auth.uid());
$$;

-- Apenas usuários autenticados chamam as funções.
revoke execute on function public.manifestar_interesse(uuid) from public, anon;
revoke execute on function public.contar_chats_nao_lidos() from public, anon;
grant execute on function public.manifestar_interesse(uuid) to authenticated;
grant execute on function public.contar_chats_nao_lidos() to authenticated;
