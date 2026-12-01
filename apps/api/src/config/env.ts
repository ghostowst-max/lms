import { z } from 'zod';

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
