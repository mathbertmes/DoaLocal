// US05 (RF08) e US06 (RF09, RF10): troca de mensagens e encerramento.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { A, B, C, falha, prepararBanco } from "./apoio.mjs";

let como;
let novoAnuncio;

before(async () => {
  ({ como, novoAnuncio } = await prepararBanco());
});

async function novoChat(recebedor = B, titulo = "Mesa de jantar") {
  const anuncio = await novoAnuncio(A, titulo);
  const { rows } = await como(recebedor, "select public.manifestar_interesse($1) as id", [anuncio]);
  return { anuncio, chat: rows[0].id };
}

const enviar = (quem, chat, texto) =>
  como(quem, "insert into public.mensagens (chat_id, remetente_id, conteudo) values ($1, $2, $3)", [chat, quem, texto]);

test("RF08: doador e recebedor trocam mensagens e leem o histórico em ordem", async () => {
  const { chat } = await novoChat();
  await enviar(A, chat, "Pode buscar sábado?");
  await enviar(B, chat, "Posso sim, às 10h.");
  const { rows } = await como(B, "select conteudo from public.mensagens where chat_id = $1 order by enviada_em, id", [chat]);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].conteudo, "Olá! Tenho interesse neste item.");
});

test("M10: mensagem vazia ou com mais de 1000 caracteres é recusada", async () => {
  const { chat } = await novoChat(B, "Abajur");
  await falha(enviar(B, chat, "   "), "mensagem vazia deveria falhar");
  await falha(enviar(B, chat, "a".repeat(1001)), "mensagem longa deveria falhar");
});

test("RNF03: ninguém envia mensagem em nome do outro participante", async () => {
  const { chat } = await novoChat(B, "Ventilador");
  await falha(como(B, "insert into public.mensagens (chat_id, remetente_id, conteudo) values ($1, $2, 'falsa')", [chat, A]));
  await falha(enviar(C, chat, "intruso"));
});

test("RF10: o doador encerra um chat sem afetar os outros do mesmo anúncio", async () => {
  const anuncio = await novoAnuncio(A, "Bicicleta");
  const chatB = (await como(B, "select public.manifestar_interesse($1) as id", [anuncio])).rows[0].id;
  const chatC = (await como(C, "select public.manifestar_interesse($1) as id", [anuncio])).rows[0].id;

  const r = await como(B, "update public.chats set status = 'ENCERRADO' where id = $1", [chatB]);
  assert.equal(r.affectedRows, 0, "o recebedor não encerra o chat");

  await como(A, "update public.chats set status = 'ENCERRADO' where id = $1", [chatB]);
  const { rows } = await como(A, "select id, status from public.chats where anuncio_id = $1", [anuncio]);
  assert.equal(rows.find((c) => c.id === chatB).status, "ENCERRADO");
  assert.equal(rows.find((c) => c.id === chatC).status, "ATIVO");
  await falha(enviar(B, chatB, "Ainda dá?"), "chat encerrado fica só para leitura");
  await enviar(C, chatC, "Continuo interessada.");
});

test("RF09: anúncio doado sai do mural, arquiva todos os chats e fica só para leitura", async () => {
  const { anuncio, chat } = await novoChat(B, "Guarda-roupa");
  await como(A, "update public.anuncios set status = 'DOADO' where id = $1", [anuncio]);

  assert.equal((await como(null, "select id from public.anuncios where id = $1", [anuncio])).rows.length, 0);
  assert.equal((await como(B, "select status from public.chats where id = $1", [chat])).rows[0].status, "ENCERRADO");
  await falha(enviar(A, chat, "Obrigado!"));
  await falha(como(A, "update public.anuncios set status = 'DISPONIVEL' where id = $1", [anuncio]));
});
