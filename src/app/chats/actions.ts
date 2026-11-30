"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ehUuid, validarMensagem } from "@/lib/chat";

export type EstadoInteresse = { mensagem?: string };

// RF06 + RN06 — abre o chat com o doador (ou volta ao chat que já existe).
// A função do banco cria o chat e a mensagem de interesse na mesma
// transação, e essa mensagem aparece como não lida para o doador (RF07).
export async function manifestarInteresse(
  _estado: EstadoInteresse,
  formData: FormData,
): Promise<EstadoInteresse> {
  const anuncioId = String(formData.get("anuncio") ?? "");
  if (!ehUuid(anuncioId)) {
    return { mensagem: "Anúncio inválido." };
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect(`/login?next=/anuncios/${anuncioId}`);

  const { data: chatId, error } = await supabase.rpc("manifestar_interesse", {
    p_anuncio_id: anuncioId,
  });
  if (error || !chatId) {
    return { mensagem: "Não foi possível registrar o interesse. O anúncio pode não estar mais disponível." };
  }

  redirect(`/chats/${chatId}`);
}

// RF07 — ao abrir o chat, as mensagens recebidas passam a lidas e o
// indicador do menu é atualizado.
export async function marcarComoLido(chatId: string) {
  if (!ehUuid(chatId)) return;

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const usuarioId = data?.claims?.sub;
  if (!usuarioId) return;

  // O RLS só permite ao destinatário marcar a mensagem como lida.
  const { error, count } = await supabase
    .from("mensagens")
    .update({ lida: true }, { count: "exact" })
    .eq("chat_id", chatId)
    .neq("remetente_id", usuarioId)
    .eq("lida", false);

  if (!error && count) refresh();
}

export type EstadoMensagem = { erro?: string; enviadaEm?: number };

// RF08 — envia uma mensagem de texto (M10). O RLS garante que só os dois
// participantes enviam, e só enquanto o chat estiver ATIVO.
export async function enviarMensagem(
  chatId: string,
  _estado: EstadoMensagem,
  formData: FormData,
): Promise<EstadoMensagem> {
  if (!ehUuid(chatId)) return { erro: "Conversa inválida." };

  const validacao = validarMensagem(String(formData.get("conteudo") ?? ""));
  if ("erro" in validacao) return { erro: validacao.erro };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const usuarioId = data?.claims?.sub;
  if (!usuarioId) redirect(`/login?next=/chats/${chatId}`);

  const { error } = await supabase
    .from("mensagens")
    .insert({ chat_id: chatId, remetente_id: usuarioId, conteudo: validacao.conteudo });
  if (error) {
    return { erro: "Não foi possível enviar. A conversa pode ter sido encerrada." };
  }

  refresh();
  return { enviadaEm: Date.now() };
}

// US06 / RF10 — o doador encerra a negociação com um interessado, sem
// afetar os outros chats do anúncio. O RLS só deixa o doador alterar o
// chat, e o gatilho impede reabrir um chat encerrado.
export async function encerrarChat(chatId: string): Promise<{ erro?: string }> {
  if (!ehUuid(chatId)) return { erro: "Conversa inválida." };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const usuarioId = data?.claims?.sub;
  if (!usuarioId) redirect(`/login?next=/chats/${chatId}`);

  const { error, count } = await supabase
    .from("chats")
    .update({ status: "ENCERRADO" }, { count: "exact" })
    .eq("id", chatId)
    .eq("doador_id", usuarioId)
    .eq("status", "ATIVO");
  if (error || !count) return { erro: "Não foi possível encerrar a conversa." };

  refresh();
  return {};
}
