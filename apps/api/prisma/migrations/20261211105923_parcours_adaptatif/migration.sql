-- CreateEnum
CREATE TYPE "StatutRemediation" AS ENUM ('EN_COURS', 'REUSSIE', 'ECHOUEE');

-- CreateEnum
CREATE TYPE "TypeEtapeRemediation" AS ENUM ('COURS', 'EXERCICE', 'EVALUATION');

-- CreateEnum
CREATE TYPE "StatutRevision" AS ENUM ('A_FAIRE', 'REUSSIE', 'ECHOUEE');

-- CreateEnum
CREATE TYPE "TypeDeblocage" AS ENUM ('DEBLOCAGE_AUTO', 'VERROUILLAGE_AUTO', 'DEBLOCAGE_MANUEL', 'REVOCATION_MANUELLE');

-- CreateTable
CREATE TABLE "ParcoursReglages" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "seuilMaitrise" DOUBLE PRECISION NOT NULL DEFAULT 0.7,
    "delaisRevisionJours" INTEGER[] DEFAULT ARRAY[2, 7, 15, 30]::INTEGER[],
    "reponsesMin" INTEGER NOT NULL DEFAULT 3,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deviceId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "ParcoursReglages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompetencePrerequis" (
    "etablissementId" UUID NOT NULL,
    "competenceId" UUID NOT NULL,
    "prerequisId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CompetencePrerequis_pkey" PRIMARY KEY ("competenceId","prerequisId")
);

-- CreateTable
CREATE TABLE "CoursPrerequis" (
    "etablissementId" UUID NOT NULL,
    "coursId" UUID NOT NULL,
    "prerequisId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CoursPrerequis_pkey" PRIMARY KEY ("coursId","prerequisId")
);

-- CreateTable
CREATE TABLE "CoursCompetence" (
    "etablissementId" UUID NOT NULL,
    "coursId" UUID NOT NULL,
    "competenceId" UUID NOT NULL,
    "indispensable" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "CoursCompetence_pkey" PRIMARY KEY ("coursId","competenceId")
);

-- CreateTable
CREATE TABLE "ParcoursRemediation" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "eleveId" UUID NOT NULL,
    "competenceId" UUID NOT NULL,
    "tentative" INTEGER NOT NULL DEFAULT 1,
    "statut" "StatutRemediation" NOT NULL DEFAULT 'EN_COURS',
    "motif" TEXT NOT NULL,
    "tauxDebut" DOUBLE PRECISION NOT NULL,
    "tauxFin" DOUBLE PRECISION,
    "termineLe" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deviceId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "ParcoursRemediation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RemediationEtape" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "parcoursId" UUID NOT NULL,
    "ordre" INTEGER NOT NULL,
    "type" "TypeEtapeRemediation" NOT NULL,
    "leconId" UUID,
    "exerciceId" UUID,
    "competenceId" UUID NOT NULL,
    "difficulte" "Difficulte",
    "pertinence" DOUBLE PRECISION NOT NULL,
    "raison" TEXT NOT NULL,
    "faitLe" TIMESTAMP(3),
    "score" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RemediationEtape_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RevisionEspacee" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "eleveId" UUID NOT NULL,
    "competenceId" UUID NOT NULL,
    "exerciceId" UUID NOT NULL,
    "rang" INTEGER NOT NULL,
    "delaiJours" INTEGER NOT NULL,
    "dueLe" TIMESTAMP(3) NOT NULL,
    "statut" "StatutRevision" NOT NULL DEFAULT 'A_FAIRE',
    "faitLe" TIMESTAMP(3),
    "score" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deviceId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "RevisionEspacee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeblocageCours" (
    "id" UUID NOT NULL,
    "etablissementId" UUID NOT NULL,
    "eleveId" UUID NOT NULL,
    "coursId" UUID NOT NULL,
    "type" "TypeDeblocage" NOT NULL,
    "justification" TEXT,
    "auteurId" UUID,
    "raisons" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeblocageCours_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ParcoursReglages_etablissementId_key" ON "ParcoursReglages"("etablissementId");

-- CreateIndex
CREATE INDEX "CompetencePrerequis_prerequisId_idx" ON "CompetencePrerequis"("prerequisId");

-- CreateIndex
CREATE INDEX "CompetencePrerequis_etablissementId_idx" ON "CompetencePrerequis"("etablissementId");

-- CreateIndex
CREATE INDEX "CoursPrerequis_prerequisId_idx" ON "CoursPrerequis"("prerequisId");

-- CreateIndex
CREATE INDEX "CoursPrerequis_etablissementId_idx" ON "CoursPrerequis"("etablissementId");

-- CreateIndex
CREATE INDEX "CoursCompetence_competenceId_idx" ON "CoursCompetence"("competenceId");

-- CreateIndex
CREATE INDEX "CoursCompetence_etablissementId_idx" ON "CoursCompetence"("etablissementId");

-- CreateIndex
CREATE INDEX "ParcoursRemediation_etablissementId_eleveId_statut_idx" ON "ParcoursRemediation"("etablissementId", "eleveId", "statut");

-- CreateIndex
CREATE INDEX "ParcoursRemediation_competenceId_idx" ON "ParcoursRemediation"("competenceId");

-- CreateIndex
CREATE INDEX "RemediationEtape_parcoursId_ordre_idx" ON "RemediationEtape"("parcoursId", "ordre");

-- CreateIndex
CREATE INDEX "RemediationEtape_exerciceId_idx" ON "RemediationEtape"("exerciceId");

-- CreateIndex
CREATE INDEX "RemediationEtape_leconId_idx" ON "RemediationEtape"("leconId");

-- CreateIndex
CREATE INDEX "RevisionEspacee_etablissementId_eleveId_statut_dueLe_idx" ON "RevisionEspacee"("etablissementId", "eleveId", "statut", "dueLe");

-- CreateIndex
CREATE INDEX "RevisionEspacee_exerciceId_idx" ON "RevisionEspacee"("exerciceId");

-- CreateIndex
CREATE INDEX "DeblocageCours_etablissementId_eleveId_coursId_createdAt_idx" ON "DeblocageCours"("etablissementId", "eleveId", "coursId", "createdAt");

-- AddForeignKey
ALTER TABLE "CompetencePrerequis" ADD CONSTRAINT "CompetencePrerequis_competenceId_fkey" FOREIGN KEY ("competenceId") REFERENCES "Competence"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompetencePrerequis" ADD CONSTRAINT "CompetencePrerequis_prerequisId_fkey" FOREIGN KEY ("prerequisId") REFERENCES "Competence"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoursPrerequis" ADD CONSTRAINT "CoursPrerequis_coursId_fkey" FOREIGN KEY ("coursId") REFERENCES "Cours"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoursPrerequis" ADD CONSTRAINT "CoursPrerequis_prerequisId_fkey" FOREIGN KEY ("prerequisId") REFERENCES "Cours"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoursCompetence" ADD CONSTRAINT "CoursCompetence_coursId_fkey" FOREIGN KEY ("coursId") REFERENCES "Cours"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoursCompetence" ADD CONSTRAINT "CoursCompetence_competenceId_fkey" FOREIGN KEY ("competenceId") REFERENCES "Competence"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParcoursRemediation" ADD CONSTRAINT "ParcoursRemediation_eleveId_fkey" FOREIGN KEY ("eleveId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParcoursRemediation" ADD CONSTRAINT "ParcoursRemediation_competenceId_fkey" FOREIGN KEY ("competenceId") REFERENCES "Competence"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RemediationEtape" ADD CONSTRAINT "RemediationEtape_parcoursId_fkey" FOREIGN KEY ("parcoursId") REFERENCES "ParcoursRemediation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RemediationEtape" ADD CONSTRAINT "RemediationEtape_leconId_fkey" FOREIGN KEY ("leconId") REFERENCES "Lecon"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RemediationEtape" ADD CONSTRAINT "RemediationEtape_exerciceId_fkey" FOREIGN KEY ("exerciceId") REFERENCES "Exercice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RemediationEtape" ADD CONSTRAINT "RemediationEtape_competenceId_fkey" FOREIGN KEY ("competenceId") REFERENCES "Competence"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RevisionEspacee" ADD CONSTRAINT "RevisionEspacee_eleveId_fkey" FOREIGN KEY ("eleveId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RevisionEspacee" ADD CONSTRAINT "RevisionEspacee_competenceId_fkey" FOREIGN KEY ("competenceId") REFERENCES "Competence"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RevisionEspacee" ADD CONSTRAINT "RevisionEspacee_exerciceId_fkey" FOREIGN KEY ("exerciceId") REFERENCES "Exercice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeblocageCours" ADD CONSTRAINT "DeblocageCours_eleveId_fkey" FOREIGN KEY ("eleveId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeblocageCours" ADD CONSTRAINT "DeblocageCours_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeblocageCours" ADD CONSTRAINT "DeblocageCours_coursId_fkey" FOREIGN KEY ("coursId") REFERENCES "Cours"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Historique des deblocages : ajout seul (aucune modification ni suppression ligne a ligne).
CREATE FUNCTION deblocage_cours_immuable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'DeblocageCours est en ajout seul (% interdit)', TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "DeblocageCours_immuable"
  BEFORE UPDATE OR DELETE ON "DeblocageCours"
  FOR EACH ROW EXECUTE FUNCTION deblocage_cours_immuable();

-- Garde-fous : seuil entre 0 et 1.
ALTER TABLE "ParcoursReglages"
  ADD CONSTRAINT "ParcoursReglages_seuil_check" CHECK ("seuilMaitrise" > 0 AND "seuilMaitrise" <= 1);
