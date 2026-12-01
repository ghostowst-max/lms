-- AlterTable : activites HTML integrees a une lecon (bloc `activite`), masquees de « Let's play ».
ALTER TABLE "Jeu" ADD COLUMN "integre" BOOLEAN NOT NULL DEFAULT false;
