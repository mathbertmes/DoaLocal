"use client";

import { useEffect } from "react";
import { marcarComoLido } from "../actions";

// Marca como lidas as mensagens recebidas assim que o chat é aberto (RF07).
// Fica no cliente para que o pré-carregamento de links não marque nada.
export function MarcarLido({ chatId }: { chatId: string }) {
  useEffect(() => {
    marcarComoLido(chatId);
  }, [chatId]);

  return null;
}
