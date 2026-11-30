import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ehUuid } from "@/lib/chat";
import { FormularioAnuncio, type AnuncioEditavel } from "@/app/anuncios/novo/formulario-anuncio";

export const metadata: Metadata = { title: "Editar anúncio | DoaLocal" };

export default function EditarAnuncioPage({ params }: PageProps<"/meus-anuncios/[id]/editar">) {
  return (
    <section className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <div>
        <Link href="/meus-anuncios" className="text-sm text-emerald-700 hover:underline">
          ← Meus anúncios
        </Link>
        <h1 className="text-2xl font-semibold">Editar anúncio</h1>
      </div>
      <Suspense fallback={<div className="h-96 rounded-md bg-zinc-100" aria-hidden />}>
        <ConteudoEdicao params={params} />
      </Suspense>
    </section>
  );
}

// RN07 — só o doador edita, e só anúncios ainda disponíveis.
async function ConteudoEdicao({ params }: Pick<PageProps<"/meus-anuncios/[id]/editar">, "params">) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();

  await connection();
  const supabase = await createClient();
  const { data: sessao } = await supabase.auth.getClaims();
  const usuarioId = sessao?.claims?.sub;
  if (!usuarioId) redirect(`/login?next=/meus-anuncios/${id}/editar`);

  const { data: anuncio } = await supabase
    .from("anuncios")
    .select("id, titulo, descricao, categoria, bairro, cidade, fotos, status")
    .eq("id", id)
    .eq("doador_id", usuarioId)
    .maybeSingle();
  if (!anuncio) notFound();

  if (anuncio.status !== "DISPONIVEL") {
    return (
      <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
        Este anúncio já foi finalizado e não pode mais ser editado.
      </p>
    );
  }

  return <FormularioAnuncio usuarioId={usuarioId} anuncio={anuncio as AnuncioEditavel} />;
}
