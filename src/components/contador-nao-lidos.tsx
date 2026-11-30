"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

// TS03 / RF07 — contador de conversas com mensagens não lidas no menu.
// Recalcula sozinho quando chega mensagem nova ou uma é marcada como lida
// (o Realtime só entrega eventos dos chats do próprio usuário, pelo RLS).
export function ContadorNaoLidos({ inicial }: { inicial: number }) {
  const [quantidade, setQuantidade] = useState(inicial);

  // Quando o servidor renderiza o cabeçalho de novo, vale o valor dele.
  const [ultimoInicial, setUltimoInicial] = useState(inicial);
  if (inicial !== ultimoInicial) {
    setUltimoInicial(inicial);
    setQuantidade(inicial);
  }

  useEffect(() => {
    const supabase = createClient();
    const recontar = async () => {
      const { data, error } = await supabase.rpc("contar_chats_nao_lidos");
      if (!error) setQuantidade(Number(data ?? 0));
    };
    const canal = supabase
      .channel("nao-lidos")
      .on("postgres_changes", { event: "*", schema: "public", table: "mensagens" }, recontar)
      .subscribe();
    return () => {
      supabase.removeChannel(canal);
    };
  }, []);

  if (quantidade <= 0) return null;
  return (
    <span
      className="min-w-5 rounded-full bg-emerald-700 px-1.5 text-center text-xs font-medium leading-5 text-white"
      aria-label={`${quantidade} ${quantidade === 1 ? "conversa" : "conversas"} com mensagens não lidas`}
    >
      {quantidade}
    </span>
  );
}
