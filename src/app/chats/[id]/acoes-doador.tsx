"use client";

import { useState, useTransition } from "react";
import { concluirDoacao } from "@/app/anuncios/actions";
import { encerrarChat } from "../actions";

// US06 — ações do doador dentro da conversa: concluir a doação (RF09) ou
// encerrar só esta negociação (RF10). As duas pedem confirmação, porque
// não podem ser desfeitas.
export function AcoesDoador({ chatId, anuncioId, nome }: { chatId: string; anuncioId: string; nome: string }) {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string>();

  function executar(pergunta: string, acao: () => Promise<{ erro?: string }>) {
    if (!confirm(pergunta)) return;
    iniciar(async () => setErro((await acao()).erro));
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pendente}
          onClick={() =>
            executar(
              `Confirmar que o item foi doado para ${nome}? O anúncio sai do mural e todas as conversas sobre ele são encerradas.`,
              () => concluirDoacao(anuncioId),
            )
          }
          className="rounded-md bg-emerald-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
        >
          Concluir doação para {nome}
        </button>
        <button
          type="button"
          disabled={pendente}
          onClick={() =>
            executar(
              `Encerrar a conversa com ${nome}? O anúncio continua no mural para outros interessados.`,
              () => encerrarChat(chatId),
            )
          }
          className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
        >
          Encerrar conversa
        </button>
      </div>
      {erro && (
        <p role="alert" className="text-sm text-red-700">
          {erro}
        </p>
      )}
    </div>
  );
}
