import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { bearer, createApp, createTenant, login, prisma, resetDb, Tenant } from './helpers';

const HTML =
  '<!DOCTYPE html><html><head><title>Jeu</title></head><body><script>1</script></body></html>';

describe("Let's play : jeux HTML rattaches a un cours", () => {
  let app: INestApplication;
  let a: Tenant;
  let b: Tenant;
  let tok: Record<'teacher' | 'teacher2' | 'student' | 'studentOther' | 'teacherB', string>;
  let coursId: string;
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
    tok = {
      teacher: await login(app, a.teacher.email, true),
      teacher2: await login(app, a.otherTeacher.email, true),
      student: await login(app, a.student.email, false),
      studentOther: await login(app, 'autre@etab-a.test', false),
      teacherB: await login(app, b.teacher.email, true),
    };
    const c = await post('/cours', tok.teacher, {
      titre: "Let's play",
      matiereId: a.matiereId,
      niveauId: a.niveauId,
    });
    expect(c.status).toBe(201);
    coursId = c.body.id as string;
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it("l'auteur ajoute un jeu ; le contenu doit etre une page HTML", async () => {
    expect(
      (await post(`/cours/${coursId}/jeux`, tok.teacher, { titre: 'X', html: 'pas du html' }))
        .status,
    ).toBe(400);
    const r = await post(`/cours/${coursId}/jeux`, tok.teacher, {
      titre: 'La Chenille',
      description: 'Alphabet',
      html: HTML,
    });
    expect(r.status).toBe(201);
    const liste = await get(`/cours/${coursId}/jeux`, tok.teacher);
    expect(liste.body).toEqual([{ id: r.body.id, titre: 'La Chenille', description: 'Alphabet' }]);
    expect((await get(`/jeux/${r.body.id}`, tok.teacher)).body.html).toBe(HTML);
  });

  it('cache les jeux aux autres enseignants, aux autres etablissements et aux eleves avant publication', async () => {
    const [jeu] = (await get(`/cours/${coursId}/jeux`, tok.teacher)).body as { id: string }[];
    expect(jeu).toBeDefined();
    for (const t of [tok.teacher2, tok.teacherB, tok.student]) {
      expect((await get(`/cours/${coursId}/jeux`, t)).status).toBe(404);
      expect((await get(`/jeux/${jeu?.id}`, t)).status).toBe(404);
    }
    expect(
      (await post(`/cours/${coursId}/jeux`, tok.teacher2, { titre: 'Y', html: HTML })).status,
    ).toBe(404);
  });

  it('les eleves des classes ciblees jouent une fois le cours publie, pas les autres', async () => {
    await prisma.cours.update({
      where: { id: coursId },
      data: {
        statut: 'PUBLIE',
        publieLe: new Date(),
        classes: { create: { classeId: a.classeId } },
      },
    });
    const liste = await get(`/cours/${coursId}/jeux`, tok.student);
    expect(liste.status).toBe(200);
    const id = (liste.body as { id: string }[])[0]?.id;
    expect((await get(`/jeux/${id}`, tok.student)).body.titre).toBe('La Chenille');
    expect((await get(`/jeux/${id}`, tok.studentOther)).status).toBe(404);
    // un eleve ne peut ni ajouter ni supprimer
    expect(
      (await post(`/cours/${coursId}/jeux`, tok.student, { titre: 'Z', html: HTML })).status,
    ).toBe(403);
    expect(
      (
        await http()
          .delete(`/jeux/${id}`)
          .set(...bearer(tok.student))
      ).status,
    ).toBe(403);
  });

  it('la suppression est douce et retire le jeu de la liste', async () => {
    const [jeu] = (await get(`/cours/${coursId}/jeux`, tok.teacher)).body as { id: string }[];
    expect(
      (
        await http()
          .delete(`/jeux/${jeu?.id}`)
          .set(...bearer(tok.teacher))
      ).status,
    ).toBe(204);
    expect((await get(`/cours/${coursId}/jeux`, tok.student)).body).toEqual([]);
    expect((await get(`/jeux/${jeu?.id}`, tok.student)).status).toBe(404);
    const ligne = await prisma.jeu.findUniqueOrThrow({ where: { id: jeu?.id ?? '' } });
    expect(ligne.deletedAt).not.toBeNull();
  });
});
