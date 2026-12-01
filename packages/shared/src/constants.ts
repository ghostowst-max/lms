export const ROLES = [
  'SUPER_ADMIN',
  'ELEVE',
  'ENSEIGNANT',
  'ADMINISTRATEUR',
  'PARENT',
  'RESPONSABLE_PEDAGOGIQUE',
] as const;
export type Role = (typeof ROLES)[number];

/** Rôles pour lesquels la double authentification est obligatoire. */
export const ROLES_2FA_OBLIGATOIRE: readonly Role[] = [
  'ENSEIGNANT',
  'ADMINISTRATEUR',
  'SUPER_ADMIN',
];

export const LOCALES = ['fr', 'en', 'ar'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'fr';
export const RTL_LOCALES: readonly Locale[] = ['ar'];

export const PASSWORD_MIN_LENGTH = 12;
export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_MINUTES = 15;
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_TOKEN_TTL_DAYS = 14;
export const CSRF_HEADER = 'x-csrf-token';
