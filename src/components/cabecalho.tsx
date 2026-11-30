import { Suspense } from "react";
import Link from "next/link";
import { obterUsuarioAtual } from "@/lib/supabase/usuario-atual";
import { createClient } from "@/lib/supabase/server";
import { sair } from "@/app/(auth)/actions";
import { ContadorNaoLidos } from "./contador-nao-lidos";

// O logotipo faz parte do shell estático; a área do usuário lê a sessão
// (cookies) e por isso é carregada por streaming dentro do Suspense.
export function Cabecalho() {
  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="max-w-5xl mx-auto px-4 min-h-14 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Link href="/" className="font-semibold text-emerald-700 text-lg">
          DoaLocal
        </Link>
        <Suspense fallback={<div className="h-8 w-32 rounded-md bg-zinc-100" aria-hidden />}>
          <MenuUsuario />
        </Suspense>
      </div>
    </header>
  );
}

async function MenuUsuario() {
  const usuario = await obterUsuarioAtual();
  const naoLidos = usuario ? await contarChatsNaoLidos() : 0;

  return (
    <nav className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
      {usuario ? (
        <>
          <Link
            href="/anuncios/novo"
            className="rounded-md bg-emerald-700 px-3 py-1.5 font-medium text-white hover:bg-emerald-800"
          >
            Anunciar
          </Link>
          <Link href="/chats" className="flex items-center gap-1.5 text-zinc-700 hover:text-emerald-700">
            Conversas
            <ContadorNaoLidos inicial={naoLidos} />
          </Link>
          <Link href="/meus-anuncios" className="text-zinc-700 hover:text-emerald-700">
            Meus anúncios
          </Link>
          <Link href="/perfil" className="text-zinc-700 hover:text-emerald-700">
            {/* TS04: em telas estreitas, "Perfil" ocupa menos espaço que a saudação. */}
            <span className="sm:hidden">Perfil</span>
            <span className="hidden sm:inline">Olá, {usuario.nome.split(" ")[0]}</span>
          </Link>
          <form action={sair}>
            <button type="submit" className="text-zinc-500 hover:text-zinc-900">
              Sair
            </button>
          </form>
        </>
      ) : (
        <>
          <Link href="/login" className="text-zinc-700 hover:text-emerald-700">
            Entrar
          </Link>
          <Link
            href="/cadastro"
            className="rounded-md bg-emerald-700 px-3 py-1.5 font-medium text-white hover:bg-emerald-800"
          >
            Criar conta
          </Link>
        </>
      )}
    </nav>
  );
}

// RF07 — quantidade de chats com mensagens não lidas (inclui novos
// interesses nos anúncios do usuário, M09). Uma falha na contagem não
// deve derrubar o cabeçalho.
async function contarChatsNaoLidos(): Promise<number> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("contar_chats_nao_lidos");
  return error ? 0 : Number(data ?? 0);
}
