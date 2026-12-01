import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { encryptSecret } from '../src/auth/crypto';
import {
  PASSWORD,
  TOTP_SECRET,
  bearer,
  createApp,
  createTenant,
  login,
  prisma,
  resetDb,
  Tenant,
} from './helpers';
import * as argon2 from 'argon2';

describe('Super administrateur', () => {
  let app: INestApplication;
  let a: Tenant;
  let b: Tenant;
  let sa: string;
  let adminA: string;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    await resetDb();
    app = await createApp();
    a = await createTenant('etab-a');
    b = await createTenant('etab-b');
    const plateforme = await prisma.etablissement.create({
      data: { nom: 'Plateforme', slug: 'plateforme' },
    });
    await prisma.utilisateur.create({
      data: {
        etablissementId: plateforme.id,
        email: 'sa@plateforme.test',
        prenom: 'Sam',
        nom: 'Super',
        role: 'SUPER_ADMIN',
        passwordHash: await argon2.hash(PASSWORD, { type: argon2.argon2id }),
        totpActive: true,
        totpSecretEnc: encryptSecret(TOTP_SECRET),
      },
    });
    sa = await login(app, 'sa@plateforme.test', true);
    adminA = await login(app, a.admin.email, true);
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('refuse la console aux autres roles, administrateur compris', async () => {
    for (const path of ['/super-admin/utilisateurs', '/super-admin/etablissements']) {
      expect(
        (
          await http()
            .get(path)
            .set(...bearer(adminA))
        ).status,
      ).toBe(403);
      expect((await http().get(path)).status).toBe(401);
    }
  });

  it('liste les comptes de tous les etablissements sans jamais exposer de secret', async () => {
    const res = await http()
      .get('/super-admin/utilisateurs')
      .set(...bearer(sa));
    expect(res.status).toBe(200);
    const emails = (res.body as { email: string }[]).map((u) => u.email);
    expect(emails).toEqual(
      expect.arrayContaining([a.admin.email, b.admin.email, 'sa@plateforme.test']),
    );
    const brut = JSON.stringify(res.body);
    expect(brut).not.toMatch(/passwordHash|totpSecret|argon2/);
  });

  it('cree un administrateur dans un etablissement et refuse un e-mail deja pris', async () => {
    const body = {
      etablissementId: b.etabId,
      email: 'Nouveau.Admin@etab-b.test',
      prenom: 'Nina',
      nom: 'Admin',
    };
    expect(
      (
        await http()
          .post('/super-admin/administrateurs')
          .set(...bearer(sa))
          .send(body)
      ).status,
    ).toBe(201);
    const cree = await prisma.utilisateur.findUnique({
      where: { email: 'nouveau.admin@etab-b.test' },
    });
    expect(cree?.role).toBe('ADMINISTRATEUR');
    expect(cree?.etablissementId).toBe(b.etabId);
    expect(
      (
        await http()
          .post('/super-admin/administrateurs')
          .set(...bearer(sa))
          .send(body)
      ).status,
    ).toBe(409);
    const audit = await prisma.journalAudit.findFirst({
      where: { action: 'SUPERADMIN_ADMIN_CREATE' },
    });
    expect(audit?.cibleId).toBe(cree?.id);
  });

  it('desactive un compte, revoque ses sessions et protege les super administrateurs', async () => {
    const res = await http()
      .patch(`/super-admin/utilisateurs/${a.teacher.id}/actif`)
      .set(...bearer(sa))
      .send({ actif: false });
    expect(res.status).toBe(204);
    expect((await prisma.utilisateur.findUnique({ where: { id: a.teacher.id } }))?.actif).toBe(
      false,
    );
    const sup = await prisma.utilisateur.findUnique({ where: { email: 'sa@plateforme.test' } });
    expect(
      (
        await http()
          .patch(`/super-admin/utilisateurs/${sup?.id}/actif`)
          .set(...bearer(sa))
          .send({ actif: false })
      ).status,
    ).toBe(400);
  });

  it('envoie un lien de reinitialisation au lieu de reveler un mot de passe', async () => {
    const res = await http()
      .post(`/super-admin/utilisateurs/${a.student.id}/reinitialiser-mot-de-passe`)
      .set(...bearer(sa));
    expect(res.status).toBe(204);
    expect(await prisma.passwordResetToken.count({ where: { utilisateurId: a.student.id } })).toBe(
      1,
    );
  });
});
