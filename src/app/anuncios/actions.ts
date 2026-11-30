"use server";

import { redirect } from "next/navigation";
import { refresh, revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ehUuid } from "@/lib/chat";
import {
  caminhosDeFotosValidos,
  validarAnuncio,
  type ErrosAnuncio,
} from "@/lib/validacao/anuncio";

export type EstadoAnuncio = {
  erros?: ErrosAnuncio;
  mensagem?: string;
};

const texto = (formData: FormData, campo: string) => String(formData.get(campo) ?? "");

function lerFormulario(formData: FormData, usuarioId: string) {
  const dados = {
    titulo: texto(formData, "titulo"),
    descricao: texto(formData, "descricao"),
    categoria: texto(formData, "categoria"),
    bairro: texto(formData, "bairro"),
    cidade: texto(formData, "cidade"),
  };
  const fotos = formData.getAll("fotos").map(String);
  const erros = validarAnuncio(dados);
  if (!caminhosDeFotosValidos(fotos, usuarioId)) {
    erros.fotos = "Envie de 1 a 5 fotos.";
  }
  return { dados, fotos, erros };
}

// RF03 — publica o anúncio. As fotos já foram enviadas pelo navegador ao
// Storage (o limite de corpo da requisição não comporta até 5 fotos de 5 MB);
// aqui chegam apenas os caminhos, que são conferidos antes de gravar.
export async function publicarAnuncio(
  _estado: EstadoAnuncio,
  formData: FormData,
): Promise<EstadoAnuncio> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const usuarioId = data?.claims?.sub;
  if (!usuarioId) redirect("/login?next=/anuncios/novo");

  const { dados, fotos, erros } = lerFormulario(formData, usuarioId);
  if (Object.keys(erros).length > 0) {
    return { erros };
  }

  // O RLS garante que o doador_id é o do usuário logado e o status inicial
  // é DISPONIVEL; a tabela confere os limites de cada campo (TS01).
  const { error } = await supabase.from("anuncios").insert({
    doador_id: usuarioId,
    titulo: dados.titulo.trim(),
    descricao: dados.descricao.trim(),
    categoria: dados.categoria,
    bairro: dados.bairro.trim(),
    cidade: dados.cidade.trim(),
    fotos,
  });

  if (error) {
    return { mensagem: "Não foi possível publicar o anúncio. Tente novamente." };
  }

  revalidatePath("/");
  redirect("/?publicado=1");
}

// US07 / RF11 — edita título, descrição, categoria, bairro, cidade e fotos.
// Só o doador altera (RN07, pelo RLS) e só enquanto o anúncio estiver
// disponível (gatilho validar_alteracao_anuncio). As fotos novas já foram
// enviadas pelo navegador; as que saíram do anúncio são apagadas do Storage.
export async function editarAnuncio(
  anuncioId: string,
  _estado: EstadoAnuncio,
  formData: FormData,
): Promise<EstadoAnuncio> {
  if (!ehUuid(anuncioId)) return { mensagem: "Anúncio inválido." };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const usuarioId = data?.claims?.sub;
  if (!usuarioId) redirect(`/login?next=/meus-anuncios/${anuncioId}/editar`);

  const { dados, fotos, erros } = lerFormulario(formData, usuarioId);
  if (Object.keys(erros).length > 0) {
    return { erros };
  }

  const { data: atual } = await supabase
    .from("anuncios")
    .select("fotos, status")
    .eq("id", anuncioId)
    .eq("doador_id", usuarioId)
    .maybeSingle();
  if (!atual || atual.status !== "DISPONIVEL") {
    return { mensagem: "Só é possível editar anúncios seus que ainda estão disponíveis." };
  }

  const { error } = await supabase
    .from("anuncios")
    .update({
      titulo: dados.titulo.trim(),
      descricao: dados.descricao.trim(),
      categoria: dados.categoria,
      bairro: dados.bairro.trim(),
      cidade: dados.cidade.trim(),
      fotos,
    })
    .eq("id", anuncioId)
    .eq("doador_id", usuarioId);
  if (error) {
    return { mensagem: "Não foi possível salvar as alterações. Tente novamente." };
  }

  const removidas = (atual.fotos as string[]).filter((f) => !fotos.includes(f));
  if (removidas.length) await supabase.storage.from("anuncios").remove(removidas);

  revalidatePath("/");
  redirect("/meus-anuncios?editado=1");
}

// US07 / RN02 — retira (cancela) o anúncio: ele sai do mural e os chats
// abertos são encerrados pelo gatilho arquivar_chats_do_anuncio.
export async function retirarAnuncio(anuncioId: string): Promise<{ erro?: string }> {
  if (!ehUuid(anuncioId)) return { erro: "Anúncio inválido." };
  return alterarStatus(anuncioId, "CANCELADO");
}

// US06 / RF09 — marca o anúncio como DOADO: ele sai do mural (RN02) e o
// gatilho arquivar_chats_do_anuncio encerra todas as conversas dele.
export async function concluirDoacao(anuncioId: string): Promise<{ erro?: string }> {
  if (!ehUuid(anuncioId)) return { erro: "Anúncio inválido." };
  return alterarStatus(anuncioId, "DOADO");
}

async function alterarStatus(
  anuncioId: string,
  status: "CANCELADO" | "DOADO",
): Promise<{ erro?: string }> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const usuarioId = data?.claims?.sub;
  if (!usuarioId) redirect("/login?next=/meus-anuncios");

  const { error, count } = await supabase
    .from("anuncios")
    .update({ status }, { count: "exact" })
    .eq("id", anuncioId)
    .eq("doador_id", usuarioId)
    .eq("status", "DISPONIVEL");
  if (error || !count) {
    return { erro: "Não foi possível atualizar o anúncio. Ele pode já ter sido finalizado." };
  }

  revalidatePath("/");
  refresh();
  return {};
}
