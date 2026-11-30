// Apoio aos testes de banco: aplica as migrações em um PostgreSQL embarcado
// (PGlite) com um stub do Supabase Auth e cria os usuários Ana (A),
// Bruno (B) e Carla (C).
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

const RAIZ = fileURLToPath(new URL("../../", import.meta.url));
export const A = "00000000-0000-0000-0000-00000000000a";
export const B = "00000000-0000-0000-0000-00000000000b";
export const C = "00000000-0000-0000-0000-00000000000c";

export async function falha(promessa, mensagem) {
  await assert.rejects(promessa, undefined, mensagem);
}

export async function prepararBanco() {
  const db = new PGlite();
  await db.exec(readFileSync(join(RAIZ, "tests/banco/supabase-stub.sql"), "utf8"));
  const pasta = join(RAIZ, "supabase/migrations");
  for (const arquivo of readdirSync(pasta).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(pasta, arquivo), "utf8"));
  }
  for (const [id, nome] of [[A, "Ana"], [B, "Bruno"], [C, "Carla"]]) {
    await db.query(
      "insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)",
      [id, `${nome.toLowerCase()}@teste.com`, JSON.stringify({ nome })],
    );
  }

  // Executa SQL como um usuário autenticado (ou anônimo, se id for null).
  async function como(id, sql, params = []) {
    await db.exec("reset role;");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id ?? ""]);
    await db.exec(id ? "set role authenticated;" : "set role anon;");
    try {
      return await db.query(sql, params);
    } finally {
      await db.exec("reset role;");
    }
  }

  const novoAnuncio = (doador, titulo = "Sofá de 3 lugares") =>
    como(
      doador,
      `insert into public.anuncios (doador_id, titulo, descricao, categoria, bairro, cidade, fotos)
       values ($1, $2, 'Sofá em bom estado, retirar no local.', 'MOVEIS', 'Centro', 'Itajaí', '{a.jpg}')
       returning id`,
      [doador, titulo],
    ).then((r) => r.rows[0].id);

  return { db, como, novoAnuncio };
}
