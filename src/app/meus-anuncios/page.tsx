import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { urlDaFoto } from "@/lib/fotos";
import { rotuloCategoria } from "@/lib/mural";
import { AcoesAnuncio } from "./acoes-anuncio";

export const metadata: Metadata = { title: "Meus anúncios | DoaLocal" };

export default function MeusAnunciosPage({ searchParams }: PageProps<"/meus-anuncios">) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Meus anúncios</h1>
        <Link
          href="/anuncios/novo"
          className="rounded-md bg-emerald-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-800"
        >
          Novo anúncio
        </Link>
      </div>
      <Suspense fallback={<div className="h-40 rounded-lg bg-zinc-100" aria-hidden />}>
        <ListaMeusAnuncios searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

const STATUS: Record<string, { rotulo: string; classe: string }> = {
  DISPONIVEL: { rotulo: "Disponível", classe: "bg-emerald-50 text-emerald-800" },
  DOADO: { rotulo: "Doado", classe: "bg-sky-50 text-sky-800" },
  CANCELADO: { rotulo: "Retirado", classe: "bg-zinc-100 text-zinc-600" },
};

// US07 / RF11 — todos os anúncios do doador, com o status de cada um. O
// filtro por doador_id deixa de fora os anúncios de terceiros que o RLS
// também mostraria (os que têm chat com o usuário).
async function ListaMeusAnuncios({ searchParams }: Pick<PageProps<"/meus-anuncios">, "searchParams">) {
  await connection();
  const supabase = await createClient();
  const { data: sessao } = await supabase.auth.getClaims();
  const usuarioId = sessao?.claims?.sub;
  if (!usuarioId) redirect("/login?next=/meus-anuncios");

  const [{ editado }, { data: anuncios }, { data: chats }] = await Promise.all([
    searchParams,
    supabase
      .from("anuncios")
      .select("id, titulo, categoria, bairro, cidade, fotos, status, publicado_em")
      .eq("doador_id", usuarioId)
      .order("publicado_em", { ascending: false }),
    supabase.from("chats").select("anuncio_id").eq("doador_id", usuarioId),
  ]);

  const interessados = new Map<string, number>();
  for (const c of chats ?? []) interessados.set(c.anuncio_id, (interessados.get(c.anuncio_id) ?? 0) + 1);

  return (
    <div className="flex flex-col gap-4">
      {editado && (
        <p role="status" className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Alterações salvas.
        </p>
      )}
      {!anuncios?.length ? (
        <p className="rounded-lg border border-zinc-200 bg-white p-6 text-zinc-600">
          Você ainda não publicou nenhum anúncio.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {anuncios.map((a) => {
            const status = STATUS[a.status] ?? STATUS.DISPONIVEL;
            const qtd = interessados.get(a.id) ?? 0;
            return (
              <li
                key={a.id}
                className="flex flex-col gap-3 rounded-lg border border-zinc-200 bg-white p-3 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md bg-zinc-100">
                    <Image src={urlDaFoto((a.fotos as string[])[0])} alt="" fill sizes="64px" className="object-cover" />
                  </div>
                  <div className="min-w-0">
                    <Link href={`/anuncios/${a.id}`} className="block truncate font-medium hover:text-emerald-700">
                      {a.titulo}
                    </Link>
                    <p className="truncate text-sm text-zinc-500">
                      {rotuloCategoria(a.categoria)} · {a.bairro}, {a.cidade}
                    </p>
                    <p className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={`rounded-full px-2 py-0.5 font-medium ${status.classe}`}>{status.rotulo}</span>
                      <span className="text-zinc-500">
                        {qtd} {qtd === 1 ? "interessado" : "interessados"}
                      </span>
                    </p>
                  </div>
                </div>
                {a.status === "DISPONIVEL" && <AcoesAnuncio anuncioId={a.id} titulo={a.titulo} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
