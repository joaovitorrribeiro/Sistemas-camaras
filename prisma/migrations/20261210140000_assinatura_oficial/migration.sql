-- AlterTable
ALTER TABLE "Camara" ADD COLUMN     "exigirAssinaturaProtocolo" BOOLEAN NOT NULL DEFAULT false;
-- AlterTable
ALTER TABLE "Proposicao" ADD COLUMN     "assinaturaOficialId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Proposicao_assinaturaOficialId_key" ON "Proposicao"("assinaturaOficialId");

-- AddForeignKey
ALTER TABLE "Proposicao" ADD CONSTRAINT "Proposicao_assinaturaOficialId_fkey" FOREIGN KEY ("assinaturaOficialId") REFERENCES "AssinaturaProposicao"("id") ON DELETE SET NULL ON UPDATE CASCADE;

