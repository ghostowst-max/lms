import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient, Role } from '@prisma/client';
import * as argon2 from 'argon2';
import { authenticator } from 'otplib';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { encryptSecret } from '../src/auth/crypto';
import { setupApp } from '../src/setup-app';

export const PASSWORD = 'Test-Passw0rd-12';
export const TOTP_SECRET = 'JBSWY3DPEHPK3PXP';

export const prisma = new PrismaClient();

export async function createApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  setupApp(app);
  await app.init();
  return app;
}

export async function resetDb(): Promise<void> {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  const list = tables.map((t) => `"${t.tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE ${list} RESTART IDENTITY CASCADE`);
}

let hashCache: string | undefined;
async function passwordHash(): Promise<string> {
  hashCache ??= await argon2.hash(PASSWORD, {
    type: argon2.argon2id,
    memoryCost: 4096,
    timeCost: 2,
  });
  return hashCache;
}

export interface Tenant {
  etabId: string;
  niveauId: string;
  classeId: string;
  matiereId: string;
  admin: { id: string; email: string };
  teacher: { id: string; email: string };
  otherTeacher: { id: string; email: string };
  student: { id: string; email: string };
  parent: { id: string; email: string };
}

/** Cree un etablissement complet : staff avec 2FA, un eleve, un parent, une classe, une matiere. */
export async function createTenant(slug: string): Promise<Tenant> {
  const etab = await prisma.etablissement.create({ data: { nom: `Etab ${slug}`, slug } });
  const hash = await passwordHash();
  const secret = encryptSecret(TOTP_SECRET);
  const user = (key: string, role: Role, totp: boolean) =>
    prisma.utilisateur.create({
      data: {
        etablissementId: etab.id,
        email: `${key}@${slug}.test`,
        prenom: key,
        nom: slug,
        role,
        passwordHash: hash,
        totpActive: totp,
        totpSecretEnc: totp ? secret : null,
        mineur: role === 'ELEVE',
      },
      select: { id: true, email: true },
    });
  const admin = await user('admin', 'ADMINISTRATEUR', true);
  const teacher = await user('prof', 'ENSEIGNANT', true);
  const otherTeacher = await user('prof2', 'ENSEIGNANT', true);
  const student = await user('eleve', 'ELEVE', false);
  const parent = await user('parent', 'PARENT', false);
  const niveau = await prisma.niveau.create({
    data: { etablissementId: etab.id, nom: '6eme', ordre: 0 },
  });
  const classe = await prisma.classe.create({
    data: { etablissementId: etab.id, niveauId: niveau.id, nom: '6A', anneeScolaire: '2025-2026' },
  });
  const matiere = await prisma.matiere.create({
    data: { etablissementId: etab.id, nom: 'Maths', code: 'MATH' },
  });
  await prisma.affectation.create({
    data: {
      etablissementId: etab.id,
      enseignantId: teacher.id,
      classeId: classe.id,
      matiereId: matiere.id,
    },
  });
  await prisma.inscription.create({
    data: { etablissementId: etab.id, eleveId: student.id, classeId: classe.id },
  });
  await prisma.lienParentEleve.create({ data: { parentId: parent.id, eleveId: student.id } });
  return {
    etabId: etab.id,
    niveauId: niveau.id,
    classeId: classe.id,
    matiereId: matiere.id,
    admin,
    teacher,
    otherTeacher,
    student,
    parent,
  };
}

/** Connexion complete (avec code TOTP si necessaire) ; renvoie le jeton d acces. */
export async function login(
  app: INestApplication,
  email: string,
  withTotp: boolean,
): Promise<string> {
  const res = await request(app.getHttpServer())
    .post('/auth/login')
    .send({
      email,
      password: PASSWORD,
      ...(withTotp ? { totpCode: authenticator.generate(TOTP_SECRET) } : {}),
    });
  if (res.status !== 200 || res.body.status !== 'OK')
    throw new Error(`login ${email} -> ${res.status}`);
  return res.body.accessToken as string;
}

export const bearer = (token: string): [string, string] => ['Authorization', `Bearer ${token}`];
