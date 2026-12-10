-- CreateEnum
CREATE TYPE "ModoTranscricao" AS ENUM ('SIMULACAO', 'API');

-- CreateEnum
CREATE TYPE "ModoIntegracao" AS ENUM ('DESATIVADA', 'SIMULACAO', 'ATIVA');

-- CreateEnum
CREATE TYPE "TipoReuniao" AS ENUM ('ORDINARIA', 'EXTRAORDINARIA', 'SOLENE', 'COMISSAO', 'AUDIENCIA_PUBLICA', 'OUTRA');

-- CreateEnum
CREATE TYPE "OrigemReuniao" AS ENUM ('CELULAR', 'UPLOAD', 'ABA_NAVEGADOR', 'GOOGLE_MEET', 'ROBO');

-- CreateEnum
CREATE TYPE "SituacaoReuniao" AS ENUM ('RECEBENDO', 'AGUARDANDO_TRANSCRICAO', 'AGUARDANDO_ROBO', 'TRANSCRITA', 'ATA_GERADA');

-- AlterTable
ALTER TABLE "Camara" ADD COLUMN     "instrucoesAta" TEXT,
ADD COLUMN     "meetClientId" TEXT,
ADD COLUMN     "meetClientSecret" TEXT,
ADD COLUMN     "meetContaEmail" TEXT,
ADD COLUMN     "meetModo" "ModoIntegracao" NOT NULL DEFAULT 'DESATIVADA',
ADD COLUMN     "meetRefreshToken" TEXT,
ADD COLUMN     "modeloAta" TEXT,
ADD COLUMN     "reuniaoAbaNavegador" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "roboChave" TEXT,
ADD COLUMN     "roboCustoHoraUsd" DECIMAL(8,4),
ADD COLUMN     "roboModo" "ModoIntegracao" NOT NULL DEFAULT 'DESATIVADA',
ADD COLUMN     "roboNome" TEXT,
ADD COLUMN     "roboRegiao" TEXT,
ADD COLUMN     "transcricaoChave" TEXT,
ADD COLUMN     "transcricaoCustoMinutoUsd" DECIMAL(8,4),
ADD COLUMN     "transcricaoModelo" TEXT,
ADD COLUMN     "transcricaoModo" "ModoTranscricao" NOT NULL DEFAULT 'SIMULACAO',
ADD COLUMN     "transcricaoUrl" TEXT;

-- CreateTable
CREATE TABLE "Reuniao" (
    "id" TEXT NOT NULL,
    "camaraId" TEXT NOT NULL,
    "clientId" TEXT,
    "titulo" TEXT NOT NULL,
    "tipo" "TipoReuniao" NOT NULL DEFAULT 'ORDINARIA',
    "data" TIMESTAMP(3) NOT NULL,
    "origem" "OrigemReuniao" NOT NULL,
    "situacao" "SituacaoReuniao" NOT NULL DEFAULT 'RECEBENDO',
    "criadaPorId" TEXT NOT NULL,
    "duracaoSegundos" INTEGER NOT NULL DEFAULT 0,
    "linkReuniao" TEXT,
    "roboId" TEXT,
    "transcricao" TEXT,
    "ata" TEXT,
    "presencas" JSONB,
    "votacoes" JSONB,
    "encaminhamentos" JSONB,
    "pautaProxima" JSONB,
    "pendencias" JSONB,
    "ataDemonstracao" BOOLEAN NOT NULL DEFAULT false,
    "ataGeradaEm" TIMESTAMP(3),
    "erro" TEXT,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadaEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Reuniao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReuniaoParte" (
    "id" TEXT NOT NULL,
    "reuniaoId" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,
    "tipoMime" TEXT NOT NULL,
    "tamanho" INTEGER NOT NULL,
    "duracaoSegundos" INTEGER,
    "conteudo" BYTEA NOT NULL,
    "transcricao" TEXT,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReuniaoParte_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Reuniao_camaraId_data_idx" ON "Reuniao"("camaraId", "data");

-- CreateIndex
CREATE UNIQUE INDEX "Reuniao_camaraId_clientId_key" ON "Reuniao"("camaraId", "clientId");

-- CreateIndex
CREATE UNIQUE INDEX "ReuniaoParte_reuniaoId_ordem_key" ON "ReuniaoParte"("reuniaoId", "ordem");

-- AddForeignKey
ALTER TABLE "Reuniao" ADD CONSTRAINT "Reuniao_camaraId_fkey" FOREIGN KEY ("camaraId") REFERENCES "Camara"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reuniao" ADD CONSTRAINT "Reuniao_criadaPorId_fkey" FOREIGN KEY ("criadaPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReuniaoParte" ADD CONSTRAINT "ReuniaoParte_reuniaoId_fkey" FOREIGN KEY ("reuniaoId") REFERENCES "Reuniao"("id") ON DELETE CASCADE ON UPDATE CASCADE;
