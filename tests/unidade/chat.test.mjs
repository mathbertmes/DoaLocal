// Testes unitários das regras de interesse e de chat (RF06, RN01, RN06).
// Uso: npm run test:unidade
import { test } from "node:test";
import assert from "node:assert/strict";
import { acaoDeInteresse, ehUuid, outroParticipante, validarMensagem } from "../../src/lib/chat.ts";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BRUNO = "00000000-0000-0000-0000-00000000000b";
const CHAT = "00000000-0000-0000-0000-0000000000c1";
const base = { usuarioId: BRUNO, doadorId: ANA, status: "DISPONIVEL", chatId: null };

test("visitante sem login é convidado a entrar", () => {
  assert.deepEqual(acaoDeInteresse({ ...base, usuarioId: null }), { tipo: "entrar" });
});

test("usuário logado em anúncio disponível pode manifestar interesse", () => {
  assert.deepEqual(acaoDeInteresse(base), { tipo: "manifestar" });
});

test("RN01: o doador não manifesta interesse no próprio anúncio", () => {
  assert.deepEqual(acaoDeInteresse({ ...base, usuarioId: ANA }), { tipo: "proprio" });
});

test("RN06: quem já tem chat volta para a mesma conversa, mesmo após a doação", () => {
  assert.deepEqual(acaoDeInteresse({ ...base, chatId: CHAT }), { tipo: "abrir-chat", chatId: CHAT });
  assert.deepEqual(acaoDeInteresse({ ...base, chatId: CHAT, status: "DOADO" }), { tipo: "abrir-chat", chatId: CHAT });
});

test("anúncio doado ou cancelado não recebe novos interessados", () => {
  assert.deepEqual(acaoDeInteresse({ ...base, status: "DOADO" }), { tipo: "indisponivel" });
  assert.deepEqual(acaoDeInteresse({ ...base, usuarioId: null, status: "CANCELADO" }), { tipo: "indisponivel" });
});

test("mostra o outro participante e o papel do usuário no chat", () => {
  const chat = { doador_id: ANA, doador: { nome: "Ana" }, recebedor: { nome: "Bruno" } };
  assert.deepEqual(outroParticipante(chat, ANA), { nome: "Bruno", souDoador: true });
  assert.deepEqual(outroParticipante(chat, BRUNO), { nome: "Ana", souDoador: false });
});

test("só aceita ids no formato UUID", () => {
  assert.equal(ehUuid(CHAT), true);
  assert.equal(ehUuid("1 or 1=1"), false);
});

test("RF08 / M10: mensagem tem de 1 a 1000 caracteres, sem espaços nas pontas", () => {
  assert.deepEqual(validarMensagem("  Posso buscar amanhã?  "), { conteudo: "Posso buscar amanhã?" });
  assert.ok("erro" in validarMensagem("   "));
  assert.ok("conteudo" in validarMensagem("a".repeat(1000)));
  assert.ok("erro" in validarMensagem("a".repeat(1001)));
});
