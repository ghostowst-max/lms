import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { bearer, createApp, createTenant, login, prisma, resetDb, Tenant } from './helpers';

describe("Liens d'activite : composer, donner a une classe, ouvrir", () => {
  let app: INestApplication;
  let a: Tenant;
  let b: Tenant;
  let classeId: string;
  let tok: Record<'teacher' | 'teacher2' | 'student' | 'studentOther' | 'studentB', string>;
  let lien: { id: string; code: string; jeuId: string };
  const http = () => request(app.getHttpServer());
  const get = (path: string, token: string) =>
    http()
      .get(path)
      .set(...bearer(token));
  const post = (path: string, token: string, body: object) =>
    http()
      .post(path)
      .set(...bearer(token))
      .send(body);
  const donnees = {
    scene: 'train',
    titre: 'Le train des nombres',
    accueil: 'Range les wagons',
    manches: [{ consigne: 'Du plus petit au plus grand', wagons: ['1', '2', '3'] }],
  };
  const corps = () => ({ classeId, matiereId: a.matiereId, donnees });

  beforeAll(async () => {
    await resetDb();
    app = await createApp();
    a = await createTenant('etab-a');
    b = await createTenant('etab-b');
    const { passwordHash } = await prisma.utilisateur.findUniqueOrThrow({
      where: { id: a.student.id },
    });
    const inscription = await prisma.inscription.findFirstOrThrow({
      where: { eleveId: a.student.id },
    });
    classeId = inscription.classeId;
    const autreClasse = await prisma.classe.create({
      data: {
        etablissementId: a.etabId,
        niveauId: a.niveauId,
        nom: '6Z',
        anneeScolaire: '2025-2026',
      },
    });
    const autre = await prisma.utilisateur.create({
      data: {
        etablissementId: a.etabId,
        email: 'autre@etab-a.test',
        prenom: 'Autre',
        nom: 'Eleve',
        role: 'ELEVE',
        passwordHash,
      },
    });
    await prisma.inscription.create({
      data: { etablissementId: a.etabId, eleveId: autre.id, classeId: autreClasse.id },
    });
    tok = {
      teacher: await login(app, a.teacher.email, true),
      teacher2: await login(app, a.otherTeacher.email, true),
      student: await login(app, a.student.email, false),
      studentOther: await login(app, 'autre@etab-a.test', false),
      studentB: await login(app, b.student.email, false),
    };
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it("l'enseignant compose une activite pour sa classe ; contenu invalide refuse", async () => {
    const faux = { ...donnees, manches: [{ consigne: 'x', wagons: ['1', '1', '2'] }] };
    expect(
      (await post('/liens-activites/composer', tok.teacher, { ...corps(), donnees: faux })).status,
    ).toBe(400);
    expect((await post('/liens-activites/composer', tok.student, corps())).status).toBe(403);
    const r = await post('/liens-activites/composer', tok.teacher, corps());
    expect(r.status).toBe(201);
    expect(r.body.code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    lien = r.body as typeof lien;
  });

  it("seul l'eleve de la classe ouvre le lien et enregistre ses reponses", async () => {
    expect((await get(`/liens-activites/${lien.code}`, tok.student)).status).toBe(200);
    const jeu = await get(`/jeux/${lien.jeuId}`, tok.student);
    expect(jeu.status).toBe(200);
    expect(jeu.body.html).toContain('Le train des nombres');
    const put = await http()
      .put(`/jeux/${lien.jeuId}/reponses/moi`)
      .set(...bearer(tok.student))
      .send({ tentatives: [{ q: 'place 1', r: '1', ok: true }] });
    expect(put.status).toBe(204);
    for (const t of [tok.studentOther, tok.studentB]) {
      expect((await get(`/liens-activites/${lien.code}`, t)).status).toBe(404);
      expect((await get(`/jeux/${lien.jeuId}`, t)).status).toBe(404);
    }
  });

  it("un collegue ne gere pas le lien d'un autre", async () => {
    expect((await post(`/liens-activites/${lien.id}/envoyer`, tok.teacher2, {})).status).toBe(404);
    expect((await get('/liens-activites', tok.teacher2)).body).toHaveLength(0);
  });

  it('envoi a la classe, puis desactivation : le lien ne donne plus acces', async () => {
    const envoi = await post(`/liens-activites/${lien.id}/envoyer`, tok.teacher, {});
    expect(envoi.status).toBe(200);
    expect(envoi.body.envoyes + envoi.body.echecs).toBeGreaterThan(0);
    const del = await http()
      .delete(`/liens-activites/${lien.id}`)
      .set(...bearer(tok.teacher));
    expect(del.status).toBe(204);
    expect((await get(`/liens-activites/${lien.code}`, tok.student)).status).toBe(404);
    expect((await get(`/jeux/${lien.jeuId}`, tok.student)).status).toBe(404);
    const encore = await post('/liens-activites', tok.teacher, { jeuId: lien.jeuId, classeId });
    expect(encore.body.code).toBe(lien.code);
  });
});
