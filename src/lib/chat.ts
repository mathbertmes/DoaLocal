// Regras de interesse e de chat (RF06, RF07, RN01, RN06). Funções puras,
// testadas em tests/unidade/chat.test.mjs.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const ehUuid = (valor: string) => UUID.test(valor);

export type AcaoInteresse =
  | { tipo: "entrar" }
  | { tipo: "proprio" }
  | { tipo: "abrir-chat"; chatId: string }
  | { tipo: "indisponivel" }
  | { tipo: "manifestar" };

type SituacaoAnuncio = {
  usuarioId: string | null;
  doadorId: string;
  status: string;
  chatId: string | null;
};

// O que a página do anúncio oferece a quem a visita: o doador nunca
// manifesta interesse no próprio anúncio (RN01), quem já tem chat volta a
// ele (RN06) e só anúncios disponíveis recebem novos interessados.
export function acaoDeInteresse({ usuarioId, doadorId, status, chatId }: SituacaoAnuncio): AcaoInteresse {
  if (usuarioId && usuarioId === doadorId) return { tipo: "proprio" };
  if (usuarioId && chatId) return { tipo: "abrir-chat", chatId };
  if (status !== "DISPONIVEL") return { tipo: "indisponivel" };
  return usuarioId ? { tipo: "manifestar" } : { tipo: "entrar" };
}

type Participantes = {
  doador_id: string;
  doador: { nome: string } | null;
  recebedor: { nome: string } | null;
};

// Nome de quem está do outro lado da conversa e o papel do usuário nela.
export function outroParticipante(chat: Participantes, usuarioId: string) {
  const souDoador = chat.doador_id === usuarioId;
  const outro = souDoador ? chat.recebedor : chat.doador;
  return { nome: outro?.nome ?? "Usuário", souDoador };
}

// RF08 / M10 — mensagens são só texto, de 1 a 1000 caracteres.
export const LIMITE_MENSAGEM = 1000;

export function validarMensagem(texto: string): { conteudo: string } | { erro: string } {
  const conteudo = texto.trim();
  if (!conteudo) return { erro: "Escreva uma mensagem." };
  if (conteudo.length > LIMITE_MENSAGEM) {
    return { erro: `A mensagem pode ter no máximo ${LIMITE_MENSAGEM} caracteres.` };
  }
  return { conteudo };
}
