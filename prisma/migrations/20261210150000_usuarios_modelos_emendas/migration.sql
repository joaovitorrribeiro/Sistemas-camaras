-- AlterEnum
ALTER TYPE "TipoProposicao" ADD VALUE 'OUTRO';

-- DropIndex
DROP INDEX "ModeloDocumento_camaraId_tipo_key";

-- DropIndex
DROP INDEX "Proposicao_camaraId_tipo_ano_numero_key";

-- AlterTable
ALTER TABLE "Camara" ADD COLUMN     "numeracaoEmendas" "ModoNumeracao" NOT NULL DEFAULT 'AUTOMATICA';

-- AlterTable
ALTER TABLE "ModeloDocumento" ADD COLUMN     "ativo" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "nome" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Proposicao" ADD COLUMN     "nomeTipo" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Usuario" ADD COLUMN     "trocarSenha" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "UltimoNumeroEmenda" (
    "camaraId" TEXT NOT NULL,
    "exercicio" INTEGER NOT NULL,
    "ultimo" INTEGER NOT NULL,

    CONSTRAINT "UltimoNumeroEmenda_pkey" PRIMARY KEY ("camaraId","exercicio")
);

-- CreateIndex
CREATE UNIQUE INDEX "ModeloDocumento_camaraId_tipo_nome_key" ON "ModeloDocumento"("camaraId", "tipo", "nome");

-- CreateIndex
CREATE UNIQUE INDEX "Proposicao_camaraId_tipo_nomeTipo_ano_numero_key" ON "Proposicao"("camaraId", "tipo", "nomeTipo", "ano", "numero");

-- AddForeignKey
ALTER TABLE "UltimoNumeroEmenda" ADD CONSTRAINT "UltimoNumeroEmenda_camaraId_fkey" FOREIGN KEY ("camaraId") REFERENCES "Camara"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

