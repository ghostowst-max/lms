-- CreateTable
CREATE TABLE "Jeu" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "coursId" UUID NOT NULL,
    "auteurId" UUID NOT NULL,
    "titre" TEXT NOT NULL,
    "description" TEXT,
    "html" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deviceId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Jeu_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Jeu_coursId_ordre_idx" ON "Jeu"("coursId", "ordre");

-- AddForeignKey
ALTER TABLE "Jeu" ADD CONSTRAINT "Jeu_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Jeu" ADD CONSTRAINT "Jeu_coursId_fkey" FOREIGN KEY ("coursId") REFERENCES "Cours"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Jeu" ADD CONSTRAINT "Jeu_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
