-- CreateEnum
CREATE TYPE "ResultadoItemPauta" AS ENUM ('APROVADA', 'REJEITADA', 'ADIADA');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "SituacaoProposicao" ADD VALUE 'APROVADA';
ALTER TYPE "SituacaoProposicao" ADD VALUE 'REJEITADA';

-- AlterEnum
ALTER TYPE "SituacaoReuniao" ADD VALUE 'ATA_FINALIZADA';

-- AlterTable
ALTER TABLE "Camara" ADD COLUMN     "pautaPelaAta" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Reuniao" ADD COLUMN     "ataFinalizadaEm" TIMESTAMP(3),
ADD COLUMN     "ataFinalizadaPor" TEXT;

-- CreateTable
CREATE TABLE "Pauta" (
    "id" TEXT NOT NULL,
    "camaraId" TEXT NOT NULL,
    "sessao" TEXT NOT NULL,
    "data" TIMESTAMP(3) NOT NULL,
    "texto" TEXT NOT NULL,
    "reuniaoId" TEXT,
    "criadaPorId" TEXT NOT NULL,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "conferidaEm" TIMESTAMP(3),
    "conferidaPor" TEXT,

    CONSTRAINT "Pauta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ItemPauta" (
    "id" TEXT NOT NULL,
    "pautaId" TEXT NOT NULL,
    "proposicaoId" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "resultado" "ResultadoItemPauta",

    CONSTRAINT "ItemPauta_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Pauta_camaraId_data_idx" ON "Pauta"("camaraId", "data");

-- CreateIndex
CREATE UNIQUE INDEX "ItemPauta_pautaId_proposicaoId_key" ON "ItemPauta"("pautaId", "proposicaoId");

-- AddForeignKey
ALTER TABLE "Pauta" ADD CONSTRAINT "Pauta_camaraId_fkey" FOREIGN KEY ("camaraId") REFERENCES "Camara"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pauta" ADD CONSTRAINT "Pauta_reuniaoId_fkey" FOREIGN KEY ("reuniaoId") REFERENCES "Reuniao"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pauta" ADD CONSTRAINT "Pauta_criadaPorId_fkey" FOREIGN KEY ("criadaPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItemPauta" ADD CONSTRAINT "ItemPauta_pautaId_fkey" FOREIGN KEY ("pautaId") REFERENCES "Pauta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItemPauta" ADD CONSTRAINT "ItemPauta_proposicaoId_fkey" FOREIGN KEY ("proposicaoId") REFERENCES "Proposicao"("id") ON DELETE CASCADE ON UPDATE CASCADE;
