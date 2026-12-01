-- Reponses des eleves aux activites HTML (livres interactifs, pages d'exercices).
-- CreateTable
CREATE TABLE "ReponseActivite" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "jeuId" UUID NOT NULL,
    "eleveId" UUID NOT NULL,
    "etat" JSONB NOT NULL DEFAULT '{}',
    "tentatives" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deviceId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "ReponseActivite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ReponseActivite_jeuId_eleveId_key" ON "ReponseActivite"("jeuId", "eleveId");

-- AddForeignKey
ALTER TABLE "ReponseActivite" ADD CONSTRAINT "ReponseActivite_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReponseActivite" ADD CONSTRAINT "ReponseActivite_jeuId_fkey" FOREIGN KEY ("jeuId") REFERENCES "Jeu"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReponseActivite" ADD CONSTRAINT "ReponseActivite_eleveId_fkey" FOREIGN KEY ("eleveId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
