// Testes da manifestação de interesse e do aviso de não lidas (US04:
// RF06, RF07, RN01, RN06; mudanças M08 e M09).
// Uso: npm run test:banco
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { A, B, C, falha, prepararBanco } from "./apoio.mjs";

let como;
let novoAnuncio;

before(async () => {
  ({ como, novoAnuncio } = await prepararBanco());
});

const manifestar = (usuario, anuncio) =>
  como(usuario, "select public.manifestar_interesse($1) as chat", [anuncio]).then((r) => r.rows[0].chat);

const naoLidos = (usuario) =>
  como(usuario, "select public.contar_chats_nao_lidos() as total").then((r) => r.rows[0].total);

test("RF06 / M09: interesse abre o chat com uma mensagem não lida para o doador", async () => {
  const anuncio = await novoAnuncio(A, "Bicicleta");
  const antes = await naoLidos(A);
  const chat = await manifestar(B, anuncio);

  const { rows } = await como(A, "select doador_id, recebedor_id, status from public.chats where id = $1", [chat]);
  assert.deepEqual(rows[0], { doador_id: A, recebedor_id: B, status: "ATIVO" });
  const mensagens = (await como(A, "select remetente_id, lida from public.mensagens where chat_id = $1", [chat])).rows;
  assert.deepEqual(mensagens, [{ remetente_id: B, lida: false }]);
  assert.equal(await naoLidos(A), antes + 1);
});

test("RN06: novo interesse no mesmo anúncio reabre o chat existente", async () => {
  const anuncio = await novoAnuncio(A, "Guarda-roupa");
  const primeiro = await manifestar(B, anuncio);
  const segundo = await manifestar(B, anuncio);

  assert.equal(segundo, primeiro);
  const { rows } = await como(B, "select count(*)::int as total from public.mensagens where chat_id = $1", [primeiro]);
  assert.equal(rows[0].total, 1);
});

test("RN01: o doador não manifesta interesse no próprio anúncio", async () => {
  const anuncio = await novoAnuncio(A, "Escrivaninha");
  await falha(manifestar(A, anuncio));
});

test("anúncio cancelado não recebe novos interessados", async () => {
  const anuncio = await novoAnuncio(A, "Abajur");
  await como(A, "update public.anuncios set status = 'CANCELADO' where id = $1", [anuncio]);
  await falha(manifestar(C, anuncio));
});

test("visitante sem login não manifesta interesse", async () => {
  const anuncio = await novoAnuncio(A, "Ventilador");
  await falha(manifestar(null, anuncio));
});

test("RF07: só o destinatário marca como lida, e o aviso some", async () => {
  const anuncio = await novoAnuncio(C, "Liquidificador");
  const chat = await manifestar(B, anuncio);
  assert.equal(await naoLidos(C), 1);

  const doRemetente = await como(B, "update public.mensagens set lida = true where chat_id = $1", [chat]);
  assert.equal(doRemetente.affectedRows, 0);

  await como(C, "update public.mensagens set lida = true where chat_id = $1 and remetente_id <> $2", [chat, C]);
  assert.equal(await naoLidos(C), 0);
});

test("chat encerrado pelo doador não é reaberto por novo interesse", async () => {
  const anuncio = await novoAnuncio(A, "Cafeteira");
  const chat = await manifestar(C, anuncio);
  await como(A, "update public.chats set status = 'ENCERRADO' where id = $1", [chat]);

  assert.equal(await manifestar(C, anuncio), chat);
  const { rows } = await como(C, "select status from public.chats where id = $1", [chat]);
  assert.equal(rows[0].status, "ENCERRADO");
});
