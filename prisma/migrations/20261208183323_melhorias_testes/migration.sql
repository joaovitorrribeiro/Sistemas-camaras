-- CreateEnum
CREATE TYPE "ModoNumeracao" AS ENUM ('AUTOMATICA', 'MANUAL');

-- AlterTable
ALTER TABLE "Camara" ADD COLUMN     "mostrarExecucaoPublica" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "numeracaoProtocolo" "ModoNumeracao" NOT NULL DEFAULT 'AUTOMATICA';

-- CreateTable
CREATE TABLE "UltimoNumeroProtocolo" (
    "camaraId" TEXT NOT NULL,
    "tipo" "TipoProposicao" NOT NULL,
    "ano" INTEGER NOT NULL,
    "ultimo" INTEGER NOT NULL,

    CONSTRAINT "UltimoNumeroProtocolo_pkey" PRIMARY KEY ("camaraId","tipo","ano")
);

-- CreateTable
CREATE TABLE "Arquivo" (
    "id" TEXT NOT NULL,
    "camaraId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "tipoMime" TEXT NOT NULL,
    "tamanho" INTEGER NOT NULL,
    "conteudo" BYTEA NOT NULL,
    "enviadoPor" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Arquivo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Arquivo_camaraId_idx" ON "Arquivo"("camaraId");

-- AddForeignKey
ALTER TABLE "UltimoNumeroProtocolo" ADD CONSTRAINT "UltimoNumeroProtocolo_camaraId_fkey" FOREIGN KEY ("camaraId") REFERENCES "Camara"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Arquivo" ADD CONSTRAINT "Arquivo_camaraId_fkey" FOREIGN KEY ("camaraId") REFERENCES "Camara"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
