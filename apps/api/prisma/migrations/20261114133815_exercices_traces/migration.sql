-- CreateEnum
CREATE TYPE "TypeExercice" AS ENUM ('QCM_UNIQUE', 'QCM_MULTIPLE', 'VRAI_FAUX', 'TEXTE_A_TROUS', 'ASSOCIATION', 'GLISSER_DEPOSER', 'CLASSEMENT', 'REPONSE_COURTE', 'OUVERTE', 'MATHS');

-- CreateEnum
CREATE TYPE "Difficulte" AS ENUM ('FACILE', 'MOYEN', 'DIFFICILE');

-- CreateEnum
CREATE TYPE "StatutExercice" AS ENUM ('BROUILLON', 'PUBLIE', 'ARCHIVE');

-- CreateEnum
CREATE TYPE "ResultatTrace" AS ENUM ('CORRECT', 'PARTIEL', 'INCORRECT', 'EN_ATTENTE');

-- CreateTable
CREATE TABLE "Exercice" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "auteurId" UUID NOT NULL,
    "matiereId" UUID NOT NULL,
    "niveauId" UUID NOT NULL,
    "titre" TEXT NOT NULL,
    "type" "TypeExercice" NOT NULL,
    "difficulte" "Difficulte" NOT NULL DEFAULT 'MOYEN',
    "tags" TEXT[],
    "statut" "StatutExercice" NOT NULL DEFAULT 'BROUILLON',
    "versionCourante" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deviceId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Exercice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExerciceCompetence" (
    "exerciceId" UUID NOT NULL,
    "competenceId" UUID NOT NULL,

    CONSTRAINT "ExerciceCompetence_pkey" PRIMARY KEY ("exerciceId","competenceId")
);

-- CreateTable
CREATE TABLE "ExerciceVersion" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "exerciceId" UUID NOT NULL,
    "numero" INTEGER NOT NULL,
    "enonce" TEXT NOT NULL,
    "contenu" JSONB NOT NULL,
    "indices" JSONB NOT NULL DEFAULT '[]',
    "explication" TEXT,
    "tentativesMax" INTEGER,
    "dureeMaxSec" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deviceId" TEXT,

    CONSTRAINT "ExerciceVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TraceApprentissage" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "eleveId" UUID NOT NULL,
    "exerciceId" UUID NOT NULL,
    "exerciceVersionId" UUID NOT NULL,
    "reponse" JSONB NOT NULL,
    "resultat" "ResultatTrace" NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "dureeMs" INTEGER NOT NULL,
    "tentative" INTEGER NOT NULL,
    "indicesUtilises" INTEGER NOT NULL DEFAULT 0,
    "repondueLe" TIMESTAMP(3) NOT NULL,
    "deviceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TraceApprentissage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Exercice_etablissementId_matiereId_niveauId_idx" ON "Exercice"("etablissementId", "matiereId", "niveauId");

-- CreateIndex
CREATE INDEX "Exercice_tags_idx" ON "Exercice" USING GIN ("tags");

-- CreateIndex
CREATE UNIQUE INDEX "ExerciceVersion_exerciceId_numero_key" ON "ExerciceVersion"("exerciceId", "numero");

-- CreateIndex
CREATE INDEX "TraceApprentissage_etablissementId_eleveId_exerciceId_idx" ON "TraceApprentissage"("etablissementId", "eleveId", "exerciceId");

-- CreateIndex
CREATE INDEX "TraceApprentissage_exerciceId_createdAt_idx" ON "TraceApprentissage"("exerciceId", "createdAt");

-- AddForeignKey
ALTER TABLE "Exercice" ADD CONSTRAINT "Exercice_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Exercice" ADD CONSTRAINT "Exercice_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Exercice" ADD CONSTRAINT "Exercice_matiereId_fkey" FOREIGN KEY ("matiereId") REFERENCES "Matiere"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Exercice" ADD CONSTRAINT "Exercice_niveauId_fkey" FOREIGN KEY ("niveauId") REFERENCES "Niveau"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciceCompetence" ADD CONSTRAINT "ExerciceCompetence_exerciceId_fkey" FOREIGN KEY ("exerciceId") REFERENCES "Exercice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciceCompetence" ADD CONSTRAINT "ExerciceCompetence_competenceId_fkey" FOREIGN KEY ("competenceId") REFERENCES "Competence"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciceVersion" ADD CONSTRAINT "ExerciceVersion_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciceVersion" ADD CONSTRAINT "ExerciceVersion_exerciceId_fkey" FOREIGN KEY ("exerciceId") REFERENCES "Exercice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TraceApprentissage" ADD CONSTRAINT "TraceApprentissage_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TraceApprentissage" ADD CONSTRAINT "TraceApprentissage_eleveId_fkey" FOREIGN KEY ("eleveId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TraceApprentissage" ADD CONSTRAINT "TraceApprentissage_exerciceId_fkey" FOREIGN KEY ("exerciceId") REFERENCES "Exercice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TraceApprentissage" ADD CONSTRAINT "TraceApprentissage_exerciceVersionId_fkey" FOREIGN KEY ("exerciceVersionId") REFERENCES "ExerciceVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
