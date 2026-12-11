import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { bearer, createApp, createTenant, login, prisma, resetDb, Tenant } from './helpers';

describe('Roles et isolation entre etablissements', () => {
  let app: INestApplication;
  let a: Tenant;
  let b: Tenant;
  let tokens: Record<'adminA' | 'teacherA' | 'studentA' | 'parentA' | 'teacher2A', string>;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    await resetDb();
    app = await createApp();
    a = await createTenant('etab-a');
    b = await createTenant('etab-b');
    tokens = {
      adminA: await login(app, a.admin.email, true),
      teacherA: await login(app, a.teacher.email, true),
      teacher2A: await login(app, a.otherTeacher.email, true),
      studentA: await login(app, a.student.email, false),
      parentA: await login(app, a.parent.email, false),
    };
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  describe('controle par role', () => {
    it('refuse les requetes sans jeton ou avec un jeton invalide', async () => {
      expect((await http().get('/classes')).status).toBe(401);
      expect(
        (
          await http()
            .get('/classes')
            .set(...bearer('abc.def.ghi'))
        ).status,
      ).toBe(401);
    });

    it.each([
      ['eleve', 'studentA'],
      ['parent', 'parentA'],
    ] as const)('interdit la structure scolaire a un %s', async (_label, key) => {
      expect(
        (
          await http()
            .get('/classes')
            .set(...bearer(tokens[key]))
        ).status,
      ).toBe(403);
      expect(
        (
          await http()
            .get('/utilisateurs')
            .set(...bearer(tokens[key]))
        ).status,
      ).toBe(403);
      expect(
        (
          await http()
            .post('/niveaux')
            .set(...bearer(tokens[key]))
            .send({ nom: 'X', ordre: 1 })
        ).status,
      ).toBe(403);
    });

    it('interdit les actions d administration a un enseignant', async () => {
      const h = bearer(tokens.teacherA);
      expect(
        (
          await http()
            .get('/utilisateurs')
            .set(...h)
        ).status,
      ).toBe(403);
      expect(
        (
          await http()
            .post('/classes')
            .set(...h)
            .send({})
        ).status,
      ).toBe(403);
      expect(
        (
          await http()
            .get('/audit')
            .set(...h)
        ).status,
      ).toBe(403);
      expect(
        (
          await http()
            .post('/annee/passage')
            .set(...h)
            .send({})
        ).status,
      ).toBe(403);
    });

    it('permet a l administrateur de gerer la structure de son etablissement', async () => {
      const h = bearer(tokens.adminA);
      const niveau = await http()
        .post('/niveaux')
        .set(...h)
        .send({ nom: '5eme', ordre: 1 });
      expect(niveau.status).toBe(201);
      const dup = await http()
        .post('/niveaux')
        .set(...h)
        .send({ nom: '5eme', ordre: 1 });
      expect(dup.status).toBe(409);
      const classe = await http()
        .post('/classes')
        .set(...h)
        .send({ nom: '5A', niveauId: niveau.body.id, anneeScolaire: '2025-2026' });
      expect(classe.status).toBe(201);
      expect(
        (
          await http()
            .get('/audit')
            .set(...h)
        ).body.some((e: { action: string }) => e.action === 'CLASSE_CREATE'),
      ).toBe(true);
    });

    it('valide strictement les entrees', async () => {
      const h = bearer(tokens.adminA);
      expect(
        (
          await http()
            .post('/niveaux')
            .set(...h)
            .send({ nom: '', ordre: -1 })
        ).status,
      ).toBe(400);
      expect(
        (
          await http()
            .post('/classes')
            .set(...h)
            .send({ nom: '6B', niveauId: 'pas-un-uuid', anneeScolaire: '2025' })
        ).status,
      ).toBe(400);
      expect(
        (
          await http()
            .get('/classes/pas-un-uuid')
            .set(...h)
        ).status,
      ).toBe(400);
    });

    it('limite un enseignant aux classes qui lui sont affectees', async () => {
      const own = await http()
        .get('/classes')
        .set(...bearer(tokens.teacherA));
      expect(own.body.map((c: { id: string }) => c.id)).toEqual([a.classeId]);
      const none = await http()
        .get('/classes')
        .set(...bearer(tokens.teacher2A));
      expect(none.body).toEqual([]);
      expect(
        (
          await http()
            .get(`/classes/${a.classeId}`)
            .set(...bearer(tokens.teacher2A))
        ).status,
      ).toBe(404);
    });
  });

  describe('isolation multi-etablissement', () => {
    it('liste les classes archivees et les effectifs dans le perimetre de la direction', async () => {
      const archive = await prisma.classe.create({
        data: {
          etablissementId: a.etabId,
          niveauId: a.niveauId,
          nom: '6A',
          anneeScolaire: '2024-2025',
          archivee: true,
        },
      });
      const publie = await prisma.cours.create({
        data: {
          etablissementId: a.etabId,
          niveauId: a.niveauId,
          auteurId: a.teacher.id,
          matiereId: a.matiereId,
          titre: 'Cours du catalogue',
          statut: 'PUBLIE',
        },
      });
      await prisma.coursClasse.create({ data: { coursId: publie.id, classeId: a.classeId } });
      const result = await http()
        .get('/classes?archivees=true&effectifs=true')
        .set(...bearer(tokens.adminA))
        .expect(200);
      expect(
        result.body.every(
          (classe: { etablissementId: string }) => classe.etablissementId === a.etabId,
        ),
      ).toBe(true);
      expect(result.body).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: a.classeId,
            archivee: false,
            _count: { inscriptions: 1, coursClasses: 1 },
          }),
          expect.objectContaining({
            id: archive.id,
            archivee: true,
            _count: { inscriptions: 0, coursClasses: 0 },
          }),
        ]),
      );
      const teacher = await http()
        .get('/classes?archivees=true&effectifs=true')
        .set(...bearer(tokens.teacherA))
        .expect(200);
      expect(teacher.body).toHaveLength(1);
      expect(teacher.body[0].id).toBe(a.classeId);
      expect(teacher.body[0]).not.toHaveProperty('_count');
    });

    it('un enseignant de A ne peut pas lire une classe de B', async () => {
      const h = bearer(tokens.teacherA);
      expect(
        (
          await http()
            .get(`/classes/${b.classeId}`)
            .set(...h)
        ).status,
      ).toBe(404);
      expect(
        (
          await http()
            .get(`/classes/${b.classeId}/eleves`)
            .set(...h)
        ).status,
      ).toBe(404);
      const list = await http()
        .get('/classes')
        .set(...h);
      expect(JSON.stringify(list.body)).not.toContain(b.classeId);
    });

    it('un administrateur de A ne voit aucune donnee de B', async () => {
      const h = bearer(tokens.adminA);
      expect(
        (
          await http()
            .get(`/classes/${b.classeId}`)
            .set(...h)
        ).status,
      ).toBe(404);
      const users = await http()
        .get('/utilisateurs')
        .set(...h);
      const ids = users.body.map((u: { id: string }) => u.id);
      expect(ids).toContain(a.student.id);
      expect(ids).not.toContain(b.student.id);
      const niveaux = await http()
        .get('/niveaux')
        .set(...h);
      expect(
        niveaux.body.every((n: { etablissementId: string }) => n.etablissementId === a.etabId),
      ).toBe(true);
      const audit = await http()
        .get('/audit')
        .set(...h);
      expect(
        audit.body.every((e: { etablissementId: string }) => e.etablissementId === a.etabId),
      ).toBe(true);
    });

    it('refuse les references vers des objets de B lors d ecritures dans A', async () => {
      const h = bearer(tokens.adminA);
      const classe = await http()
        .post('/classes')
        .set(...h)
        .send({ nom: 'X1', niveauId: b.niveauId, anneeScolaire: '2025-2026' });
      expect(classe.status).toBe(404);
      const insc = await http()
        .post('/inscriptions')
        .set(...h)
        .send({ eleveId: b.student.id, classeId: a.classeId });
      expect(insc.status).toBe(404);
      const insc2 = await http()
        .post('/inscriptions')
        .set(...h)
        .send({ eleveId: a.student.id, classeId: b.classeId });
      expect(insc2.status).toBe(404);
      const aff = await http()
        .post('/affectations')
        .set(...h)
        .send({ enseignantId: b.teacher.id, classeId: a.classeId, matiereId: a.matiereId });
      expect(aff.status).toBe(404);
      const comp = await http()
        .post('/competences')
        .set(...h)
        .send({ code: 'C1', libelle: 'x', matiereId: b.matiereId, niveauId: a.niveauId });
      expect(comp.status).toBe(404);
      expect(
        (
          await http()
            .patch(`/utilisateurs/${b.student.id}/actif`)
            .set(...h)
            .send({ actif: false })
        ).status,
      ).toBe(404);
      expect(
        (
          await http()
            .delete(`/niveaux/${b.niveauId}`)
            .set(...h)
        ).status,
      ).toBe(404);
      const still = await prisma.utilisateur.findUniqueOrThrow({ where: { id: b.student.id } });
      expect(still.actif).toBe(true);
    });

    it('un administrateur de A ne peut ni exporter ni effacer un utilisateur de B', async () => {
      const h = bearer(tokens.adminA);
      expect(
        (
          await http()
            .get(`/rgpd/utilisateurs/${b.student.id}/export`)
            .set(...h)
        ).status,
      ).toBe(404);
      expect(
        (
          await http()
            .delete(`/rgpd/utilisateurs/${b.student.id}`)
            .set(...h)
        ).status,
      ).toBe(404);
    });

    it('un jeton ne donne pas acces a un autre etablissement meme si l identifiant est forge', async () => {
      const tampered = tokens.adminA.split('.');
      tampered[1] = Buffer.from(
        JSON.stringify({ sub: a.admin.id, eid: b.etabId, role: 'ADMINISTRATEUR', scope: 'full' }),
      ).toString('base64url');
      expect(
        (
          await http()
            .get('/classes')
            .set(...bearer(tampered.join('.')))
        ).status,
      ).toBe(401);
    });
  });

  describe('RGPD', () => {
    it('permet a un eleve d exporter ses donnees mais pas celles d un autre', async () => {
      const own = await http()
        .get(`/rgpd/utilisateurs/${a.student.id}/export`)
        .set(...bearer(tokens.studentA));
      expect(own.status).toBe(200);
      expect(own.body.profil.email).toBe(a.student.email);
      expect(own.body.profil).not.toHaveProperty('passwordHash');
      expect(JSON.stringify(own.body)).not.toContain('passwordHash');
      const other = await http()
        .get(`/rgpd/utilisateurs/${a.teacher.id}/export`)
        .set(...bearer(tokens.studentA));
      expect(other.status).toBe(403);
    });

    it('anonymise un compte effacé et bloque sa connexion, en conservant l audit', async () => {
      const victim = await prisma.utilisateur.findUniqueOrThrow({
        where: { id: a.otherTeacher.id },
      });
      const res = await http()
        .delete(`/rgpd/utilisateurs/${victim.id}`)
        .set(...bearer(tokens.adminA));
      expect(res.status).toBe(204);
      const row = await prisma.utilisateur.findUniqueOrThrow({ where: { id: victim.id } });
      expect(row.email).toMatch(/anonymise\.invalid$/);
      expect(row.nom).toBe('Supprime');
      expect(row.actif).toBe(false);
      expect(
        (
          await http()
            .get('/classes')
            .set(...bearer(tokens.teacher2A))
        ).status,
      ).toBe(401);
      expect(
        await prisma.journalAudit.count({ where: { action: 'RGPD_ERASE', cibleId: victim.id } }),
      ).toBe(1);
    });
  });

  describe('consentement parental et passage d annee', () => {
    it('trace un consentement et refuse a un parent d agir pour un autre', async () => {
      const h = bearer(tokens.parentA);
      const ok = await http()
        .post('/consentements')
        .set(...h)
        .send({
          eleveId: a.student.id,
          parentId: a.parent.id,
          finalite: 'Profil de competences',
          accorde: true,
        });
      expect(ok.status).toBe(201);
      const forged = await http()
        .post('/consentements')
        .set(...h)
        .send({ eleveId: a.student.id, parentId: a.admin.id, finalite: 'x', accorde: true });
      expect(forged.status).toBe(403);
      const list = await http()
        .get(`/consentements/eleve/${a.student.id}`)
        .set(...bearer(tokens.adminA));
      expect(list.body).toHaveLength(1);
    });

    it('archive les classes et reaffecte les eleves', async () => {
      const h = bearer(tokens.adminA);
      const cible = await http()
        .post('/classes')
        .set(...h)
        .send({ nom: '5A-2026', niveauId: a.niveauId, anneeScolaire: '2026-2027' });
      expect(cible.status).toBe(201);
      const res = await http()
        .post('/annee/passage')
        .set(...h)
        .send({
          anneeSource: '2025-2026',
          anneeCible: '2026-2027',
          correspondances: [{ classeSourceId: a.classeId, classeCibleId: cible.body.id }],
        });
      expect(res.status).toBe(201);
      expect(res.body.elevesReaffectes).toBeGreaterThanOrEqual(1);
      const source = await prisma.classe.findUniqueOrThrow({ where: { id: a.classeId } });
      expect(source.archivee).toBe(true);
      const active = await prisma.inscription.findFirst({
        where: { eleveId: a.student.id, classeId: cible.body.id, active: true },
      });
      expect(active).not.toBeNull();
      const old = await prisma.inscription.findFirstOrThrow({
        where: { eleveId: a.student.id, classeId: a.classeId },
      });
      expect(old.active).toBe(false);
      // Une classe de B ne peut pas servir de cible.
      const bad = await http()
        .post('/annee/passage')
        .set(...h)
        .send({
          anneeSource: '2025-2026',
          anneeCible: '2026-2027',
          correspondances: [{ classeSourceId: a.classeId, classeCibleId: b.classeId }],
        });
      expect([400, 404]).toContain(bad.status);
    });
  });
});
