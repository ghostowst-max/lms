-- CreateTable
CREATE TABLE "AppelIA" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "utilisateurId" UUID,
    "fonction" TEXT NOT NULL,
    "modele" TEXT,
    "statut" TEXT NOT NULL,
    "codeErreur" TEXT,
    "tokensEntree" INTEGER NOT NULL DEFAULT 0,
    "tokensSortie" INTEGER NOT NULL DEFAULT 0,
    "tokensCacheLus" INTEGER NOT NULL DEFAULT 0,
    "tokensCacheEcrits" INTEGER NOT NULL DEFAULT 0,
    "coutMicroUsd" INTEGER NOT NULL DEFAULT 0,
    "dureeMs" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AppelIA_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AppelIA_etablissementId_createdAt_idx" ON "AppelIA"("etablissementId", "createdAt");

-- AddForeignKey
ALTER TABLE "AppelIA" ADD CONSTRAINT "AppelIA_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AppelIA" ADD CONSTRAINT "AppelIA_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;
