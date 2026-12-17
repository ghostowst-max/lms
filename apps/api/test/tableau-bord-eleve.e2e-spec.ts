import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { bearer, createApp, createTenant, login, resetDb, Tenant } from './helpers';

describe("Tableau de bord de l'élève (GET /statistiques/moi)", () => {
  let app: INestApplication;
  let a: Tenant;
  const get = (token: string) =>
    request(app.getHttpServer())
      .get('/statistiques/moi?jours=7')
      .set(...bearer(token));

  beforeAll(async () => {
    await resetDb();
    app = await createApp();
    a = await createTenant('etab-tdb');
  });
  afterAll(async () => {
    await app.close();
  });

  it('donne à l’élève ses indicateurs, ses médailles et son niveau, sans les signalements', async () => {
    const res = await get(await login(app, a.student.email, false)).expect(200);
    expect(res.body.classe.nom).toBeDefined();
    expect(res.body.recompenses).toMatchObject({ niveau: 1, points: 0 });
    expect(res.body.recompenses.medailles).toHaveLength(7);
    expect(res.body.kpis.engagement.niveau).toBeDefined();
    expect(res.body.kpis.alertes).toBeUndefined();
    expect(res.body.jours).toHaveLength(7);
    expect(res.body.serie).toEqual(expect.objectContaining({ actuelle: expect.any(Number) }));
  });

  it('est réservé aux élèves', async () => {
    await get(await login(app, a.teacher.email, true)).expect(403);
  });
});
