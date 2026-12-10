-- CreateEnum
CREATE TYPE "ModoGovbr" AS ENUM ('DESATIVADA', 'SIMULACAO', 'HOMOLOGACAO', 'PRODUCAO');

-- CreateEnum
CREATE TYPE "MetodoAssinatura" AS ENUM ('GOVBR', 'MANUAL', 'SIMULACAO');

-- AlterTable
ALTER TABLE "Arquivo" ADD COLUMN     "publico" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Camara" ADD COLUMN     "govbrClientId" TEXT,
ADD COLUMN     "govbrClientSecret" TEXT,
ADD COLUMN     "govbrModo" "ModoGovbr" NOT NULL DEFAULT 'DESATIVADA',
ADD COLUMN     "govbrRedirectUri" TEXT,
ADD COLUMN     "govbrUrlApi" TEXT,
ADD COLUMN     "govbrUrlOauth" TEXT;

-- CreateTable
CREATE TABLE "AssinaturaProposicao" (
    "id" TEXT NOT NULL,
    "camaraId" TEXT NOT NULL,
    "proposicaoId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "metodo" "MetodoAssinatura" NOT NULL,
    "arquivoId" TEXT NOT NULL,
    "signatarioNome" TEXT,
    "signatarioCpf" TEXT,
    "hashConteudo" TEXT NOT NULL,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssinaturaProposicao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SolicitacaoAssinatura" (
    "id" TEXT NOT NULL,
    "camaraId" TEXT NOT NULL,
    "proposicaoId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "nonce" TEXT NOT NULL,
    "redirectUri" TEXT NOT NULL,
    "modo" "ModoGovbr" NOT NULL,
    "usadaEm" TIMESTAMP(3),
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SolicitacaoAssinatura_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AssinaturaProposicao_proposicaoId_idx" ON "AssinaturaProposicao"("proposicaoId");

-- CreateIndex
CREATE UNIQUE INDEX "SolicitacaoAssinatura_state_key" ON "SolicitacaoAssinatura"("state");

-- AddForeignKey
ALTER TABLE "AssinaturaProposicao" ADD CONSTRAINT "AssinaturaProposicao_camaraId_fkey" FOREIGN KEY ("camaraId") REFERENCES "Camara"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssinaturaProposicao" ADD CONSTRAINT "AssinaturaProposicao_proposicaoId_fkey" FOREIGN KEY ("proposicaoId") REFERENCES "Proposicao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssinaturaProposicao" ADD CONSTRAINT "AssinaturaProposicao_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SolicitacaoAssinatura" ADD CONSTRAINT "SolicitacaoAssinatura_camaraId_fkey" FOREIGN KEY ("camaraId") REFERENCES "Camara"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SolicitacaoAssinatura" ADD CONSTRAINT "SolicitacaoAssinatura_proposicaoId_fkey" FOREIGN KEY ("proposicaoId") REFERENCES "Proposicao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SolicitacaoAssinatura" ADD CONSTRAINT "SolicitacaoAssinatura_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
