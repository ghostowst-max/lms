-- CreateEnum
CREATE TYPE "GenreMedia" AS ENUM ('IMAGE', 'AUDIO', 'VIDEO', 'PDF');

-- CreateTable
CREATE TABLE "Media" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "auteurId" UUID NOT NULL,
    "coursId" UUID,
    "genre" "GenreMedia" NOT NULL,
    "mime" TEXT NOT NULL,
    "taille" INTEGER NOT NULL,
    "nom" TEXT NOT NULL,
    "cle" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deviceId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Media_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Media_cle_key" ON "Media"("cle");

-- CreateIndex
CREATE INDEX "Media_etablissementId_coursId_idx" ON "Media"("etablissementId", "coursId");

-- AddForeignKey
ALTER TABLE "Media" ADD CONSTRAINT "Media_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Media" ADD CONSTRAINT "Media_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Media" ADD CONSTRAINT "Media_coursId_fkey" FOREIGN KEY ("coursId") REFERENCES "Cours"("id") ON DELETE SET NULL ON UPDATE CASCADE;
