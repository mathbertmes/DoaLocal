-- =====================================================================
-- DoaLocal — 0004: mensagens em tempo real (TS03)
-- Requisitos atendidos: RNF05 (mensagem aparece em até 2 s) e RF07
-- (aviso de não lidas atualiza sozinho).
-- Executar no SQL Editor do Supabase, depois da 0003.
-- =====================================================================

-- Publica as alterações das tabelas mensagens e chats no Supabase Realtime. O
-- Realtime aplica as políticas RLS de leitura, então cada usuário só
-- recebe eventos dos chats de que participa. O bloco é idempotente e
-- ignora bancos sem a publicação (ex.: testes locais com PGlite).
-- A tabela chats também é publicada para que o encerramento da conversa
-- (US06) apareça na hora para o outro participante.
do $$
declare
  tabela text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    return;
  end if;
  foreach tabela in array array['mensagens', 'chats'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = tabela
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tabela);
    end if;
  end loop;
end;
$$;
