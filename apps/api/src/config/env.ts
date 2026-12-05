import { z } from 'zod';

/** Variable facultative : « NOM= » (valeur vide, comme dans .env.example) vaut « absente ». */
const vide = <T extends z.ZodTypeAny>(s: T) =>
  z.preprocess((v) => (v === '' ? undefined : v), s.optional());

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().url(),
  API_PORT: z.coerce.number().int().default(4000),
  WEB_ORIGIN: z.string().url(),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  TOTP_ENCRYPTION_KEY: z.string().regex(/^[0-9a-f]{64}$/i, '64 caractères hexadécimaux'),
  SMTP_HOST: z.string().default('localhost'),
  SMTP_PORT: z.coerce.number().int().default(1025),
  // Double authentification (obligatoire pour enseignants et administrateurs, cahier des charges 3.1).
  // « false » ne se justifie qu'en developpement local : refuse en production.
  REQUIRE_2FA: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  // Service IA (apps/ai) : appele seulement par l'API, avec un secret partage (>= 32 caracteres).
  // Sans secret, les fonctions IA repondent « indisponible ».
  AI_URL: z.string().url().default('http://localhost:8000'),
  IA_SECRET_INTERNE: z.string().min(32).optional(),
  // Budget mensuel par etablissement, en dollars (0 = aucun appel autorise).
  IA_BUDGET_MENSUEL_USD: z.coerce.number().min(0).default(20),
  // Fuseau horaire des établissements (heures de travail des élèves dans les statistiques).
  FUSEAU_HORAIRE: z.string().min(3).default('Africa/Casablanca'),
  // Stockage des fichiers (MinIO en développement, tout service compatible S3 en production).
  // Clés : S3_ACCESS_KEY/S3_SECRET_KEY, sinon les identifiants racine de MinIO (développement).
  S3_ENDPOINT: z.string().url().default('http://localhost:9000'),
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: z.string().min(3).default('lms-fichiers'),
  S3_ACCESS_KEY: vide(z.string().min(3)),
  S3_SECRET_KEY: vide(z.string().min(8)),
  MINIO_ROOT_USER: vide(z.string()),
  MINIO_ROOT_PASSWORD: vide(z.string()),
  // Adresse publique de l'API (pour les adresses signées des fichiers insérées dans les pages).
  API_PUBLIC_URL: vide(z.string().url()),
  NEXT_PUBLIC_API_URL: vide(z.string().url()),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | undefined;

/** Lit et valide les variables d'environnement une seule fois. Échoue vite si invalides. */
export function env(): Env {
  if (!cached) {
    const parsed = envSchema.safeParse(process.env);
    if (!parsed.success) {
      const fields = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
      throw new Error(`Configuration invalide : ${fields}`);
    }
    if (parsed.data.NODE_ENV === 'production' && !parsed.data.REQUIRE_2FA)
      throw new Error('REQUIRE_2FA=false est interdit en production');
    cached = parsed.data;
  }
  return cached;
}
