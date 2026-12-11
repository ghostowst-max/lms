-- CreateEnum
CREATE TYPE "StatutRessourceGeneree" AS ENUM ('PERSONNELLE', 'EN_ATTENTE', 'VALIDEE', 'REFUSEE');

-- AlterTable
ALTER TABLE "Exercice" ADD COLUMN     "genere" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "RessourceGeneree" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "competenceId" UUID NOT NULL,
    "eleveId" UUID,
    "parcoursId" UUID,
    "auteurId" UUID NOT NULL,
    "statut" "StatutRessourceGeneree" NOT NULL,
    "explication" JSONB NOT NULL,
    "exerciceIds" TEXT[],
    "evaluationIds" TEXT[],
    "incertitudes" JSONB NOT NULL,
    "controles" JSONB NOT NULL,
    "modele" TEXT,
    "valideParId" UUID,
    "valideLe" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deviceId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "RessourceGeneree_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RessourceGeneree_etablissementId_competenceId_statut_idx" ON "RessourceGeneree"("etablissementId", "competenceId", "statut");

-- CreateIndex
CREATE INDEX "RessourceGeneree_eleveId_idx" ON "RessourceGeneree"("eleveId");

-- CreateIndex
CREATE INDEX "Exercice_etablissementId_genere_idx" ON "Exercice"("etablissementId", "genere");

-- AddForeignKey
ALTER TABLE "RessourceGeneree" ADD CONSTRAINT "RessourceGeneree_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RessourceGeneree" ADD CONSTRAINT "RessourceGeneree_competenceId_fkey" FOREIGN KEY ("competenceId") REFERENCES "Competence"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
