import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { outroParticipante } from "@/lib/chat";

export const metadata: Metadata = { title: "Conversas | DoaLocal" };

export default function ChatsPage() {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Conversas</h1>
      <Suspense fallback={<div className="h-40 rounded-lg bg-zinc-100" aria-hidden />}>
        <ListaChats />
      </Suspense>
    </section>
  );
}

type ChatResumo = {
  id: string;
  status: string;
  doador_id: string;
  anuncios: { titulo: string } | null;
  doador: { nome: string } | null;
  recebedor: { nome: string } | null;
};

// Chats em que o usuário é doador ou interessado (o RLS só devolve esses),
// com destaque para os que têm mensagens não lidas (RF07).
async function ListaChats() {
  await connection();
  const supabase = await createClient();
  const { data: sessao } = await supabase.auth.getClaims();
  const usuarioId = sessao?.claims?.sub;
  if (!usuarioId) redirect("/login?next=/chats");

  const [{ data: chats }, { data: naoLidas }] = await Promise.all([
    supabase
      .from("chats")
      .select(
        "id, status, doador_id, anuncios(titulo), doador:perfis!chats_doador_id_fkey(nome), recebedor:perfis!chats_recebedor_id_fkey(nome)",
      )
      .order("iniciado_em", { ascending: false }),
    supabase.from("mensagens").select("chat_id").eq("lida", false).neq("remetente_id", usuarioId),
  ]);

  if (!chats?.length) {
    return (
      <p className="rounded-lg border border-zinc-200 bg-white p-6 text-zinc-600">
        Nenhuma conversa ainda. Encontre um item no{" "}
        <Link href="/" className="font-medium text-emerald-700 hover:underline">
          mural
        </Link>{" "}
        e clique em “Tenho interesse”.
      </p>
    );
  }

  const comNaoLidas = new Set((naoLidas ?? []).map((m) => m.chat_id));
  // Sem tipos gerados do banco, as junções muitos-para-um vêm tipadas como
  // lista, mas retornam um único objeto.
  const todos = chats as unknown as ChatResumo[];
  const ativos = todos.filter((c) => c.status === "ATIVO");
  const encerrados = todos.filter((c) => c.status !== "ATIVO");

  return (
    <div className="flex flex-col gap-6">
      <GrupoChats titulo="Ativas" chats={ativos} usuarioId={usuarioId} comNaoLidas={comNaoLidas} />
      <GrupoChats titulo="Encerradas" chats={encerrados} usuarioId={usuarioId} comNaoLidas={comNaoLidas} />
    </div>
  );
}

// US05 — "Meus chats", com as conversas ativas e as arquivadas/encerradas.
function GrupoChats({
  titulo,
  chats,
  usuarioId,
  comNaoLidas,
}: {
  titulo: string;
  chats: ChatResumo[];
  usuarioId: string;
  comNaoLidas: Set<string>;
}) {
  if (!chats.length) return null;
  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-sm font-medium uppercase tracking-wide text-zinc-500">
        {titulo} ({chats.length})
      </h2>
      <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white">
        {chats.map((chat) => {
          const { nome, souDoador } = outroParticipante(chat, usuarioId);
          const naoLida = comNaoLidas.has(chat.id);
          return (
            <li key={chat.id}>
              <Link href={`/chats/${chat.id}`} className="flex items-center justify-between gap-4 p-4 hover:bg-zinc-50">
                <div className="min-w-0">
                  <p className={`truncate ${naoLida ? "font-semibold" : "font-medium"}`}>
                    {chat.anuncios?.titulo ?? "Anúncio"}
                  </p>
                  <p className="truncate text-sm text-zinc-500">
                    {souDoador ? `${nome} tem interesse no seu item` : `Doador: ${nome}`}
                  </p>
                </div>
                {naoLida && (
                  <span className="shrink-0 rounded-full bg-emerald-700 px-2 py-0.5 text-xs font-medium text-white">
                    Nova
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
