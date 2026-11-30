import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ehUuid, outroParticipante } from "@/lib/chat";
import { MarcarLido } from "./marcar-lido";
import { FormularioMensagem } from "./formulario-mensagem";

export const metadata: Metadata = { title: "Conversa | DoaLocal" };

export default function ChatPage({ params }: PageProps<"/chats/[id]">) {
  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <Link href="/chats" className="text-sm text-emerald-700 hover:underline">
        ← Conversas
      </Link>
      <Suspense fallback={<div className="h-96 rounded-lg bg-zinc-100" aria-hidden />}>
        <Conversa params={params} />
      </Suspense>
    </section>
  );
}

type ChatDetalhe = {
  id: string;
  status: string;
  doador_id: string;
  anuncio_id: string;
  anuncios: { titulo: string } | null;
  doador: { nome: string } | null;
  recebedor: { nome: string } | null;
};

const horario = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });

// Histórico do chat entre doador e interessado. O RLS só devolve o chat e
// as mensagens aos dois participantes; para qualquer outro usuário é 404.
async function Conversa({ params }: Pick<PageProps<"/chats/[id]">, "params">) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();

  await connection();
  const supabase = await createClient();
  const { data: sessao } = await supabase.auth.getClaims();
  const usuarioId = sessao?.claims?.sub;
  if (!usuarioId) redirect(`/login?next=/chats/${id}`);

  const [{ data: dados }, { data: mensagens }] = await Promise.all([
    supabase
      .from("chats")
      .select(
        "id, status, doador_id, anuncio_id, anuncios(titulo), doador:perfis!chats_doador_id_fkey(nome), recebedor:perfis!chats_recebedor_id_fkey(nome)",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("mensagens")
      .select("id, remetente_id, conteudo, enviada_em")
      .eq("chat_id", id)
      .order("enviada_em")
      .order("id"),
  ]);
  if (!dados) notFound();

  const chat = dados as unknown as ChatDetalhe;
  const { nome, souDoador } = outroParticipante(chat, usuarioId);

  return (
    <div className="flex flex-col gap-4">
      <MarcarLido chatId={chat.id} />
      <div className="rounded-lg border border-zinc-200 bg-white p-4">
        <Link href={`/anuncios/${chat.anuncio_id}`} className="font-semibold hover:text-emerald-700">
          {chat.anuncios?.titulo ?? "Anúncio"}
        </Link>
        <p className="text-sm text-zinc-500">
          {souDoador ? `Conversa com ${nome}, interessado no seu item` : `Conversa com ${nome}, doador do item`}
        </p>
        {chat.status === "ENCERRADO" && (
          <p className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">Esta conversa foi encerrada.</p>
        )}
      </div>

      <ol className="flex flex-col gap-2">
        {(mensagens ?? []).map((m) => {
          const minha = m.remetente_id === usuarioId;
          return (
            <li
              key={m.id}
              className={`max-w-[80%] rounded-lg px-3 py-2 ${
                minha ? "self-end bg-emerald-700 text-white" : "self-start border border-zinc-200 bg-white"
              }`}
            >
              <p className="whitespace-pre-line">{m.conteudo}</p>
              <p className={`text-xs ${minha ? "text-emerald-100" : "text-zinc-500"}`}>
                {minha ? "Você" : nome} · {horario.format(new Date(m.enviada_em))}
              </p>
            </li>
          );
        })}
      </ol>

      {chat.status === "ATIVO" ? (
        <FormularioMensagem chatId={chat.id} />
      ) : (
        <p className="text-center text-sm text-zinc-500">Conversa encerrada: o histórico fica disponível só para leitura.</p>
      )}
    </div>
  );
}
