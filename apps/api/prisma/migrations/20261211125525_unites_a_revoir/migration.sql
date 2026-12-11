-- CreateEnum
CREATE TYPE "StatutUniteARevoir" AS ENUM ('EN_COURS', 'REUSSIE');

-- CreateTable
CREATE TABLE "UniteARevoir" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "eleveId" UUID NOT NULL,
    "coursId" UUID NOT NULL,
    "leconId" UUID NOT NULL,
    "statut" "StatutUniteARevoir" NOT NULL DEFAULT 'EN_COURS',
    "scoreActivite" INTEGER,
    "ouvertLe" TIMESTAMP(3),
    "relueLe" TIMESTAMP(3),
    "quiz" JSONB,
    "tentativesQuiz" INTEGER NOT NULL DEFAULT 0,
    "meilleurScore" INTEGER,
    "reussieLe" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deviceId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "UniteARevoir_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UniteARevoir_eleveId_coursId_statut_idx" ON "UniteARevoir"("eleveId", "coursId", "statut");

-- CreateIndex
CREATE UNIQUE INDEX "UniteARevoir_eleveId_leconId_key" ON "UniteARevoir"("eleveId", "leconId");

-- AddForeignKey
ALTER TABLE "UniteARevoir" ADD CONSTRAINT "UniteARevoir_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UniteARevoir" ADD CONSTRAINT "UniteARevoir_eleveId_fkey" FOREIGN KEY ("eleveId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UniteARevoir" ADD CONSTRAINT "UniteARevoir_leconId_fkey" FOREIGN KEY ("leconId") REFERENCES "Lecon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
