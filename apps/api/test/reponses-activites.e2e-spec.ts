import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { bearer, createApp, createTenant, login, prisma, resetDb, Tenant } from './helpers';

/** Livre minimal : 3 zones (texte corrige, texte libre, choix) sur les pages 1 a 2. */
const LIVRE = `<!DOCTYPE html><html><head><title>Livre</title></head><body><script>
  var FROM = 1, TO = 2, TOTAL = TO - FROM + 1, OFF = FROM - 1;
  var EXO = [{"k": "in", "id": "p1a", "p": 1, "a": ["Écureuil"]}, {"k": "in", "id": "p1b", "p": 1, "f": 1, "t": "Ex. 2"}, {"k": "ch", "id": "p2x", "p": 2, "g": "g1"}, {"k": "ch", "id": "p2y", "p": 2, "g": "g1", "ok": true}, {"k": "in", "id": "p9z", "p": 9, "a": ["hors"]}];
</script></body></html>`;

describe('Reponses des eleves aux activites HTML', () => {
  let app: INestApplication;
  let a: Tenant;
  let b: Tenant;
  let tok: Record<'teacher' | 'teacher2' | 'student' | 'studentOther' | 'teacherB', string>;
  let livreId: string;
  let exosId: string;
  const http = () => request(app.getHttpServer());
  const get = (path: string, token: string) =>
    http()
      .get(path)
      .set(...bearer(token));
  const put = (path: string, token: string, body: object) =>
    http()
      .put(path)
      .set(...bearer(token))
      .send(body);

  beforeAll(async () => {
    await resetDb();
    app = await createApp();
    a = await createTenant('etab-a');
    b = await createTenant('etab-b');
    const classeB = await prisma.classe.create({
      data: {
        etablissementId: a.etabId,
        niveauId: a.niveauId,
        nom: '6B',
        anneeScolaire: '2025-2026',
      },
    });
    const hash = (await prisma.utilisateur.findUniqueOrThrow({ where: { id: a.student.id } }))
      .passwordHash;
    const autre = await prisma.utilisateur.create({
      data: {
        etablissementId: a.etabId,
        email: 'autre@etab-a.test',
        prenom: 'Autre',
        nom: 'Eleve',
        role: 'ELEVE',
        passwordHash: hash,
      },
    });
    await prisma.inscription.create({
      data: { etablissementId: a.etabId, eleveId: autre.id, classeId: classeB.id },
    });
    tok = {
      teacher: await login(app, a.teacher.email, true),
      teacher2: await login(app, a.otherTeacher.email, true),
      student: await login(app, a.student.email, false),
      studentOther: await login(app, 'autre@etab-a.test', false),
      teacherB: await login(app, b.teacher.email, true),
    };
    const c = await http()
      .post('/cours')
      .set(...bearer(tok.teacher))
      .send({ titre: 'Unité 3', matiereId: a.matiereId, niveauId: a.niveauId });
    const coursId = c.body.id as string;
    await prisma.cours.update({
      where: { id: coursId },
      data: {
        statut: 'PUBLIE',
        publieLe: new Date(),
        classes: { create: { classeId: a.classeId } },
      },
    });
    const creer = (titre: string, html: string) =>
      prisma.jeu.create({
        data: {
          etablissementId: a.etabId,
          coursId,
          auteurId: a.teacher.id,
          titre,
          html,
          ordre: 0,
          integre: true,
        },
      });
    livreId = (await creer('Livre', LIVRE)).id;
    exosId = (await creer('Exercices', '<!DOCTYPE html><html><body>exos</body></html>')).id;
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it("enregistre l'etat des zones et le restitue a l'eleve", async () => {
    expect((await get(`/jeux/${livreId}/reponses/moi`, tok.student)).body.etat).toEqual({});
    const etat = { p1a: 'écureuil', p1b: 'Ma réponse libre', 'g:g1': 'p2x' };
    expect((await put(`/jeux/${livreId}/reponses/moi`, tok.student, { etat })).status).toBe(204);
    expect((await get(`/jeux/${livreId}/reponses/moi`, tok.student)).body.etat).toEqual(etat);
    // Un nouvel envoi remplace l'etat (une seule ligne par eleve et activite).
    await put(`/jeux/${livreId}/reponses/moi`, tok.student, { etat: { ...etat, 'g:g1': 'p2y' } });
    expect(await prisma.reponseActivite.count({ where: { jeuId: livreId } })).toBe(1);
  });

  it('ajoute les tentatives au journal, horodatees par le serveur et bornees', async () => {
    const t = { q: 'Combien font 2 × 3 ?', r: '6', ok: true };
    for (let i = 0; i < 3; i++)
      expect(
        (
          await put(`/jeux/${exosId}/reponses/moi`, tok.student, {
            tentatives: [t, { ...t, r: '5', ok: false }],
          })
        ).status,
      ).toBe(204);
    const l = await prisma.reponseActivite.findFirstOrThrow({ where: { jeuId: exosId } });
    const journal = l.tentatives as { r: string; t: string }[];
    expect(journal).toHaveLength(6);
    expect(journal[0]?.t).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    // Validation : pas plus de 50 tentatives par envoi, chaines bornees.
    expect(
      (await put(`/jeux/${exosId}/reponses/moi`, tok.student, { tentatives: Array(51).fill(t) }))
        .status,
    ).toBe(400);
    expect(
      (await put(`/jeux/${exosId}/reponses/moi`, tok.student, { etat: { k: 'x'.repeat(501) } }))
        .status,
    ).toBe(400);
  });

  it("refuse l'eleve hors des classes du cours et le personnel (route eleve)", async () => {
    expect(
      (await put(`/jeux/${livreId}/reponses/moi`, tok.studentOther, { etat: {} })).status,
    ).toBe(404);
    expect((await get(`/jeux/${livreId}/reponses/moi`, tok.studentOther)).status).toBe(404);
    expect((await put(`/jeux/${livreId}/reponses/moi`, tok.teacher, { etat: {} })).status).toBe(
      403,
    );
  });

  it("montre a l'enseignant les reponses corrigees du livre (meme normalisation)", async () => {
    const r = await get(`/jeux/${livreId}/reponses`, tok.teacher);
    expect(r.status).toBe(200);
    // Les zones hors des pages du fichier (p9z) sont ignorees.
    expect((r.body.questions as { cle: string }[]).map((q) => q.cle)).toEqual([
      'p1a',
      'p1b',
      'g:g1',
    ]);
    const libre = (r.body.questions as { cle: string; libelle?: string }[]).find(
      (q) => q.cle === 'p1b',
    );
    expect(libre?.libelle).toBe('Ex. 2');
    const moi = (r.body.eleves as { id: string; score: object; classe: string }[]).find(
      (e) => e.id === a.student.id,
    );
    // p1a juste (accents/casse ignores), choix juste, p1b libre non corrigee.
    expect(moi?.score).toEqual({ bonnes: 2, corrigees: 2, repondues: 3 });
    // Les eleves des classes ciblees sont listes meme sans reponse.
    expect((r.body.eleves as unknown[]).length).toBeGreaterThanOrEqual(1);
  });

  it('cache les reponses aux eleves, aux autres enseignants et aux autres etablissements', async () => {
    expect((await get(`/jeux/${livreId}/reponses`, tok.student)).status).toBe(403);
    expect((await get(`/jeux/${livreId}/reponses`, tok.teacher2)).status).toBe(404);
    expect((await get(`/jeux/${livreId}/reponses`, tok.teacherB)).status).toBe(404);
  });

  it("les activites integrees ne figurent pas dans « Let's play »", async () => {
    const coursId = (await prisma.jeu.findUniqueOrThrow({ where: { id: livreId } })).coursId;
    expect((await get(`/cours/${coursId}/jeux`, tok.student)).body).toEqual([]);
  });
});
