import { execSync } from 'child_process';
import { PrismaClient } from '@prisma/client';

/** Cree la base lms_test si besoin et y applique les migrations. */
export default async function globalSetup(): Promise<void> {
  const base = process.env['DATABASE_URL'];
  if (!base) throw new Error('DATABASE_URL manquante (voir .env.example)');

  const admin = new URL(base);
  admin.pathname = '/postgres';
  const client = new PrismaClient({ datasources: { db: { url: admin.toString() } } });
  try {
    await client.$executeRawUnsafe('CREATE DATABASE lms_test');
  } catch {
    // existe deja
  } finally {
    await client.$disconnect();
  }

  const test = new URL(base);
  test.pathname = '/lms_test';
  execSync('pnpm exec prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: test.toString() },
    stdio: 'inherit',
  });
}
