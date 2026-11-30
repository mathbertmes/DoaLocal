"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ehUuid } from "@/lib/chat";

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
