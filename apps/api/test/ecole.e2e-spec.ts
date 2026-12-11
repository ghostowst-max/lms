import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { bearer, createApp, createTenant, login, prisma, resetDb, Tenant } from './helpers';

describe('Administration d un etablissement', () => {
  let app: INestApplication;
  let a: Tenant;
  let b: Tenant;
  let admin: string;
  let teacher: string;
  let coursA: string;
  let brouillonA: string;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    await resetDb();
    app = await createApp();
    a = await createTenant('etab-a');
    b = await createTenant('etab-b');
    admin = await login(app, a.admin.email, true);
    teacher = await login(app, a.teacher.email, true);
    const base = {
      etablissementId: a.etabId,
      auteurId: a.teacher.id,
      matiereId: a.matiereId,
      niveauId: a.niveauId,
    };
    coursA = (
      await prisma.cours.create({ data: { ...base, titre: 'Fractions', statut: 'PUBLIE' } })
    ).id;
    brouillonA = (await prisma.cours.create({ data: { ...base, titre: 'Brouillon' } })).id;
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('reserve la gestion de l etablissement a son administrateur', async () => {
    const res = await http()
      .post('/ecole/utilisateurs')
      .set(...bearer(teacher))
      .send({ role: 'ELEVE', prenom: 'X', nom: 'Y', email: 'x@etab-a.test' });
    expect(res.status).toBe(403);
  });

  it('cree un eleve inscrit dans une classe et un enseignant, avec invitation', async () => {
    const eleve = await http()
      .post('/ecole/utilisateurs')
      .set(...bearer(admin))
      .send({
        role: 'ELEVE',
        prenom: 'Ali',
        nom: 'Nouveau',
        email: 'Ali@etab-a.test',
        classeId: a.classeId,
      });
    expect(eleve.status).toBe(201);
    const u = await prisma.utilisateur.findUnique({ where: { email: 'ali@etab-a.test' } });
    expect(u?.role).toBe('ELEVE');
    expect(u?.etablissementId).toBe(a.etabId);
    expect(
      await prisma.inscription.count({ where: { eleveId: u?.id, classeId: a.classeId } }),
    ).toBe(1);
    expect(await prisma.passwordResetToken.count({ where: { utilisateurId: u?.id } })).toBe(1);

    const prof = await http()
      .post('/ecole/utilisateurs')
      .set(...bearer(admin))
      .send({ role: 'ENSEIGNANT', prenom: 'Zoe', nom: 'Prof', email: 'zoe@etab-a.test' });
    expect(prof.status).toBe(201);
    const dup = await http()
      .post('/ecole/utilisateurs')
      .set(...bearer(admin))
      .send({ role: 'ELEVE', prenom: 'Ali', nom: 'Bis', email: 'ali@etab-a.test' });
    expect(dup.status).toBe(409);
  });

  it('refuse une classe d un autre etablissement', async () => {
    expect(
      (
        await http()
          .post('/ecole/utilisateurs')
          .set(...bearer(admin))
          .send({
            role: 'ELEVE',
            prenom: 'A',
            nom: 'B',
            email: 'ab@etab-a.test',
            classeId: b.classeId,
          })
      ).status,
    ).toBe(404);
    expect(
      (
        await http()
          .get(`/ecole/classes/${b.classeId}`)
          .set(...bearer(admin))
      ).status,
    ).toBe(404);
  });

  it('affiche la classe puis retire un eleve et un enseignant, qui peut etre reaffecte', async () => {
    const d = await http()
      .get(`/ecole/classes/${a.classeId}`)
      .set(...bearer(admin));
    expect(d.status).toBe(200);
    expect(d.body.eleves.map((e: { id: string }) => e.id)).toContain(a.student.id);
    expect(d.body.affectations).toHaveLength(1);
    expect(JSON.stringify(d.body)).not.toMatch(/passwordHash/);

    expect(
      (
        await http()
          .delete(`/ecole/classes/${a.classeId}/eleves/${a.student.id}`)
          .set(...bearer(admin))
      ).status,
    ).toBe(204);
    const apres = await http()
      .get(`/ecole/classes/${a.classeId}`)
      .set(...bearer(admin));
    expect(apres.body.eleves.map((e: { id: string }) => e.id)).not.toContain(a.student.id);

    const affId = d.body.affectations[0].id as string;
    expect(
      (
        await http()
          .delete(`/ecole/affectations/${affId}`)
          .set(...bearer(admin))
      ).status,
    ).toBe(204);
    const reaff = await http()
      .post('/affectations')
      .set(...bearer(admin))
      .send({ enseignantId: a.teacher.id, classeId: a.classeId, matiereId: a.matiereId });
    expect(reaff.status).toBe(201);
  });

  it('donne des cours publies a une classe, pas des brouillons, et les eleves les voient', async () => {
    await http()
      .post('/inscriptions')
      .set(...bearer(admin))
      .send({ eleveId: a.student.id, classeId: a.classeId });
    const refus = await http()
      .put(`/ecole/classes/${a.classeId}/cours`)
      .set(...bearer(admin))
      .send({ coursIds: [brouillonA] });
    expect(refus.status).toBe(404);

    const ok = await http()
      .put(`/ecole/classes/${a.classeId}/cours`)
      .set(...bearer(admin))
      .send({ coursIds: [coursA] });
    expect(ok.status).toBe(204);
    const d = await http()
      .get(`/ecole/classes/${a.classeId}`)
      .set(...bearer(admin));
    expect(d.body.cours).toEqual([expect.objectContaining({ id: coursA, donne: true })]);

    await http()
      .put(`/ecole/classes/${a.classeId}/cours`)
      .set(...bearer(admin))
      .send({ coursIds: [] });
    expect(await prisma.coursClasse.count({ where: { classeId: a.classeId } })).toBe(0);
  });

  it('fournit stats, liste des eleves et des cours, et fixe les classes d un cours', async () => {
    const st = await http()
      .get('/ecole/stats')
      .set(...bearer(admin));
    expect(st.status).toBe(200);
    expect(st.body).toEqual(
      expect.objectContaining({
        classes: 1,
        coursPublies: 1,
        coursBrouillons: 1,
        coursArchives: 0,
        parClasse: [
          expect.objectContaining({ id: a.classeId, anneeScolaire: '2025-2026', cours: 0 }),
        ],
      }),
    );

    const el = await http()
      .get('/ecole/eleves')
      .set(...bearer(admin));
    expect(el.status).toBe(200);
    const emails = (el.body as { id: string }[]).map((e) => e.id);
    expect(emails).toContain(a.student.id);
    expect(emails).not.toContain(b.student.id);
    expect(JSON.stringify(el.body)).not.toMatch(/passwordHash/);

    const lst = await http()
      .get('/ecole/cours')
      .set(...bearer(admin));
    expect(lst.body).toHaveLength(2);

    expect(
      (
        await http()
          .put(`/ecole/cours/${brouillonA}/classes`)
          .set(...bearer(admin))
          .send({ classeIds: [a.classeId] })
      ).status,
    ).toBe(404);
    expect(
      (
        await http()
          .put(`/ecole/cours/${coursA}/classes`)
          .set(...bearer(admin))
          .send({ classeIds: [b.classeId] })
      ).status,
    ).toBe(404);
    expect(
      (
        await http()
          .put(`/ecole/cours/${coursA}/classes`)
          .set(...bearer(admin))
          .send({ classeIds: [a.classeId] })
      ).status,
    ).toBe(204);
    expect(await prisma.coursClasse.count({ where: { coursId: coursA } })).toBe(1);
    const statsApresAttribution = await http()
      .get('/ecole/stats')
      .set(...bearer(admin));
    expect(statsApresAttribution.body.parClasse).toEqual([
      expect.objectContaining({ id: a.classeId, cours: 1 }),
    ]);
    expect(
      (
        await http()
          .get('/ecole/stats')
          .set(...bearer(teacher))
      ).status,
    ).toBe(403);
  });

  it('affiche la fiche administrative avec les inscriptions, groupes et parents du meme etablissement', async () => {
    const ancienneClasse = await prisma.classe.create({
      data: {
        etablissementId: a.etabId,
        niveauId: a.niveauId,
        nom: 'Ancienne',
        anneeScolaire: '2024-2025',
        archivee: true,
      },
    });
    await prisma.inscription.create({
      data: {
        etablissementId: a.etabId,
        eleveId: a.student.id,
        classeId: ancienneClasse.id,
        active: false,
        finLe: new Date(),
      },
    });
    const groupe = await prisma.groupe.create({
      data: { etablissementId: a.etabId, classeId: a.classeId, nom: 'Atelier maths' },
    });
    await prisma.groupeMembre.create({
      data: { groupeId: groupe.id, eleveId: a.student.id },
    });
    await prisma.consentementParental.create({
      data: {
        etablissementId: a.etabId,
        eleveId: a.student.id,
        parentId: a.parent.id,
        finalite: 'Suivi scolaire',
        accorde: true,
      },
    });

    const path = `/ecole/eleves/${a.student.id}`;
    const res = await http()
      .get(path)
      .set(...bearer(admin));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id: a.student.id,
      email: a.student.email,
      actif: true,
      createdAt: expect.any(String),
      inscriptions: [
        { active: true, classe: { id: a.classeId, niveau: { nom: '6eme' } } },
        {
          active: false,
          finLe: expect.any(String),
          classe: { id: ancienneClasse.id, archivee: true },
        },
      ],
      groupes: [{ id: groupe.id, nom: 'Atelier maths', classeId: a.classeId }],
      parents: [{ id: a.parent.id, email: a.parent.email }],
      consentements: [{ parentId: a.parent.id, finalite: 'Suivi scolaire', accorde: true }],
    });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|totpSecretEnc|refreshTokens/);
    await http()
      .get(path)
      .set(...bearer(teacher))
      .expect(403);
    await http()
      .get(`/ecole/eleves/${b.student.id}`)
      .set(...bearer(admin))
      .expect(404);
    await http()
      .get(`/ecole/eleves/${a.teacher.id}`)
      .set(...bearer(admin))
      .expect(404);
  });
});
