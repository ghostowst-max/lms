import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { bearer, createApp, createTenant, login, prisma, resetDb, Tenant } from './helpers';

const para = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const doc = (...content: object[]) => ({ type: 'doc', content });

describe('cours, lecons, versions, publication, lecture', () => {
  let app: INestApplication;
  let a: Tenant;
  let b: Tenant;
  let tok: Record<
    'teacher' | 'teacher2' | 'student' | 'studentOther' | 'parent' | 'admin' | 'teacherB',
    string
  >;
  const http = () => request(app.getHttpServer());
  const get = (path: string, token: string) =>
    http()
      .get(path)
      .set(...bearer(token));
  const send = (method: 'post' | 'put' | 'delete', path: string, token: string, body?: object) => {
    const req = http()[method](path);
    return req.set(...bearer(token)).send(body);
  };
  const post = (path: string, token: string, body: object = {}) => send('post', path, token, body);
  const put = (path: string, token: string, body: object = {}) => send('put', path, token, body);
  const dans = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();

  /** Cours > 1 module > 1 chapitre > 1 lecon, par le professeur principal. */
  async function creerCours(titre = 'Les fractions') {
    const c = await post('/cours', tok.teacher, {
      titre,
      matiereId: a.matiereId,
      niveauId: a.niveauId,
    });
    expect(c.status).toBe(201);
    const m = await post(`/cours/${c.body.id}/modules`, tok.teacher, { titre: 'Module 1' });
    const ch = await post(`/modules/${m.body.id}/chapitres`, tok.teacher, { titre: 'Chapitre 1' });
    const l = await post(`/chapitres/${ch.body.id}/lecons`, tok.teacher, { titre: 'Leçon 1' });
    expect(l.status).toBe(201);
    return {
      coursId: c.body.id as string,
      moduleId: m.body.id as string,
      chapitreId: ch.body.id as string,
      leconId: l.body.id as string,
    };
  }
  const ecrire = async (leconId: string, contenu: object, token = tok.teacher) => {
    const rev = (await get(`/lecons/${leconId}`, token)).body.revision as number;
    return put(`/lecons/${leconId}/contenu`, token, { contenu, revision: rev });
  };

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
    const autre = await prisma.utilisateur.create({
      data: {
        etablissementId: a.etabId,
        email: 'autre@etab-a.test',
        prenom: 'Autre',
        nom: 'Eleve',
        role: 'ELEVE',
        passwordHash: (await prisma.utilisateur.findUniqueOrThrow({ where: { id: a.student.id } }))
          .passwordHash,
      },
    });
    await prisma.inscription.create({
      data: { etablissementId: a.etabId, eleveId: autre.id, classeId: classeB.id },
    });
    // teacher2 enseigne la meme matiere dans une autre classe (peut dupliquer, pas publier en 6A).
    await prisma.affectation.create({
      data: {
        etablissementId: a.etabId,
        enseignantId: a.otherTeacher.id,
        classeId: classeB.id,
        matiereId: a.matiereId,
      },
    });
    tok = {
      teacher: await login(app, a.teacher.email, true),
      teacher2: await login(app, a.otherTeacher.email, true),
      student: await login(app, a.student.email, false),
      studentOther: await login(app, 'autre@etab-a.test', false),
      parent: await login(app, a.parent.email, false),
      admin: await login(app, a.admin.email, true),
      teacherB: await login(app, b.teacher.email, true),
    };
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  describe('droits', () => {
    it('refuse eleve et parent, matiere non affectee, references etrangeres', async () => {
      const corps = { titre: 'X', matiereId: a.matiereId, niveauId: a.niveauId };
      expect((await post('/cours', tok.student, corps)).status).toBe(403);
      expect((await post('/cours', tok.parent, corps)).status).toBe(403);
      const autreMatiere = await prisma.matiere.create({
        data: { etablissementId: a.etabId, nom: 'Histoire', code: 'HIST' },
      });
      expect(
        (await post('/cours', tok.teacher, { ...corps, matiereId: autreMatiere.id })).status,
      ).toBe(403);
      expect((await post('/cours', tok.teacherB, corps)).status).toBe(400);
      expect((await get('/cours/enseignants', tok.student)).status).toBe(403);
    });

    it('cache un cours aux autres enseignants et aux autres etablissements', async () => {
      const { coursId, leconId } = await creerCours('Prive');
      for (const t of [tok.teacher2, tok.teacherB]) {
        expect((await get(`/cours/${coursId}`, t)).status).toBe(404);
        expect((await get(`/lecons/${leconId}`, t)).status).toBe(404);
        expect(
          (await get('/cours', t)).body.find((c: { id: string }) => c.id === coursId),
        ).toBeUndefined();
      }
      expect((await get(`/cours/${coursId}`, tok.admin)).status).toBe(200);
      expect((await put(`/cours/${coursId}`, tok.teacher2, { titre: 'Pirate' })).status).toBe(404);
    });
  });

  describe('edition et versions', () => {
    it('valide le contenu, controle les conflits et garde un historique', async () => {
      const { leconId } = await creerCours();
      const l0 = (await get(`/lecons/${leconId}`, tok.teacher)).body;
      expect(l0.revision).toBe(1);
      expect(l0.contenu.type).toBe('doc');

      // Contenus dangereux refuses.
      const xss = doc({ type: 'html', attrs: { html: '<img src=x onerror=alert(1)>' } });
      expect(
        (await put(`/lecons/${leconId}/contenu`, tok.teacher, { contenu: xss, revision: 1 }))
          .status,
      ).toBe(400);
      const lien = doc({
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'x',
            marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }],
          },
        ],
      });
      expect(
        (await put(`/lecons/${leconId}/contenu`, tok.teacher, { contenu: lien, revision: 1 }))
          .status,
      ).toBe(400);

      // Enregistrement : la revision avance, un premier instantane automatique est pris.
      const r1 = await put(`/lecons/${leconId}/contenu`, tok.teacher, {
        contenu: doc(para('v1')),
        revision: 1,
      });
      expect(r1.status).toBe(200);
      expect(r1.body.revision).toBe(2);
      expect((await get(`/lecons/${leconId}/versions`, tok.teacher)).body).toHaveLength(1);

      // Conflit : ecriture avec une revision perimee (autre onglet / co-editeur).
      const conflit = await put(`/lecons/${leconId}/contenu`, tok.teacher, {
        contenu: doc(para('perdu')),
        revision: 1,
      });
      expect(conflit.status).toBe(409);
      expect(conflit.body.revision).toBe(2);
      expect((await get(`/lecons/${leconId}`, tok.teacher)).body.contenu).toEqual(doc(para('v1')));

      // Version nommee, puis nouvelle edition, puis restauration.
      const v = await post(`/lecons/${leconId}/versions`, tok.teacher, {
        libelle: 'Avant relecture',
      });
      expect(v.status).toBe(201);
      await ecrire(leconId, doc(para('v2')));
      const liste = (await get(`/lecons/${leconId}/versions`, tok.teacher)).body;
      expect(liste.map((x: { numero: number }) => x.numero)).toEqual([1]); // v1 identique a l'instantane auto : pas de doublon
      const rest = await post(`/lecons/${leconId}/versions/1/restaurer`, tok.teacher);
      expect(rest.status).toBe(200);
      expect((await get(`/lecons/${leconId}`, tok.teacher)).body.contenu).toEqual(doc(para('v1')));
      // Le brouillon ecrase par la restauration a ete sauvegarde avant.
      const apres = (await get(`/lecons/${leconId}/versions`, tok.teacher)).body;
      expect(apres.some((x: { libelle: string }) => x.libelle === 'Avant restauration')).toBe(true);
    });

    it('les versions sont immuables (trigger SQL)', async () => {
      const { leconId } = await creerCours();
      await ecrire(leconId, doc(para('x')));
      const v = await prisma.leconVersion.findFirstOrThrow({ where: { leconId } });
      await expect(
        prisma.leconVersion.update({ where: { id: v.id }, data: { libelle: 'x' } }),
      ).rejects.toThrow(/ajout seul/);
      await expect(prisma.leconVersion.delete({ where: { id: v.id } })).rejects.toThrow(
        /ajout seul/,
      );
    });

    it('associe des competences de la bonne matiere et du bon niveau', async () => {
      const { coursId, chapitreId, leconId } = await creerCours();
      const ok = await prisma.competence.create({
        data: {
          etablissementId: a.etabId,
          matiereId: a.matiereId,
          niveauId: a.niveauId,
          code: 'C1',
          libelle: 'Comparer',
        },
      });
      const autreMatiere = await prisma.matiere.create({
        data: { etablissementId: a.etabId, nom: 'Sciences', code: 'SCI' },
      });
      const mauvaise = await prisma.competence.create({
        data: {
          etablissementId: a.etabId,
          matiereId: autreMatiere.id,
          niveauId: a.niveauId,
          code: 'S1',
          libelle: 'Observer',
        },
      });
      expect(
        (await put(`/lecons/${leconId}`, tok.teacher, { competenceIds: [ok.id] })).status,
      ).toBe(204);
      expect((await get(`/lecons/${leconId}`, tok.teacher)).body.competenceIds).toEqual([ok.id]);
      expect(
        (await put(`/lecons/${leconId}`, tok.teacher, { competenceIds: [mauvaise.id] })).status,
      ).toBe(400);
      expect(
        (
          await post(`/chapitres/${chapitreId}/lecons`, tok.teacher, {
            titre: 'L2',
            competenceIds: [mauvaise.id],
          })
        ).status,
      ).toBe(400);
      const detail = (await get(`/cours/${coursId}`, tok.teacher)).body;
      expect(detail.modules[0].chapitres[0].lecons[0].competenceIds).toEqual([ok.id]);
    });
  });

  describe('partage et duplication', () => {
    it('applique les droits LECTURE / EDITION et laisse dupliquer', async () => {
      const { coursId, leconId } = await creerCours('Partage');
      await ecrire(leconId, doc(para('Contenu du prof 1')));

      // Seul l'administrateur de l'ecole donne des acces : meme l'auteur est refuse.
      const partage = (droit: 'LECTURE' | 'AJOUT' | 'EDITION') =>
        put(`/cours/${coursId}/partages`, tok.admin, {
          partages: [{ enseignantId: a.otherTeacher.id, droit }],
        });
      expect(
        (
          await put(`/cours/${coursId}/partages`, tok.teacher, {
            partages: [{ enseignantId: a.otherTeacher.id, droit: 'LECTURE' }],
          })
        ).status,
      ).toBe(403);
      expect((await get(`/cours/${coursId}`, tok.teacher2)).status).toBe(404); // pas encore partage
      expect((await partage('LECTURE')).status).toBe(200);

      expect((await get(`/cours/${coursId}`, tok.teacher2)).status).toBe(200);
      expect(
        (await get('/cours', tok.teacher2)).body.some((c: { id: string }) => c.id === coursId),
      ).toBe(true);
      expect((await ecrire(leconId, doc(para('intrusion')), tok.teacher2)).status).toBe(403);
      expect((await post(`/cours/${coursId}/modules`, tok.teacher2, { titre: 'M' })).status).toBe(
        403,
      );

      // AJOUT : activites et exercices seulement, ni texte des lecons ni structure.
      expect((await partage('AJOUT')).status).toBe(200);
      expect(
        (
          await post(`/cours/${coursId}/jeux`, tok.teacher2, {
            titre: 'Activite ajoutee',
            html: '<!doctype html><html><body>ok</body></html>',
          })
        ).status,
      ).toBe(201);
      expect((await ecrire(leconId, doc(para('intrusion')), tok.teacher2)).status).toBe(403);
      expect((await post(`/cours/${coursId}/modules`, tok.teacher2, { titre: 'M' })).status).toBe(
        403,
      );
      expect((await get(`/cours/${coursId}`, tok.teacher2)).body).toMatchObject({
        peutAjouter: true,
        peutEcrire: false,
      });

      expect((await partage('EDITION')).status).toBe(200);
      expect((await ecrire(leconId, doc(para('Corrige par prof 2')), tok.teacher2)).status).toBe(
        200,
      );
      // L'edition ne donne ni la publication, ni le partage, ni la suppression.
      expect(
        (await post(`/cours/${coursId}/publier`, tok.teacher2, { classeIds: [a.classeId] })).status,
      ).toBe(403);
      expect((await put(`/cours/${coursId}/partages`, tok.teacher2, { partages: [] })).status).toBe(
        403,
      );
      expect((await send('delete', `/cours/${coursId}`, tok.teacher2)).status).toBe(403);
      // On ne partage pas avec l'auteur, un eleve ou un inconnu.
      expect(
        (
          await put(`/cours/${coursId}/partages`, tok.admin, {
            partages: [{ enseignantId: a.teacher.id, droit: 'LECTURE' }],
          })
        ).status,
      ).toBe(400);
      expect(
        (
          await put(`/cours/${coursId}/partages`, tok.admin, {
            partages: [{ enseignantId: a.student.id, droit: 'LECTURE' }],
          })
        ).status,
      ).toBe(400);

      // Duplication par teacher2 : copie en brouillon, a son nom, contenu inclus, independante.
      const copie = await post(`/cours/${coursId}/dupliquer`, tok.teacher2);
      expect(copie.status).toBe(201);
      expect(copie.body).toMatchObject({
        statut: 'BROUILLON',
        droit: 'AUTEUR',
        auteurId: a.otherTeacher.id,
      });
      expect(copie.body.titre).toBe('Partage (copie)');
      const lCopie = copie.body.modules[0].chapitres[0].lecons[0].id as string;
      expect(lCopie).not.toBe(leconId);
      expect((await get(`/lecons/${lCopie}`, tok.teacher2)).body.contenu).toEqual(
        doc(para('Corrige par prof 2')),
      );
      await ecrire(lCopie, doc(para('Modif de la copie')), tok.teacher2);
      expect((await get(`/lecons/${leconId}`, tok.teacher)).body.contenu).toEqual(
        doc(para('Corrige par prof 2')),
      );
      // L'auteur d'origine ne voit pas la copie.
      expect((await get(`/cours/${copie.body.id}`, tok.teacher)).status).toBe(404);
    });
  });

  describe('publication et lecture eleve', () => {
    it('refuse de publier un cours vide, invalide ou sans classe autorisee', async () => {
      const vide = await post('/cours', tok.teacher, {
        titre: 'Vide',
        matiereId: a.matiereId,
        niveauId: a.niveauId,
      });
      expect(
        (await post(`/cours/${vide.body.id}/publier`, tok.teacher, { classeIds: [a.classeId] }))
          .status,
      ).toBe(400);

      const { coursId, leconId } = await creerCours();
      const brouillon = await prisma.exercice.create({
        data: {
          etablissementId: a.etabId,
          auteurId: a.teacher.id,
          matiereId: a.matiereId,
          niveauId: a.niveauId,
          titre: 'Brouillon',
          type: 'VRAI_FAUX',
        },
      });
      await ecrire(leconId, doc({ type: 'exercice', attrs: { exerciceId: brouillon.id } }));
      expect(
        (await post(`/cours/${coursId}/publier`, tok.teacher, { classeIds: [a.classeId] })).status,
      ).toBe(400); // exercice non publie
      await ecrire(leconId, doc(para('ok')));
      expect(
        (await post(`/cours/${coursId}/publier`, tok.teacher, { classeIds: [randomUUID()] }))
          .status,
      ).toBe(400);
      expect((await post(`/cours/${coursId}/publier`, tok.teacher, { classeIds: [] })).status).toBe(
        400,
      );
      // teacher2 enseigne en 6B, pas en 6A : il ne peut publier que pour 6B, meme sur son propre cours.
      const sien = await post('/cours', tok.teacher2, {
        titre: 'Sien',
        matiereId: a.matiereId,
        niveauId: a.niveauId,
      });
      const m = await post(`/cours/${sien.body.id}/modules`, tok.teacher2, { titre: 'M' });
      const ch = await post(`/modules/${m.body.id}/chapitres`, tok.teacher2, { titre: 'C' });
      await post(`/chapitres/${ch.body.id}/lecons`, tok.teacher2, { titre: 'L' });
      expect(
        (await post(`/cours/${sien.body.id}/publier`, tok.teacher2, { classeIds: [a.classeId] }))
          .status,
      ).toBe(403);
    });

    it('les eleves ne voient que la version publiee, pour leurs classes, a la date prevue', async () => {
      const { coursId, leconId } = await creerCours('Publie');
      await ecrire(leconId, doc(para('Version publiee')));

      // Brouillon : invisible.
      expect((await get('/cours', tok.student)).body).toHaveLength(0);
      expect((await get(`/cours/${coursId}/lecture`, tok.student)).status).toBe(404);
      expect((await get(`/lecons/${leconId}/lire`, tok.student)).status).toBe(404);

      // Publication planifiee dans le futur : toujours invisible.
      expect(
        (
          await post(`/cours/${coursId}/publier`, tok.teacher, {
            classeIds: [a.classeId],
            publieLe: dans(48),
          })
        ).status,
      ).toBe(200);
      expect((await get('/cours', tok.student)).body).toHaveLength(0);
      expect((await get(`/lecons/${leconId}/lire`, tok.student)).status).toBe(404);

      // Publication immediate.
      const pub = await post(`/cours/${coursId}/publier`, tok.teacher, { classeIds: [a.classeId] });
      expect(pub.status).toBe(200);
      expect(pub.body.statut).toBe('PUBLIE');
      const liste = (await get('/cours', tok.student)).body;
      expect(liste).toHaveLength(1);
      expect(liste[0]).toMatchObject({ titre: 'Publie', nbLecons: 1, nbLeconsTerminees: 0 });
      expect((await get('/cours?programme=true', tok.student)).body[0]).toMatchObject({
        leconsProgramme: [{ id: leconId, description: 'Version publiee', termine: false }],
      });
      expect((await get(`/lecons/${leconId}/lire`, tok.student)).body.contenu).toEqual(
        doc(para('Version publiee')),
      );
      // Autre classe, parent, autre etablissement : rien.
      expect((await get('/cours', tok.studentOther)).body).toHaveLength(0);
      expect((await get('/cours?programme=true', tok.studentOther)).body).toHaveLength(0);
      expect((await get(`/lecons/${leconId}/lire`, tok.studentOther)).status).toBe(404);
      expect((await get('/cours', tok.parent)).status).toBe(403);

      // Modifier le brouillon ne change pas ce que voit l'eleve avant republication.
      await ecrire(leconId, doc(para('Brouillon en cours')));
      expect((await get(`/lecons/${leconId}/lire`, tok.student)).body.contenu).toEqual(
        doc(para('Version publiee')),
      );
      await post(`/cours/${coursId}/publier`, tok.teacher, { classeIds: [a.classeId] });
      expect((await get(`/lecons/${leconId}/lire`, tok.student)).body.contenu).toEqual(
        doc(para('Brouillon en cours')),
      );

      // Une nouvelle leçon non republiee reste cachee ; depublier cache tout.
      const ch = (await get(`/cours/${coursId}`, tok.teacher)).body.modules[0].chapitres[0].id;
      const nouvelle = await post(`/chapitres/${ch}/lecons`, tok.teacher, { titre: 'Pas encore' });
      const arbre = (await get(`/cours/${coursId}/lecture`, tok.student)).body;
      expect(arbre.modules[0].chapitres[0].lecons.map((l: { id: string }) => l.id)).not.toContain(
        nouvelle.body.id,
      );
      expect((await get(`/lecons/${nouvelle.body.id}/lire`, tok.student)).status).toBe(404);
      expect((await post(`/cours/${coursId}/depublier`, tok.teacher)).status).toBe(204);
      expect((await get('/cours', tok.student)).body).toHaveLength(0);
    });

    it('enregistre la progression, la reprise et le temps de lecture', async () => {
      const { coursId, moduleId, chapitreId, leconId } = await creerCours('Progression');
      const l2 = await post(`/chapitres/${chapitreId}/lecons`, tok.teacher, { titre: 'Leçon 2' });
      await post(`/cours/${coursId}/publier`, tok.teacher, { classeIds: [a.classeId] });
      expect(moduleId).toBeDefined();

      let arbre = (await get(`/cours/${coursId}/lecture`, tok.student)).body;
      expect(arbre.reprise).toBe(leconId); // premiere lecon non terminee

      const p = (id: string, body: object) => put(`/lecons/${id}/progression`, tok.student, body);
      expect((await p(leconId, { position: 0.4, tempsSec: 30 })).status).toBe(204);
      expect((await p(leconId, { position: 1, termine: true, tempsSec: 20 })).status).toBe(204);
      expect((await p(leconId, { position: 0.1, termine: false })).status).toBe(204); // relire ne « dé-termine » pas
      expect((await p(l2.body.id, { position: 0.5 })).status).toBe(204);

      const ligne = await prisma.progressionLecture.findFirstOrThrow({
        where: { eleveId: a.student.id, leconId },
      });
      expect(ligne).toMatchObject({ termine: true, tempsSec: 50 });
      expect(
        await prisma.progressionLecture.count({ where: { eleveId: a.student.id, leconId } }),
      ).toBe(1);

      arbre = (await get(`/cours/${coursId}/lecture`, tok.student)).body;
      expect(arbre.reprise).toBe(l2.body.id); // derniere lecon commencee et non terminee
      expect(
        (await get('/cours', tok.student)).body.find((c: { id: string }) => c.id === coursId),
      ).toMatchObject({ nbLeconsTerminees: 1, nbLecons: 2 });
      expect(
        (await get('/cours?programme=true', tok.student)).body.find(
          (c: { id: string }) => c.id === coursId,
        ),
      ).toMatchObject({
        leconsProgramme: [
          { id: leconId, termine: true },
          { id: l2.body.id, termine: false },
        ],
      });

      // Valeurs aberrantes et lecons inaccessibles refusees.
      expect((await p(leconId, { position: 7 })).status).toBe(400);
      expect(
        (await put(`/lecons/${leconId}/progression`, tok.studentOther, { position: 0.5 })).status,
      ).toBe(404);
      expect(
        (await put(`/lecons/${leconId}/progression`, tok.teacher, { position: 0.5 })).status,
      ).toBe(403);
    });

    it('donne acces aux exercices incrustes, uniquement via la lecon publiee', async () => {
      const { coursId, leconId } = await creerCours('Avec exercice');
      const mk = async (titre: string) => {
        const ex = await prisma.exercice.create({
          data: {
            etablissementId: a.etabId,
            auteurId: a.teacher.id,
            matiereId: a.matiereId,
            niveauId: a.niveauId,
            titre,
            type: 'VRAI_FAUX',
            statut: 'PUBLIE',
          },
        });
        await prisma.exerciceVersion.create({
          data: {
            etablissementId: a.etabId,
            exerciceId: ex.id,
            numero: 1,
            enonce: 'Vrai ?',
            contenu: { type: 'VRAI_FAUX', reponse: true },
          },
        });
        return ex.id;
      };
      const incruste = await mk('Incruste');
      const absent = await mk('Absent');
      await ecrire(
        leconId,
        doc(para('Voici un exercice'), { type: 'exercice', attrs: { exerciceId: incruste } }),
      );

      // Le Studio lit le brouillon et corrige sans consommer de tentative d'élève.
      const studio = `/cours/${coursId}/studio`;
      const exerciceStudio = `${studio}/lecons/${leconId}/exercices/${incruste}`;
      const plan = await get(studio, tok.teacher);
      expect(plan.status).toBe(200);
      expect(plan.body.reprise).toBe(leconId);
      expect((await get(`${studio}/lecons/${leconId}`, tok.teacher)).body.exercices).toEqual([
        expect.objectContaining({ id: incruste, titre: 'Incruste' }),
      ]);
      expect((await get(studio, tok.student)).status).toBe(403);
      expect((await get(studio, tok.teacherB)).status).toBe(404);
      expect(
        (await get(`${studio}/lecons/${leconId}/exercices/${absent}`, tok.teacher)).status,
      ).toBe(404);
      const simulation = await get(exerciceStudio, tok.teacher);
      expect(simulation.status).toBe(200);
      expect(simulation.body.contenu).not.toHaveProperty('reponse');
      const correction = {
        exerciceVersionId: simulation.body.exerciceVersionId,
        reponse: { type: 'VRAI_FAUX', valeur: true },
        dureeMs: 800,
      };
      const simulee = await post(exerciceStudio, tok.teacher, correction);
      expect(simulee.status).toBe(200);
      expect(simulee.body.resultat.statut).toBe('CORRECT');
      expect((await post(exerciceStudio, tok.student, correction)).status).toBe(403);
      expect(await prisma.traceApprentissage.count({ where: { exerciceId: incruste } })).toBe(0);
      expect(await prisma.progressionLecture.count({ where: { leconId } })).toBe(0);

      // Avant publication : refuse.
      expect(
        (await get(`/exercices/${incruste}/jouer?leconId=${leconId}`, tok.student)).status,
      ).toBe(404);
      await post(`/cours/${coursId}/publier`, tok.teacher, { classeIds: [a.classeId] });

      const lue = (await get(`/lecons/${leconId}/lire`, tok.student)).body;
      expect(lue.exercices).toEqual([expect.objectContaining({ id: incruste, titre: 'Incruste' })]);
      const jeu = await get(`/exercices/${incruste}/jouer?leconId=${leconId}`, tok.student);
      expect(jeu.status).toBe(200);
      expect(jeu.body.leconId).toBe(leconId);
      // Sans la lecon, ou pour un exercice non incruste, ou depuis une autre classe : refuse.
      expect((await get(`/exercices/${incruste}/jouer`, tok.student)).status).toBe(404);
      expect((await get(`/exercices/${absent}/jouer?leconId=${leconId}`, tok.student)).status).toBe(
        404,
      );
      expect(
        (await get(`/exercices/${incruste}/jouer?leconId=${leconId}`, tok.studentOther)).status,
      ).toBe(404);

      const reponseId = randomUUID();
      const trace = await post('/traces', tok.student, {
        reponseId,
        exerciceId: incruste,
        exerciceVersionId: jeu.body.exerciceVersionId,
        leconId,
        reponse: { type: 'VRAI_FAUX', valeur: true },
        dureeMs: 800,
        repondueLe: new Date().toISOString(),
      });
      expect(trace.status).toBe(201);
      expect(trace.body.resultat.statut).toBe('CORRECT');
      expect(
        (await prisma.traceApprentissage.findUniqueOrThrow({ where: { id: reponseId } })).leconId,
      ).toBe(leconId);
    });

    it('supprimer un module masque ses chapitres et lecons aux eleves', async () => {
      const { coursId, moduleId, leconId } = await creerCours('Suppression');
      await post(`/cours/${coursId}/publier`, tok.teacher, { classeIds: [a.classeId] });
      expect((await get(`/lecons/${leconId}/lire`, tok.student)).status).toBe(200);
      expect((await send('delete', `/modules/${moduleId}`, tok.teacher)).status).toBe(204);
      expect((await get(`/lecons/${leconId}/lire`, tok.student)).status).toBe(404);
      expect((await get(`/cours/${coursId}`, tok.teacher)).body.modules).toHaveLength(0);
    });
  });
});
