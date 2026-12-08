-- CreateEnum
CREATE TYPE "TipoDocumentoReferencia" AS ENUM ('REGIMENTO_INTERNO', 'LEI_ORGANICA', 'LEI_MUNICIPAL', 'RESOLUCAO', 'OUTRO');

-- CreateEnum
CREATE TYPE "TipoProposicao" AS ENUM ('INDICACAO', 'REQUERIMENTO', 'MOCAO', 'PROJETO_LEI', 'PROJETO_RESOLUCAO', 'PROJETO_DECRETO_LEGISLATIVO');

-- CreateEnum
CREATE TYPE "SituacaoProposicao" AS ENUM ('RASCUNHO', 'PROTOCOLADA', 'EM_PAUTA', 'ARQUIVADA');

-- AlterTable
ALTER TABLE "Camara" ADD COLUMN     "cotasPorPerfil" JSONB,
ADD COLUMN     "tetoMensalAcoesIa" INTEGER;

-- CreateTable
CREATE TABLE "DocumentoReferencia" (
    "id" TEXT NOT NULL,
    "camaraId" TEXT NOT NULL,
    "tipo" "TipoDocumentoReferencia" NOT NULL,
    "titulo" TEXT NOT NULL,
    "conteudo" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentoReferencia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModeloDocumento" (
    "id" TEXT NOT NULL,
    "camaraId" TEXT NOT NULL,
    "tipo" "TipoProposicao" NOT NULL,
    "estrutura" TEXT NOT NULL,
    "instrucoes" TEXT,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ModeloDocumento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Proposicao" (
    "id" TEXT NOT NULL,
    "camaraId" TEXT NOT NULL,
    "tipo" "TipoProposicao" NOT NULL,
    "ano" INTEGER NOT NULL,
    "numero" INTEGER,
    "situacao" "SituacaoProposicao" NOT NULL DEFAULT 'RASCUNHO',
    "autorId" TEXT NOT NULL,
    "criadaPorId" TEXT NOT NULL,
    "ementa" TEXT NOT NULL DEFAULT '',
    "texto" TEXT NOT NULL DEFAULT '',
    "protocoladaEm" TIMESTAMP(3),
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadaEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Proposicao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UsoIa" (
    "id" TEXT NOT NULL,
    "camaraId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "proposicaoId" TEXT,
    "acao" TEXT NOT NULL,
    "modelo" TEXT NOT NULL,
    "sucesso" BOOLEAN NOT NULL,
    "tokensEntrada" INTEGER NOT NULL DEFAULT 0,
    "tokensSaida" INTEGER NOT NULL DEFAULT 0,
    "tokensCacheLeitura" INTEGER NOT NULL DEFAULT 0,
    "tokensCacheEscrita" INTEGER NOT NULL DEFAULT 0,
    "custoEstimadoUsd" DECIMAL(10,6) NOT NULL DEFAULT 0,
    "entrada" TEXT,
    "resultado" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UsoIa_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DocumentoReferencia_camaraId_idx" ON "DocumentoReferencia"("camaraId");

-- CreateIndex
CREATE UNIQUE INDEX "ModeloDocumento_camaraId_tipo_key" ON "ModeloDocumento"("camaraId", "tipo");

-- CreateIndex
CREATE INDEX "Proposicao_camaraId_situacao_idx" ON "Proposicao"("camaraId", "situacao");

-- CreateIndex
CREATE UNIQUE INDEX "Proposicao_camaraId_tipo_ano_numero_key" ON "Proposicao"("camaraId", "tipo", "ano", "numero");

-- CreateIndex
CREATE INDEX "UsoIa_camaraId_criadoEm_idx" ON "UsoIa"("camaraId", "criadoEm");

-- CreateIndex
CREATE INDEX "UsoIa_usuarioId_criadoEm_idx" ON "UsoIa"("usuarioId", "criadoEm");

-- AddForeignKey
ALTER TABLE "DocumentoReferencia" ADD CONSTRAINT "DocumentoReferencia_camaraId_fkey" FOREIGN KEY ("camaraId") REFERENCES "Camara"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModeloDocumento" ADD CONSTRAINT "ModeloDocumento_camaraId_fkey" FOREIGN KEY ("camaraId") REFERENCES "Camara"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Proposicao" ADD CONSTRAINT "Proposicao_camaraId_fkey" FOREIGN KEY ("camaraId") REFERENCES "Camara"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Proposicao" ADD CONSTRAINT "Proposicao_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES "Vereador"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Proposicao" ADD CONSTRAINT "Proposicao_criadaPorId_fkey" FOREIGN KEY ("criadaPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UsoIa" ADD CONSTRAINT "UsoIa_camaraId_fkey" FOREIGN KEY ("camaraId") REFERENCES "Camara"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UsoIa" ADD CONSTRAINT "UsoIa_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UsoIa" ADD CONSTRAINT "UsoIa_proposicaoId_fkey" FOREIGN KEY ("proposicaoId") REFERENCES "Proposicao"("id") ON DELETE SET NULL ON UPDATE CASCADE;
