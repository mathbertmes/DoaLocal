"use client";

import { useActionState, useRef, useState } from "react";
import { enviarMensagem, type EstadoMensagem } from "../actions";
import { LIMITE_MENSAGEM } from "@/lib/chat";

// RF08 — caixa de envio. Enter envia; Shift+Enter quebra a linha.
export function FormularioMensagem({ chatId }: { chatId: string }) {
  const [estado, acao, enviando] = useActionState<EstadoMensagem, FormData>(
    enviarMensagem.bind(null, chatId),
    {},
  );
  const [texto, setTexto] = useState("");
  const formulario = useRef<HTMLFormElement>(null);

  // Limpa a caixa quando o envio dá certo (ajuste de estado no render).
  const [ultimoEnvio, setUltimoEnvio] = useState(estado.enviadaEm);
  if (estado.enviadaEm !== ultimoEnvio) {
    setUltimoEnvio(estado.enviadaEm);
    if (estado.enviadaEm) setTexto("");
  }

  return (
    <form ref={formulario} action={acao} className="flex flex-col gap-1">
      <div className="flex items-end gap-2">
        <label htmlFor="conteudo" className="sr-only">
          Mensagem
        </label>
        <textarea
          id="conteudo"
          name="conteudo"
          rows={2}
          required
          maxLength={LIMITE_MENSAGEM}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (texto.trim() && !enviando) formulario.current?.requestSubmit();
            }
          }}
          placeholder="Escreva uma mensagem"
          className="min-w-0 flex-1 resize-none rounded-md border border-zinc-300 bg-white px-3 py-2 focus:border-emerald-700 focus:outline-none"
        />
        <button
          type="submit"
          disabled={enviando || !texto.trim()}
          className="h-10 shrink-0 rounded-md bg-emerald-700 px-4 font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
        >
          {enviando ? "Enviando..." : "Enviar"}
        </button>
      </div>
      <div className="flex justify-between gap-2 text-xs">
        <span className="text-red-700" role="alert">
          {estado.erro}
        </span>
        <span className="text-zinc-500">
          {texto.length}/{LIMITE_MENSAGEM}
        </span>
      </div>
    </form>
  );
}
