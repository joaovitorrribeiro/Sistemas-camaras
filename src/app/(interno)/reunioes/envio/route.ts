import { prisma } from "@/lib/db";
import { lerSessao } from "@/lib/sessao";
import { podeGerenciarReunioes } from "@/lib/permissoes";
import { LIMITE_PARTE_BYTES, TIPOS_REUNIAO, tipoMimeAceito, type TipoReuniaoChave } from "@/lib/reunioes/comum";

const ORIGENS = ["CELULAR", "UPLOAD", "ABA_NAVEGADOR"] as const;

function erro(mensagem: string, status = 400) {
  return Response.json({ erro: mensagem }, { status });
}

/**
 * Recebe as partes do áudio de uma reunião, uma por vez. O aparelho cria o identificador (clientId)
 * ao começar a gravar: assim as partes gravadas sem internet e enviadas depois caem na mesma reunião.
 * Reenviar a mesma parte (mesma ordem) substitui a anterior, então repetir o envio não duplica nada.
 */
export async function POST(req: Request) {
  const sessao = await lerSessao();
  if (!sessao || sessao.trocarSenha) return erro("Sua sessão expirou. Entre de novo; o áudio continua guardado no aparelho.", 401);
  if (!podeGerenciarReunioes(sessao)) return erro("Sem permissão para enviar gravações.", 403);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return erro("Envio incompleto. Tente de novo.");
  }
  const clientId = String(form.get("clientId") ?? "");
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(clientId)) return erro("Identificador da gravação inválido.");
  const origem = ORIGENS.find((o) => o === form.get("origem"));
  if (!origem) return erro("Origem inválida.");
  const titulo = String(form.get("titulo") ?? "").trim().slice(0, 200) || "Reunião sem título";
  const tipo = (Object.keys(TIPOS_REUNIAO).includes(String(form.get("tipo"))) ? form.get("tipo") : "ORDINARIA") as TipoReuniaoChave;
  const dataBruta = new Date(String(form.get("data") ?? ""));
  const data = Number.isNaN(dataBruta.getTime()) ? new Date() : dataBruta;

  const reuniao = await prisma.reuniao.upsert({
    where: { camaraId_clientId: { camaraId: sessao.camaraId, clientId } },
    create: { camaraId: sessao.camaraId, clientId, titulo, tipo, data, origem, criadaPorId: sessao.usuarioId },
    update: {},
  });

  const arquivo = form.get("arquivo");
  if (arquivo instanceof File && arquivo.size > 0) {
    if (arquivo.size > LIMITE_PARTE_BYTES) return erro("Cada parte pode ter no máximo 25 MB.");
    if (!tipoMimeAceito(arquivo.type, arquivo.name)) return erro(`"${arquivo.name}" não é um arquivo de áudio ou vídeo.`);
    const ordem = Number(form.get("ordem"));
    if (!Number.isInteger(ordem) || ordem < 1 || ordem > 10_000) return erro("Número da parte inválido.");
    const duracao = Number(form.get("duracao"));
    const dados = {
      nome: arquivo.name || `parte-${ordem}`,
      tipoMime: arquivo.type || "application/octet-stream",
      tamanho: arquivo.size,
      duracaoSegundos: Number.isFinite(duracao) && duracao > 0 ? Math.round(duracao) : null,
      conteudo: new Uint8Array(await arquivo.arrayBuffer()),
    };
    await prisma.reuniaoParte.upsert({
      where: { reuniaoId_ordem: { reuniaoId: reuniao.id, ordem } },
      create: { reuniaoId: reuniao.id, ordem, ...dados },
      update: dados,
    });
    // Parte que chega depois da transcrição: avisa para transcrever de novo
    if (reuniao.situacao === "TRANSCRITA" || reuniao.situacao === "ATA_GERADA") {
      await prisma.reuniao.update({
        where: { id: reuniao.id },
        data: { situacao: "AGUARDANDO_TRANSCRICAO", erro: "Chegou uma parte do áudio depois da transcrição. Transcreva de novo para incluir." },
      });
    }
  }

  if (form.get("finalizar") === "1") {
    const partes = await prisma.reuniaoParte.findMany({ where: { reuniaoId: reuniao.id }, select: { duracaoSegundos: true } });
    if (partes.length === 0) return erro("Nenhuma parte do áudio chegou ainda.");
    await prisma.reuniao.update({
      where: { id: reuniao.id },
      data: {
        situacao: reuniao.situacao === "RECEBENDO" ? "AGUARDANDO_TRANSCRICAO" : undefined,
        duracaoSegundos: partes.reduce((s, p) => s + (p.duracaoSegundos ?? 0), 0),
      },
    });
  }

  return Response.json({ id: reuniao.id });
}
