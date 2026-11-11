import { INestApplication } from '@nestjs/common';
import { authenticator } from 'otplib';
import request from 'supertest';
import { MailService } from '../src/mail/mail.service';
import {
  bearer,
  createApp,
  createTenant,
  PASSWORD,
  prisma,
  resetDb,
  Tenant,
  TOTP_SECRET,
} from './helpers';

describe('Authentification', () => {
  let app: INestApplication;
  let t: Tenant;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    await resetDb();
    app = await createApp();
    t = await createTenant('auth');
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('connecte un eleve (sans 2FA) et pose un cookie de rafraichissement HttpOnly', async () => {
    const res = await http()
      .post('/auth/login')
      .send({ email: t.student.email, password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.refreshToken).toBeUndefined();
    const cookies = (res.headers['set-cookie'] as unknown as string[]).join(';');
    expect(cookies).toMatch(/refresh_token=.*HttpOnly/);
    expect(cookies).toMatch(/SameSite=Strict/);
  });

  it('refuse un mauvais mot de passe avec un message generique', async () => {
    const bad = await http()
      .post('/auth/login')
      .send({ email: t.student.email, password: 'Faux-Passw0rd-xx' });
    const unknown = await http()
      .post('/auth/login')
      .send({ email: 'inconnu@x.test', password: 'Faux-Passw0rd-xx' });
    expect(bad.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(bad.body.message).toBe(unknown.body.message);
  });

  it('exige le code TOTP pour un enseignant, puis l accepte', async () => {
    const sans = await http()
      .post('/auth/login')
      .send({ email: t.teacher.email, password: PASSWORD });
    expect(sans.status).toBe(401);
    expect(sans.body.code).toBe('TOTP_REQUIRED');

    const faux = await http()
      .post('/auth/login')
      .send({ email: t.teacher.email, password: PASSWORD, totpCode: '000000' });
    expect(faux.status).toBe(401);

    const ok = await http()
      .post('/auth/login')
      .send({
        email: t.teacher.email,
        password: PASSWORD,
        totpCode: authenticator.generate(TOTP_SECRET),
      });
    expect(ok.status).toBe(200);
    expect(ok.body.status).toBe('OK');
  });

  it('impose la configuration 2FA a un enseignant qui n en a pas, avec une session restreinte', async () => {
    const user = await prisma.utilisateur.update({
      where: { id: t.otherTeacher.id },
      data: { totpActive: false, totpSecretEnc: null },
    });
    const res = await http().post('/auth/login').send({ email: user.email, password: PASSWORD });
    expect(res.body.status).toBe('TOTP_SETUP_REQUIRED');
    const restricted = res.body.accessToken as string;

    expect(
      (
        await http()
          .get('/classes')
          .set(...bearer(restricted))
      ).status,
    ).toBe(401);

    const setup = await http()
      .post('/auth/totp/setup')
      .set(...bearer(restricted));
    expect(setup.status).toBe(200);
    expect(setup.body.otpauthUrl).toMatch(/^otpauth:\/\/totp\//);
    const secret = new URL(setup.body.otpauthUrl as string).searchParams.get('secret') ?? '';

    const bad = await http()
      .post('/auth/totp/enable')
      .set(...bearer(restricted))
      .send({ code: '000000' });
    expect(bad.status).toBe(401);
    const enabled = await http()
      .post('/auth/totp/enable')
      .set(...bearer(restricted))
      .send({ code: authenticator.generate(secret) });
    expect(enabled.status).toBe(200);
    expect(
      (
        await http()
          .get('/classes')
          .set(...bearer(enabled.body.accessToken as string))
      ).status,
    ).toBe(200);
  });

  it('verrouille le compte apres 5 echecs, meme avec le bon mot de passe ensuite', async () => {
    for (let i = 0; i < 5; i++) {
      await http()
        .post('/auth/login')
        .send({ email: t.parent.email, password: 'Faux-Passw0rd-xx' });
    }
    const locked = await http()
      .post('/auth/login')
      .send({ email: t.parent.email, password: PASSWORD });
    expect(locked.status).toBe(401);
    const row = await prisma.utilisateur.findUniqueOrThrow({ where: { id: t.parent.id } });
    expect(row.verrouJusqua).not.toBeNull();
    const audit = await prisma.journalAudit.count({
      where: { acteurId: t.parent.id, action: 'ACCOUNT_LOCKED' },
    });
    expect(audit).toBe(1);
  });

  it('fait tourner le jeton de rafraichissement et detecte sa reutilisation', async () => {
    const agent = request.agent(app.getHttpServer());
    const first = await agent
      .post('/auth/login')
      .send({ email: t.student.email, password: PASSWORD });
    const cookies = first.headers['set-cookie'] as unknown as string[];
    const refresh = cookies.find((c) => c.startsWith('refresh_token='))?.split(';')[0] ?? '';
    const csrf = cookies.find((c) => c.startsWith('csrf='))?.split(';')[0] ?? '';
    const csrfValue = csrf.split('=')[1] ?? '';

    const noCsrf = await http().post('/auth/refresh').set('Cookie', [refresh, csrf]);
    expect(noCsrf.status).toBe(403);

    const ok = await http()
      .post('/auth/refresh')
      .set('Cookie', [refresh, csrf])
      .set('X-CSRF-Token', csrfValue);
    expect(ok.status).toBe(200);
    expect(ok.body.accessToken).toEqual(expect.any(String));

    // L ancien jeton a ete tourne : le rejouer revoque toute la famille.
    const replay = await http()
      .post('/auth/refresh')
      .set('Cookie', [refresh, csrf])
      .set('X-CSRF-Token', csrfValue);
    expect(replay.status).toBe(401);
    const newRefresh =
      (ok.headers['set-cookie'] as unknown as string[])
        .find((c) => c.startsWith('refresh_token='))
        ?.split(';')[0] ?? '';
    const afterReplay = await http()
      .post('/auth/refresh')
      .set('Cookie', [newRefresh, csrf])
      .set('X-CSRF-Token', csrfValue);
    expect(afterReplay.status).toBe(401);
  });

  it('rejette une requete avec une origine etrangere (CSRF)', async () => {
    const res = await http().post('/auth/logout').set('Origin', 'https://evil.example').send();
    expect(res.status).toBe(403);
  });

  it('reinitialise le mot de passe via un lien a usage unique, sans reveler l existence du compte', async () => {
    const mail = app.get(MailService);
    const spy = jest.spyOn(mail, 'send').mockResolvedValue();

    expect(
      (await http().post('/auth/forgot-password').send({ email: 'personne@x.test' })).status,
    ).toBe(204);
    expect(spy).not.toHaveBeenCalled();

    expect(
      (await http().post('/auth/forgot-password').send({ email: t.student.email })).status,
    ).toBe(204);
    expect(spy).toHaveBeenCalledTimes(1);
    const token = /token=([\w-]+)/.exec(String(spy.mock.calls[0]?.[2]))?.[1] ?? '';

    const weak = await http().post('/auth/reset-password').send({ token, password: 'court' });
    expect(weak.status).toBe(400);

    const NEW = 'Nouveau-Passw0rd-9';
    expect((await http().post('/auth/reset-password').send({ token, password: NEW })).status).toBe(
      204,
    );
    expect((await http().post('/auth/reset-password').send({ token, password: NEW })).status).toBe(
      401,
    );
    expect(
      (await http().post('/auth/login').send({ email: t.student.email, password: PASSWORD }))
        .status,
    ).toBe(401);
    expect(
      (await http().post('/auth/login').send({ email: t.student.email, password: NEW })).status,
    ).toBe(200);
    spy.mockRestore();
  });

  it('envoie les en-tetes de securite', async () => {
    const res = await http().get('/auth/me');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('ne journalise aucun secret dans le journal d audit', async () => {
    const entries = await prisma.journalAudit.findMany();
    const dump = JSON.stringify(entries);
    expect(dump).not.toContain(PASSWORD);
    expect(dump).not.toContain('@auth.test');
  });
});

describe('Limitation de debit', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createApp();
    process.env['THROTTLE_OFF'] = '0';
  });
  afterAll(async () => {
    process.env['THROTTLE_OFF'] = '1';
    await app.close();
  });

  it('renvoie 429 apres trop de tentatives de connexion', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) {
      const r = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'x@y.test', password: 'Faux-Passw0rd-xx' });
      statuses.push(r.status);
    }
    expect(statuses).toContain(429);
  });
});
