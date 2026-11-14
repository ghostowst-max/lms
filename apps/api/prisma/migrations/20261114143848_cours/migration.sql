-- CreateEnum
CREATE TYPE "StatutCours" AS ENUM ('BROUILLON', 'PUBLIE', 'ARCHIVE');

-- CreateEnum
CREATE TYPE "DroitPartage" AS ENUM ('LECTURE', 'EDITION');

-- AlterTable
ALTER TABLE "TraceApprentissage" ADD COLUMN     "leconId" UUID;

-- CreateTable
CREATE TABLE "Cours" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "auteurId" UUID NOT NULL,
    "matiereId" UUID NOT NULL,
    "niveauId" UUID NOT NULL,
    "titre" TEXT NOT NULL,
    "description" TEXT,
    "statut" "StatutCours" NOT NULL DEFAULT 'BROUILLON',
    "publieLe" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deviceId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Cours_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CoursPartage" (
    "coursId" UUID NOT NULL,
    "enseignantId" UUID NOT NULL,
    "droit" "DroitPartage" NOT NULL,

    CONSTRAINT "CoursPartage_pkey" PRIMARY KEY ("coursId","enseignantId")
);

-- CreateTable
CREATE TABLE "CoursClasse" (
    "coursId" UUID NOT NULL,
    "classeId" UUID NOT NULL,

    CONSTRAINT "CoursClasse_pkey" PRIMARY KEY ("coursId","classeId")
);

-- CreateTable
CREATE TABLE "Module" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "coursId" UUID NOT NULL,
    "titre" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deviceId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Module_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Chapitre" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "coursId" UUID NOT NULL,
    "moduleId" UUID NOT NULL,
    "titre" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deviceId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Chapitre_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lecon" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "coursId" UUID NOT NULL,
    "chapitreId" UUID NOT NULL,
    "titre" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL,
    "brouillon" JSONB NOT NULL,
    "dernierSnapshotLe" TIMESTAMP(3),
    "versionPublieeId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deviceId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Lecon_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeconVersion" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "leconId" UUID NOT NULL,
    "numero" INTEGER NOT NULL,
    "contenu" JSONB NOT NULL,
    "libelle" TEXT,
    "auteurId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeconVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeconCompetence" (
    "leconId" UUID NOT NULL,
    "competenceId" UUID NOT NULL,

    CONSTRAINT "LeconCompetence_pkey" PRIMARY KEY ("leconId","competenceId")
);

-- CreateTable
CREATE TABLE "LeconExercice" (
    "leconId" UUID NOT NULL,
    "exerciceId" UUID NOT NULL,

    CONSTRAINT "LeconExercice_pkey" PRIMARY KEY ("leconId","exerciceId")
);

-- CreateTable
CREATE TABLE "ProgressionLecture" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "eleveId" UUID NOT NULL,
    "coursId" UUID NOT NULL,
    "leconId" UUID NOT NULL,
    "position" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "termine" BOOLEAN NOT NULL DEFAULT false,
    "tempsSec" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deviceId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "ProgressionLecture_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Cours_etablissementId_auteurId_idx" ON "Cours"("etablissementId", "auteurId");

-- CreateIndex
CREATE INDEX "Module_coursId_ordre_idx" ON "Module"("coursId", "ordre");

-- CreateIndex
CREATE INDEX "Chapitre_moduleId_ordre_idx" ON "Chapitre"("moduleId", "ordre");

-- CreateIndex
CREATE UNIQUE INDEX "Lecon_versionPublieeId_key" ON "Lecon"("versionPublieeId");

-- CreateIndex
CREATE INDEX "Lecon_chapitreId_ordre_idx" ON "Lecon"("chapitreId", "ordre");

-- CreateIndex
CREATE UNIQUE INDEX "LeconVersion_leconId_numero_key" ON "LeconVersion"("leconId", "numero");

-- CreateIndex
CREATE INDEX "ProgressionLecture_eleveId_coursId_updatedAt_idx" ON "ProgressionLecture"("eleveId", "coursId", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ProgressionLecture_eleveId_leconId_key" ON "ProgressionLecture"("eleveId", "leconId");

-- AddForeignKey
ALTER TABLE "TraceApprentissage" ADD CONSTRAINT "TraceApprentissage_leconId_fkey" FOREIGN KEY ("leconId") REFERENCES "Lecon"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cours" ADD CONSTRAINT "Cours_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cours" ADD CONSTRAINT "Cours_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cours" ADD CONSTRAINT "Cours_matiereId_fkey" FOREIGN KEY ("matiereId") REFERENCES "Matiere"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cours" ADD CONSTRAINT "Cours_niveauId_fkey" FOREIGN KEY ("niveauId") REFERENCES "Niveau"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoursPartage" ADD CONSTRAINT "CoursPartage_coursId_fkey" FOREIGN KEY ("coursId") REFERENCES "Cours"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoursPartage" ADD CONSTRAINT "CoursPartage_enseignantId_fkey" FOREIGN KEY ("enseignantId") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoursClasse" ADD CONSTRAINT "CoursClasse_coursId_fkey" FOREIGN KEY ("coursId") REFERENCES "Cours"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoursClasse" ADD CONSTRAINT "CoursClasse_classeId_fkey" FOREIGN KEY ("classeId") REFERENCES "Classe"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Module" ADD CONSTRAINT "Module_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Module" ADD CONSTRAINT "Module_coursId_fkey" FOREIGN KEY ("coursId") REFERENCES "Cours"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Chapitre" ADD CONSTRAINT "Chapitre_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Chapitre" ADD CONSTRAINT "Chapitre_coursId_fkey" FOREIGN KEY ("coursId") REFERENCES "Cours"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Chapitre" ADD CONSTRAINT "Chapitre_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "Module"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lecon" ADD CONSTRAINT "Lecon_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lecon" ADD CONSTRAINT "Lecon_coursId_fkey" FOREIGN KEY ("coursId") REFERENCES "Cours"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lecon" ADD CONSTRAINT "Lecon_chapitreId_fkey" FOREIGN KEY ("chapitreId") REFERENCES "Chapitre"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lecon" ADD CONSTRAINT "Lecon_versionPublieeId_fkey" FOREIGN KEY ("versionPublieeId") REFERENCES "LeconVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeconVersion" ADD CONSTRAINT "LeconVersion_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeconVersion" ADD CONSTRAINT "LeconVersion_leconId_fkey" FOREIGN KEY ("leconId") REFERENCES "Lecon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeconVersion" ADD CONSTRAINT "LeconVersion_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeconCompetence" ADD CONSTRAINT "LeconCompetence_leconId_fkey" FOREIGN KEY ("leconId") REFERENCES "Lecon"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeconCompetence" ADD CONSTRAINT "LeconCompetence_competenceId_fkey" FOREIGN KEY ("competenceId") REFERENCES "Competence"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeconExercice" ADD CONSTRAINT "LeconExercice_leconId_fkey" FOREIGN KEY ("leconId") REFERENCES "Lecon"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeconExercice" ADD CONSTRAINT "LeconExercice_exerciceId_fkey" FOREIGN KEY ("exerciceId") REFERENCES "Exercice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgressionLecture" ADD CONSTRAINT "ProgressionLecture_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgressionLecture" ADD CONSTRAINT "ProgressionLecture_eleveId_fkey" FOREIGN KEY ("eleveId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgressionLecture" ADD CONSTRAINT "ProgressionLecture_coursId_fkey" FOREIGN KEY ("coursId") REFERENCES "Cours"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgressionLecture" ADD CONSTRAINT "ProgressionLecture_leconId_fkey" FOREIGN KEY ("leconId") REFERENCES "Lecon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
