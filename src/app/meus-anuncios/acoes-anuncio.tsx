"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { concluirDoacao, retirarAnuncio } from "@/app/anuncios/actions";

// US07 — editar ou retirar um anúncio disponível; US06 — marcar como doado.
// Retirar e doar pedem confirmação, porque tiram o anúncio do mural e
// encerram as conversas abertas.
export function AcoesAnuncio({ anuncioId, titulo }: { anuncioId: string; titulo: string }) {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string>();

  function executar(pergunta: string, acao: () => Promise<{ erro?: string }>) {
    if (!confirm(pergunta)) return;
    iniciar(async () => setErro((await acao()).erro));
  }

  return (
    <div className="flex flex-col gap-1 sm:items-end">
      <div className="flex flex-wrap gap-2">
        <Link
          href={`/meus-anuncios/${anuncioId}/editar`}
          className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
        >
          Editar
        </Link>
        <button
          type="button"
          disabled={pendente}
          onClick={() =>
            executar(`Marcar "${titulo}" como doado? Ele sai do mural e as conversas sobre ele são arquivadas.`, () =>
              concluirDoacao(anuncioId),
            )
          }
          className="rounded-md border border-emerald-700 px-3 py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
        >
          Marcar como doado
        </button>
        <button
          type="button"
          onClick={() =>
            executar(`Retirar "${titulo}" do mural? As conversas abertas sobre ele serão encerradas.`, () =>
              retirarAnuncio(anuncioId),
            )
          }
          disabled={pendente}
          className="rounded-md border border-red-200 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
        >
          Retirar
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
