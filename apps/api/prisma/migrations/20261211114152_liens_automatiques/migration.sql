-- AlterTable
ALTER TABLE "Competence" ADD COLUMN     "prerequisAnalysesLe" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "CompetencePrerequis" ADD COLUMN     "auto" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Exercice" ADD COLUMN     "classeLe" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ExerciceCompetence" ADD COLUMN     "auto" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Lecon" ADD COLUMN     "classeLe" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "LeconCompetence" ADD COLUMN     "auto" BOOLEAN NOT NULL DEFAULT false;
