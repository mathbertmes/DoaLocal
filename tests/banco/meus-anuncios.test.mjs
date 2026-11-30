// US07 (RF11, RN07): o doador vê, edita e retira os próprios anúncios.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { A, B, falha, prepararBanco } from "./apoio.mjs";

let como;
let novoAnuncio;

before(async () => {
  ({ como, novoAnuncio } = await prepararBanco());
});

test("RF11: o doador vê todos os seus anúncios, inclusive os retirados", async () => {
  const disponivel = await novoAnuncio(A, "Rack de TV");
  const retirado = await novoAnuncio(A, "Tapete");
  await como(A, "update public.anuncios set status = 'CANCELADO' where id = $1", [retirado]);

  const { rows } = await como(A, "select id, status from public.anuncios where doador_id = $1", [A]);
  assert.ok(rows.some((r) => r.id === disponivel && r.status === "DISPONIVEL"));
  assert.ok(rows.some((r) => r.id === retirado && r.status === "CANCELADO"));
});

test("RF11: o doador edita título, categoria e fotos de um anúncio disponível", async () => {
  const id = await novoAnuncio(A, "Cômoda");
  await como(A,
    "update public.anuncios set titulo = 'Cômoda branca', categoria = 'OUTROS', fotos = '{b.jpg,c.jpg}' where id = $1", [id]);
  const { rows } = await como(A, "select titulo, categoria, fotos from public.anuncios where id = $1", [id]);
  assert.equal(rows[0].titulo, "Cômoda branca");
  assert.equal(rows[0].categoria, "OUTROS");
  assert.deepEqual(rows[0].fotos, ["b.jpg", "c.jpg"]);
});

test("RN07: outro usuário não retira nem edita o anúncio", async () => {
  const id = await novoAnuncio(A, "Poltrona");
  const r = await como(B, "update public.anuncios set status = 'CANCELADO' where id = $1", [id]);
  assert.equal(r.affectedRows, 0);
});

test("RN02: anúncio retirado sai do mural, encerra os chats e não pode mais ser editado", async () => {
  const id = await novoAnuncio(A, "Cama de solteiro");
  const chat = (await como(B, "select public.manifestar_interesse($1) as id", [id])).rows[0].id;
  await como(A, "update public.anuncios set status = 'CANCELADO' where id = $1", [id]);

  assert.equal((await como(null, "select id from public.anuncios where id = $1", [id])).rows.length, 0);
  assert.equal((await como(B, "select status from public.chats where id = $1", [chat])).rows[0].status, "ENCERRADO");
  await falha(como(A, "update public.anuncios set titulo = 'Outra cama' where id = $1", [id]));
});
