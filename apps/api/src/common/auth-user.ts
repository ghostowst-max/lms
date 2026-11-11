import { Role } from '@lms/shared';

export interface AuthUser {
  id: string;
  etablissementId: string;
  role: Role;
  /** 'full' = session complete ; 'totp-setup' = connecte mais 2FA a configurer. */
  scope: 'full' | 'totp-setup';
}
