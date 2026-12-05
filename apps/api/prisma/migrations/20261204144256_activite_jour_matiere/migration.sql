-- CreateTable
CREATE TABLE "ActiviteJourMatiere" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "eleveId" UUID NOT NULL,
    "matiereId" UUID NOT NULL,
    "jour" DATE NOT NULL,
    "lectureSec" INTEGER NOT NULL DEFAULT 0,
    "videoSec" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ActiviteJourMatiere_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ActiviteJourMatiere_etablissementId_jour_idx" ON "ActiviteJourMatiere"("etablissementId", "jour");

-- CreateIndex
CREATE UNIQUE INDEX "ActiviteJourMatiere_eleveId_jour_matiereId_key" ON "ActiviteJourMatiere"("eleveId", "jour", "matiereId");

-- AddForeignKey
ALTER TABLE "ActiviteJourMatiere" ADD CONSTRAINT "ActiviteJourMatiere_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActiviteJourMatiere" ADD CONSTRAINT "ActiviteJourMatiere_eleveId_fkey" FOREIGN KEY ("eleveId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActiviteJourMatiere" ADD CONSTRAINT "ActiviteJourMatiere_matiereId_fkey" FOREIGN KEY ("matiereId") REFERENCES "Matiere"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
