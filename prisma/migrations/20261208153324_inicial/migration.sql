-- CreateEnum
CREATE TYPE "Perfil" AS ENUM ('ADMIN', 'SECRETARIA', 'JURIDICO', 'VEREADOR', 'ASSESSOR');

-- CreateEnum
CREATE TYPE "Area" AS ENUM ('SAUDE', 'EDUCACAO', 'ASSISTENCIA_SOCIAL', 'INFRAESTRUTURA', 'ESPORTE_LAZER', 'CULTURA', 'AGRICULTURA', 'MEIO_AMBIENTE', 'SEGURANCA', 'OUTRA');

-- CreateEnum
CREATE TYPE "Gnd" AS ENUM ('GND3_OUTRAS_DESPESAS_CORRENTES', 'GND4_INVESTIMENTOS', 'GND5_INVERSOES_FINANCEIRAS');

-- CreateEnum
CREATE TYPE "AnuenciaSus" AS ENUM ('NAO_SE_APLICA', 'PENDENTE', 'CONCEDIDA');

-- CreateEnum
CREATE TYPE "SituacaoEmenda" AS ENUM ('RASCUNHO', 'PROPOSTA', 'APROVADA', 'EM_EXECUCAO', 'CONCLUIDA', 'IMPEDIDA', 'REJEITADA');

-- CreateTable
CREATE TABLE "Camara" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "municipio" TEXT NOT NULL,
    "uf" TEXT NOT NULL DEFAULT 'MG',
    "cnpj" TEXT,
    "slug" TEXT NOT NULL,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Camara_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Usuario" (
    "id" TEXT NOT NULL,
    "camaraId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "perfil" "Perfil" NOT NULL,
    "vereadorId" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Vereador" (
    "id" TEXT NOT NULL,
    "camaraId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "partido" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Vereador_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Emenda" (
    "id" TEXT NOT NULL,
    "camaraId" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "exercicio" INTEGER NOT NULL,
    "situacao" "SituacaoEmenda" NOT NULL DEFAULT 'RASCUNHO',
    "area" "Area" NOT NULL,
    "vereadorId" TEXT NOT NULL,
    "partidoNaEpoca" TEXT NOT NULL,
    "numeroLoa" TEXT,
    "objeto" TEXT NOT NULL,
    "valor" DECIMAL(14,2) NOT NULL,
    "orgaoExecutor" TEXT,
    "localidade" TEXT,
    "regiao" TEXT,
    "cronograma" TEXT,
    "instrumentos" TEXT,
    "planoTrabalhoUrl" TEXT,
    "relatorioGestaoUrl" TEXT,
    "beneficiarioNome" TEXT,
    "beneficiarioCnpj" TEXT,
    "dataRecurso" TIMESTAMP(3),
    "gestorResponsavel" TEXT,
    "gnd" "Gnd",
    "banco" TEXT,
    "agencia" TEXT,
    "conta" TEXT,
    "anuenciaSus" "AnuenciaSus" NOT NULL DEFAULT 'NAO_SE_APLICA',
    "valorEmpenhado" DECIMAL(14,2),
    "valorLiquidado" DECIMAL(14,2),
    "valorPago" DECIMAL(14,2),
    "execucaoAtualizadaEm" TIMESTAMP(3),
    "execucaoFonte" TEXT,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadaEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Emenda_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HistoricoEmenda" (
    "id" TEXT NOT NULL,
    "emendaId" TEXT NOT NULL,
    "usuarioId" TEXT,
    "acao" TEXT NOT NULL,
    "alteracoes" JSONB NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HistoricoEmenda_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Camara_slug_key" ON "Camara"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_email_key" ON "Usuario"("email");

-- CreateIndex
CREATE INDEX "Usuario_camaraId_idx" ON "Usuario"("camaraId");

-- CreateIndex
CREATE INDEX "Vereador_camaraId_idx" ON "Vereador"("camaraId");

-- CreateIndex
CREATE INDEX "Emenda_camaraId_exercicio_idx" ON "Emenda"("camaraId", "exercicio");

-- CreateIndex
CREATE UNIQUE INDEX "Emenda_camaraId_codigo_key" ON "Emenda"("camaraId", "codigo");

-- CreateIndex
CREATE INDEX "HistoricoEmenda_emendaId_idx" ON "HistoricoEmenda"("emendaId");

-- AddForeignKey
ALTER TABLE "Usuario" ADD CONSTRAINT "Usuario_camaraId_fkey" FOREIGN KEY ("camaraId") REFERENCES "Camara"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Usuario" ADD CONSTRAINT "Usuario_vereadorId_fkey" FOREIGN KEY ("vereadorId") REFERENCES "Vereador"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vereador" ADD CONSTRAINT "Vereador_camaraId_fkey" FOREIGN KEY ("camaraId") REFERENCES "Camara"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Emenda" ADD CONSTRAINT "Emenda_camaraId_fkey" FOREIGN KEY ("camaraId") REFERENCES "Camara"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Emenda" ADD CONSTRAINT "Emenda_vereadorId_fkey" FOREIGN KEY ("vereadorId") REFERENCES "Vereador"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HistoricoEmenda" ADD CONSTRAINT "HistoricoEmenda_emendaId_fkey" FOREIGN KEY ("emendaId") REFERENCES "Emenda"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HistoricoEmenda" ADD CONSTRAINT "HistoricoEmenda_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
