import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { construireActivite } from '../prisma/activites-modeles';
import { bearer, createApp, createTenant, login, prisma, resetDb, Tenant } from './helpers';

const QUESTIONS = ['A', 'B', 'C', 'D', 'E'].map((x) => ({
  type: 'unique',
  question: `Question ${x} ?`,
  choix: ['juste', 'faux 1', 'faux 2'],
  bonne: 0,
  explication: `Explication ${x}`,
  competence: 'test',
}));

describe('Unité à revoir : activité ratée, relecture et quiz', () => {
  let app: INestApplication;
  let a: Tenant;
  let token: string;
  let coursId: string;
  let jeuId: string;
  let l1: string;
  let l2: string;
  let chapId: string;
  let publier: (titre: string, ordre: number, contenu: object) => Promise<string>;
  let para: (t: string) => object;
  const http = () => request(app.getHttpServer());
  const get = (p: string) =>
    http()
      .get(p)
      .set(...bearer(token));
  const post = (p: string, body: object = {}) =>
    http()
      .post(p)
      .set(...bearer(token))
      .send(body);
  const envoyerScore = (pct: number) =>
    http()
      .put(`/jeux/${jeuId}/reponses/moi`)
      .set(...bearer(token))
      .send({
        tentatives: [{ q: 'Résultat : Test', r: `${pct / 20} / 5 (${pct} %)`, ok: pct >= 60 }],
      });

  beforeAll(async () => {
    await resetDb();
    app = await createApp();
    a = await createTenant('etab-a');
    token = await login(app, a.student.email, false);
    const cours = await prisma.cours.create({
      data: {
        etablissementId: a.etabId,
        auteurId: a.teacher.id,
        matiereId: a.matiereId,
        niveauId: a.niveauId,
        titre: 'Unité test',
        statut: 'PUBLIE',
        publieLe: new Date(),
        classes: { create: { classeId: a.classeId } },
      },
    });
    coursId = cours.id;
    const mod = await prisma.module.create({
      data: { etablissementId: a.etabId, coursId, titre: 'Section 1', ordre: 0 },
    });
    const chap = await prisma.chapitre.create({
      data: { etablissementId: a.etabId, coursId, moduleId: mod.id, titre: '1.1', ordre: 0 },
    });
    const jeu = await prisma.jeu.create({
      data: {
        etablissementId: a.etabId,
        coursId,
        auteurId: a.teacher.id,
        titre: 'QCM test',
        html: construireActivite('qcm.html', {
          titre: 'QCM',
          matiere: 'Test',
          niveau: '6e',
          questions: QUESTIONS,
        }),
        ordre: 0,
        integre: true,
      },
    });
    jeuId = jeu.id;
    chapId = chap.id;
    publier = async (titre: string, ordre: number, contenu: object) => {
      const l = await prisma.lecon.create({
        data: {
          etablissementId: a.etabId,
          coursId,
          chapitreId: chap.id,
          titre,
          ordre,
          brouillon: contenu as object,
        },
      });
      const v = await prisma.leconVersion.create({
        data: {
          etablissementId: a.etabId,
          leconId: l.id,
          numero: 1,
          contenu: contenu as object,
          libelle: 'Publication',
          auteurId: a.teacher.id,
        },
      });
      await prisma.lecon.update({ where: { id: l.id }, data: { versionPublieeId: v.id } });
      return l.id;
    };
    para = (t: string) => ({ type: 'paragraph', content: [{ type: 'text', text: t }] });
    l1 = await publier('Leçon 1', 0, {
      type: 'doc',
      content: [para('Texte'), { type: 'activite', attrs: { jeuId, titre: 'QCM test' } }],
    });
    l2 = await publier('Leçon 2', 1, { type: 'doc', content: [para('Suite')] });
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('un bon score ne bloque rien', async () => {
    expect((await envoyerScore(80)).status).toBe(204);
    expect((await get(`/lecons/${l2}/lire`)).status).toBe(200);
    expect((await get(`/lecons/${l1}/revision`)).status).toBe(404);
  });

  it('un score sous le seuil ferme les unités suivantes (serveur et plan du cours)', async () => {
    expect((await envoyerScore(40)).status).toBe(204);
    const l2r = await get(`/lecons/${l2}/lire`);
    expect(l2r.status).toBe(403);
    expect(l2r.body.code).toBe('UNITE_VERROUILLEE');
    expect(l2r.body.leconId).toBe(l1);
    expect(
      (
        await http()
          .put(`/lecons/${l2}/progression`)
          .set(...bearer(token))
          .send({ position: 1, termine: true, tempsSec: 5 })
      ).status,
    ).toBe(403);
    const l1r = await get(`/lecons/${l1}/lire`);
    expect(l1r.status).toBe(200);
    expect(l1r.body.revision).toBe('EN_COURS');
    const plan = (await get(`/cours/${coursId}/lecture`)).body;
    const lecons = plan.modules[0].chapitres[0].lecons;
    expect(lecons.map((l: { verrouillee: boolean }) => l.verrouillee)).toEqual([false, true]);
    expect(plan.uniteARevoir.leconId).toBe(l1);
  });

  it('le quiz exige une vraie relecture', async () => {
    expect((await post(`/lecons/${l1}/revision/quiz`)).status).toBe(403);
    const etat = (await get(`/lecons/${l1}/revision`)).body;
    expect(etat.statut).toBe('EN_COURS');
    expect(etat.relue).toBe(false);
    expect(etat.attenteSec).toBeGreaterThan(0);
    const trop = await post(`/lecons/${l1}/revision/relu`);
    expect(trop.status).toBe(403);
    expect(trop.body.code).toBe('RELECTURE_TROP_COURTE');
    // 30 s se sont « écoulées ».
    await prisma.uniteARevoir.updateMany({
      where: { leconId: l1 },
      data: { ouvertLe: new Date(Date.now() - 30_000) },
    });
    expect((await post(`/lecons/${l1}/revision/relu`)).body.relue).toBe(true);
  });

  it('quiz raté : il faut relire, l’unité reste fermée ; quiz réussi : elle s’ouvre', async () => {
    const q = await post(`/lecons/${l1}/revision/quiz`);
    expect(q.status).toBe(200);
    expect(q.body.length).toBe(5);
    expect(JSON.stringify(q.body)).not.toContain('bonnes');
    const rate = await post(`/lecons/${l1}/revision/quiz/reponses`, { reponses: [] });
    expect(rate.body.reussi).toBe(false);
    expect(rate.body.score).toBe(0);
    expect(rate.body.erreurs.length).toBe(5);
    expect((await get(`/lecons/${l2}/lire`)).status).toBe(403);
    // Après un échec la relecture est à refaire.
    expect((await get(`/lecons/${l1}/revision`)).body.relue).toBe(false);
    expect((await post(`/lecons/${l1}/revision/quiz`)).status).toBe(403);

    await prisma.uniteARevoir.updateMany({
      where: { leconId: l1 },
      data: { ouvertLe: new Date(Date.now() - 30_000) },
    });
    await post(`/lecons/${l1}/revision/relu`);
    const q2 = (await post(`/lecons/${l1}/revision/quiz`)).body as {
      id: string;
      choix: string[];
    }[];
    const reponses = q2.map((x) => ({ id: x.id, choix: [x.choix.indexOf('juste')] }));
    const ok = await post(`/lecons/${l1}/revision/quiz/reponses`, { reponses });
    expect(ok.body).toMatchObject({ score: 100, reussi: true, seuil: 70 });
    expect((await get(`/lecons/${l2}/lire`)).status).toBe(200);
    expect((await get(`/lecons/${l1}/revision`)).body.statut).toBe('REUSSIE');
    // Un nouvel échec à l'activité ne referme pas une unité déjà rattrapée.
    await envoyerScore(20);
    expect((await get(`/lecons/${l2}/lire`)).status).toBe(200);
  });

  it('une activité abandonnée (réponses sans score final) ferme les unités suivantes à l’ouverture de l’une d’elles', async () => {
    const jeu = await prisma.jeu.create({
      data: {
        etablissementId: a.etabId,
        coursId,
        auteurId: a.teacher.id,
        titre: 'QCM abandonné',
        html: construireActivite('qcm.html', {
          titre: 'QCM',
          matiere: 'Test',
          niveau: '6e',
          questions: QUESTIONS,
        }),
        ordre: 1,
        integre: true,
      },
    });
    const l3 = await publier('Leçon 3', 2, {
      type: 'doc',
      content: [
        para('Texte'),
        { type: 'activite', attrs: { jeuId: jeu.id, titre: 'QCM abandonné' } },
      ],
    });
    const l4 = await publier('Leçon 4', 3, { type: 'doc', content: [para('Suite')] });
    expect(chapId).toBeTruthy();
    // Activité jamais ouverte : rien ne bloque.
    expect((await get(`/lecons/${l4}/lire`)).status).toBe(200);
    // Deux réponses, aucun score final : l'élève est parti.
    await http()
      .put(`/jeux/${jeu.id}/reponses/moi`)
      .set(...bearer(token))
      .send({
        tentatives: [
          { q: 'Question A ?', r: 'faux 1', ok: false },
          { q: 'Question B ?', r: 'juste', ok: true },
        ],
      });
    // Rester sur la leçon 3 ne la bloque pas pendant qu'il joue.
    expect((await get(`/lecons/${l3}/lire`)).body.revision).toBeNull();
    const bloque = await get(`/lecons/${l4}/lire`);
    expect(bloque.status).toBe(403);
    expect(bloque.body).toMatchObject({ code: 'UNITE_VERROUILLEE', leconId: l3 });
    const etat = (await get(`/lecons/${l3}/revision`)).body;
    expect(etat).toMatchObject({ statut: 'EN_COURS', scoreActivite: 50 });
  });

  it('réussir ensuite toutes les activités de l’unité lève le blocage sans quiz', async () => {
    const jeu = await prisma.jeu.create({
      data: {
        etablissementId: a.etabId,
        coursId,
        auteurId: a.teacher.id,
        titre: 'QCM rattrapé',
        html: construireActivite('qcm.html', {
          titre: 'QCM',
          matiere: 'Test',
          niveau: '6e',
          questions: QUESTIONS,
        }),
        ordre: 2,
        integre: true,
      },
    });
    const l5 = await publier('Leçon 5', 4, {
      type: 'doc',
      content: [
        para('Texte'),
        { type: 'activite', attrs: { jeuId: jeu.id, titre: 'QCM rattrapé' } },
      ],
    });
    const envoyer = (pct: number) =>
      http()
        .put(`/jeux/${jeu.id}/reponses/moi`)
        .set(...bearer(token))
        .send({
          tentatives: [{ q: 'Résultat : QCM', r: `${pct / 20} / 5 (${pct} %)`, ok: pct >= 60 }],
        });
    await envoyer(40);
    expect((await get(`/lecons/${l5}/revision`)).body.statut).toBe('EN_COURS');
    await envoyer(100);
    expect((await get(`/lecons/${l5}/revision`)).body.statut).toBe('REUSSIE');
  });
});
