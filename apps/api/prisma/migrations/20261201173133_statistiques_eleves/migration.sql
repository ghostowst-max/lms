-- CreateTable
CREATE TABLE "VisionnageVideo" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "eleveId" UUID NOT NULL,
    "coursId" UUID NOT NULL,
    "leconId" UUID NOT NULL,
    "index" INTEGER NOT NULL,
    "secondesVues" INTEGER NOT NULL DEFAULT 0,
    "positionMax" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "dureeSec" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "termine" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deviceId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "VisionnageVideo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActiviteJour" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "eleveId" UUID NOT NULL,
    "jour" DATE NOT NULL,
    "lectureSec" INTEGER NOT NULL DEFAULT 0,
    "videoSec" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ActiviteJour_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VisionnageVideo_etablissementId_leconId_idx" ON "VisionnageVideo"("etablissementId", "leconId");

-- CreateIndex
CREATE UNIQUE INDEX "VisionnageVideo_eleveId_leconId_index_key" ON "VisionnageVideo"("eleveId", "leconId", "index");

-- CreateIndex
CREATE INDEX "ActiviteJour_etablissementId_jour_idx" ON "ActiviteJour"("etablissementId", "jour");

-- CreateIndex
CREATE UNIQUE INDEX "ActiviteJour_eleveId_jour_key" ON "ActiviteJour"("eleveId", "jour");

-- AddForeignKey
ALTER TABLE "VisionnageVideo" ADD CONSTRAINT "VisionnageVideo_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisionnageVideo" ADD CONSTRAINT "VisionnageVideo_eleveId_fkey" FOREIGN KEY ("eleveId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisionnageVideo" ADD CONSTRAINT "VisionnageVideo_leconId_fkey" FOREIGN KEY ("leconId") REFERENCES "Lecon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActiviteJour" ADD CONSTRAINT "ActiviteJour_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActiviteJour" ADD CONSTRAINT "ActiviteJour_eleveId_fkey" FOREIGN KEY ("eleveId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
