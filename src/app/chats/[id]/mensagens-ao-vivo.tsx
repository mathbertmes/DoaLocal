"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { marcarComoLido } from "../actions";

export type Mensagem = { id: string; remetente_id: string; conteudo: string; enviada_em: string };

const horario = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });

// TS03 / RNF05 — histórico do chat com as mensagens novas chegando pelo
// Supabase Realtime, sem recarregar a página. O Realtime respeita o RLS:
// só os dois participantes recebem os eventos deste chat.
export function MensagensAoVivo({
  chatId,
  usuarioId,
  nomeOutro,
  iniciais,
}: {
  chatId: string;
  usuarioId: string;
  nomeOutro: string;
  iniciais: Mensagem[];
}) {
  const router = useRouter();
  const [recebidas, setRecebidas] = useState<Mensagem[]>([]);

  useEffect(() => {
    const supabase = createClient();
    const canal = supabase
      .channel(`chat:${chatId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "mensagens", filter: `chat_id=eq.${chatId}` },
        (evento) => {
          const nova = evento.new as Mensagem;
          setRecebidas((atuais) => [...atuais, nova]);
          // Quem está com a conversa aberta já leu a mensagem (RF07).
          if (nova.remetente_id !== usuarioId) marcarComoLido(chatId);
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "chats", filter: `id=eq.${chatId}` },
        () => router.refresh(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
  }, [chatId, usuarioId, router]);

  // Junta o histórico vindo do servidor com o que chegou ao vivo, sem
  // repetir as mensagens que aparecem nos dois.
  const porId = new Map([...iniciais, ...recebidas].map((m) => [m.id, m]));
  const mensagens = [...porId.values()].sort((a, b) => Date.parse(a.enviada_em) - Date.parse(b.enviada_em));

  return (
    <ol className="flex flex-col gap-2" aria-live="polite">
      {mensagens.map((m) => {
        const minha = m.remetente_id === usuarioId;
        return (
          <li
            key={m.id}
            className={`max-w-[85%] rounded-lg px-3 py-2 break-words ${
              minha ? "self-end bg-emerald-700 text-white" : "self-start border border-zinc-200 bg-white"
            }`}
          >
            <p className="whitespace-pre-line">{m.conteudo}</p>
            <p className={`text-xs ${minha ? "text-emerald-100" : "text-zinc-500"}`}>
              {minha ? "Você" : nomeOutro} · {horario.format(new Date(m.enviada_em))}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
