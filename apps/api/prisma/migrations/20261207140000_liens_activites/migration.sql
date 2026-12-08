CREATE TABLE "LienActivite" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "jeuId" UUID NOT NULL,
    "classeId" UUID NOT NULL,
    "auteurId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "consigne" TEXT,
    "envoyeLe" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deviceId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "LienActivite_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "LienActivite_code_key" ON "LienActivite"("code");
CREATE UNIQUE INDEX "LienActivite_jeuId_classeId_key" ON "LienActivite"("jeuId", "classeId");
CREATE INDEX "LienActivite_classeId_idx" ON "LienActivite"("classeId");

ALTER TABLE "LienActivite" ADD CONSTRAINT "LienActivite_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LienActivite" ADD CONSTRAINT "LienActivite_jeuId_fkey" FOREIGN KEY ("jeuId") REFERENCES "Jeu"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LienActivite" ADD CONSTRAINT "LienActivite_classeId_fkey" FOREIGN KEY ("classeId") REFERENCES "Classe"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LienActivite" ADD CONSTRAINT "LienActivite_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
