"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { retirarAnuncio } from "@/app/anuncios/actions";

// US07 — editar ou retirar um anúncio disponível. Retirar pede confirmação,
// porque tira o anúncio do mural e encerra as conversas abertas.
export function AcoesAnuncio({ anuncioId, titulo }: { anuncioId: string; titulo: string }) {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string>();

  function retirar() {
    if (!confirm(`Retirar "${titulo}" do mural? As conversas abertas sobre ele serão encerradas.`)) return;
    iniciar(async () => {
      const resultado = await retirarAnuncio(anuncioId);
      setErro(resultado.erro);
    });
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
          onClick={retirar}
          disabled={pendente}
          className="rounded-md border border-red-200 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
        >
          {pendente ? "Retirando..." : "Retirar"}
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
