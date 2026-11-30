"use client";

import { useActionState } from "react";
import { manifestarInteresse, type EstadoInteresse } from "@/app/chats/actions";

const estadoInicial: EstadoInteresse = {};

export function BotaoInteresse({ anuncioId }: { anuncioId: string }) {
  const [estado, acao, enviando] = useActionState(manifestarInteresse, estadoInicial);

  return (
    <form action={acao} className="flex flex-col gap-2">
      <input type="hidden" name="anuncio" value={anuncioId} />
      <button
        type="submit"
        disabled={enviando}
        className="h-10 rounded-md bg-emerald-700 font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
      >
        {enviando ? "Abrindo conversa..." : "Tenho interesse"}
      </button>
      {estado.mensagem && (
        <p aria-live="polite" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {estado.mensagem}
        </p>
      )}
    </form>
  );
}
