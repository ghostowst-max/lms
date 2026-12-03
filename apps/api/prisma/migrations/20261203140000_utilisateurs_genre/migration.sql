-- AlterTable
ALTER TABLE "Utilisateur" ADD COLUMN     "genre" TEXT;

-- Valeurs autorisees (NULL = non renseigne).
ALTER TABLE "Utilisateur" ADD CONSTRAINT "Utilisateur_genre_check" CHECK ("genre" IS NULL OR "genre" IN ('F', 'M'));
