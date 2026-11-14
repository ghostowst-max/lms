-- AlterTable
ALTER TABLE "Exercice" ADD COLUMN     "entrainement" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "ExerciceVersion" ADD COLUMN     "parametres" JSONB NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "TraceApprentissage" ADD COLUMN     "devoirId" UUID;

-- CreateTable
CREATE TABLE "Devoir" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "auteurId" UUID NOT NULL,
    "classeId" UUID NOT NULL,
    "matiereId" UUID NOT NULL,
    "titre" TEXT NOT NULL,
    "consigne" TEXT,
    "ouvreLe" TIMESTAMP(3) NOT NULL,
    "fermeLe" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deviceId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Devoir_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DevoirExercice" (
    "devoirId" UUID NOT NULL,
    "exerciceId" UUID NOT NULL,
    "exerciceVersionId" UUID NOT NULL,
    "ordre" INTEGER NOT NULL,
    "points" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "DevoirExercice_pkey" PRIMARY KEY ("devoirId","exerciceId")
);

-- CreateTable
CREATE TABLE "EvaluationManuelle" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "traceId" UUID NOT NULL,
    "evaluateurId" UUID NOT NULL,
    "points" DOUBLE PRECISION NOT NULL,
    "commentaire" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EvaluationManuelle_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Devoir_etablissementId_classeId_idx" ON "Devoir"("etablissementId", "classeId");

-- CreateIndex
CREATE INDEX "EvaluationManuelle_traceId_createdAt_idx" ON "EvaluationManuelle"("traceId", "createdAt");

-- CreateIndex
CREATE INDEX "TraceApprentissage_devoirId_eleveId_idx" ON "TraceApprentissage"("devoirId", "eleveId");

-- AddForeignKey
ALTER TABLE "TraceApprentissage" ADD CONSTRAINT "TraceApprentissage_devoirId_fkey" FOREIGN KEY ("devoirId") REFERENCES "Devoir"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Devoir" ADD CONSTRAINT "Devoir_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Devoir" ADD CONSTRAINT "Devoir_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Devoir" ADD CONSTRAINT "Devoir_classeId_fkey" FOREIGN KEY ("classeId") REFERENCES "Classe"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Devoir" ADD CONSTRAINT "Devoir_matiereId_fkey" FOREIGN KEY ("matiereId") REFERENCES "Matiere"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DevoirExercice" ADD CONSTRAINT "DevoirExercice_devoirId_fkey" FOREIGN KEY ("devoirId") REFERENCES "Devoir"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DevoirExercice" ADD CONSTRAINT "DevoirExercice_exerciceId_fkey" FOREIGN KEY ("exerciceId") REFERENCES "Exercice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DevoirExercice" ADD CONSTRAINT "DevoirExercice_exerciceVersionId_fkey" FOREIGN KEY ("exerciceVersionId") REFERENCES "ExerciceVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvaluationManuelle" ADD CONSTRAINT "EvaluationManuelle_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvaluationManuelle" ADD CONSTRAINT "EvaluationManuelle_traceId_fkey" FOREIGN KEY ("traceId") REFERENCES "TraceApprentissage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvaluationManuelle" ADD CONSTRAINT "EvaluationManuelle_evaluateurId_fkey" FOREIGN KEY ("evaluateurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
