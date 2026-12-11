-- CreateEnum
CREATE TYPE "TipoEmenda" AS ENUM ('INDIVIDUAL', 'BANCADA', 'COMISSAO', 'COLETIVA');

-- CreateEnum
CREATE TYPE "OrigemEmenda" AS ENUM ('MUNICIPAL', 'ESTADUAL', 'FEDERAL');

-- CreateEnum
CREATE TYPE "FormaRepasse" AS ENUM ('APLICACAO_DIRETA', 'TRANSFERENCIA_ESPECIAL', 'FUNDO_A_FUNDO', 'CONVENIO', 'TERMO_FOMENTO', 'TERMO_COLABORACAO', 'OUTRA');

-- CreateEnum
CREATE TYPE "NaturezaJuridica" AS ENUM ('ADMINISTRACAO_PUBLICA', 'OSC', 'CONSORCIO_PUBLICO', 'PJ_PRIVADA', 'OUTRA');

-- CreateEnum
CREATE TYPE "AtoAprovacao" AS ENUM ('LOA', 'CREDITO_ADICIONAL');

-- AlterTable
ALTER TABLE "Camara" ADD COLUMN     "alertaRelatorioGestao" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "alertaTetoEmendas" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "cnpjMunicipio" TEXT,
ADD COLUMN     "declaracaoNaoVinculo" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "emendaCamposPntp" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "execucaoPorEmpenho" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "percentualSaudeEmendas" INTEGER NOT NULL DEFAULT 50,
ADD COLUMN     "percentualTetoEmendas" DECIMAL(5,2) NOT NULL DEFAULT 1.55,
ADD COLUMN     "portalAnosHistorico" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "portalDeclaracao" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "portalDetalhe" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "portalFiltros" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Emenda" ADD COLUMN     "acaoOrcamentaria" TEXT,
ADD COLUMN     "atoAprovacao" "AtoAprovacao" NOT NULL DEFAULT 'LOA',
ADD COLUMN     "dataFimPrevista" TIMESTAMP(3),
ADD COLUMN     "dataInicioPrevista" TIMESTAMP(3),
ADD COLUMN     "declaracaoNaoVinculoEm" TIMESTAMP(3),
ADD COLUMN     "declaracaoNaoVinculoPor" TEXT,
ADD COLUMN     "formaRepasse" "FormaRepasse",
ADD COLUMN     "funcaoGoverno" TEXT,
ADD COLUMN     "leiAprovacao" TEXT,
ADD COLUMN     "municipioRecebedor" TEXT,
ADD COLUMN     "municipioRecebedorCnpj" TEXT,
ADD COLUMN     "naturezaJuridica" "NaturezaJuridica",
ADD COLUMN     "origem" "OrigemEmenda" NOT NULL DEFAULT 'MUNICIPAL',
ADD COLUMN     "processoAdministrativo" TEXT,
ADD COLUMN     "tipo" "TipoEmenda" NOT NULL DEFAULT 'INDIVIDUAL',
ADD COLUMN     "unidadeParlamentar" TEXT,
ADD COLUMN     "valorRepassado" DECIMAL(14,2);

-- CreateTable
CREATE TABLE "EmpenhoEmenda" (
    "id" TEXT NOT NULL,
    "emendaId" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "data" TIMESTAMP(3),
    "credorNome" TEXT NOT NULL,
    "credorDocumento" TEXT,
    "descricao" TEXT,
    "valorEmpenhado" DECIMAL(14,2) NOT NULL,
    "valorLiquidado" DECIMAL(14,2),
    "valorPago" DECIMAL(14,2),
    "fonte" TEXT,
    "atualizadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmpenhoEmenda_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RclEmendas" (
    "id" TEXT NOT NULL,
    "camaraId" TEXT NOT NULL,
    "exercicio" INTEGER NOT NULL,
    "rcl" DECIMAL(16,2) NOT NULL,

    CONSTRAINT "RclEmendas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EmpenhoEmenda_emendaId_numero_key" ON "EmpenhoEmenda"("emendaId", "numero");

-- CreateIndex
CREATE UNIQUE INDEX "RclEmendas_camaraId_exercicio_key" ON "RclEmendas"("camaraId", "exercicio");

-- AddForeignKey
ALTER TABLE "EmpenhoEmenda" ADD CONSTRAINT "EmpenhoEmenda_emendaId_fkey" FOREIGN KEY ("emendaId") REFERENCES "Emenda"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RclEmendas" ADD CONSTRAINT "RclEmendas_camaraId_fkey" FOREIGN KEY ("camaraId") REFERENCES "Camara"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
