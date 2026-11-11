import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { bearer, createApp, createTenant, login, prisma, resetDb, Tenant } from './helpers';

describe('Import CSV', () => {
  let app: INestApplication;
  let a: Tenant;
  let b: Tenant;
  let admin: string;
  let teacher: string;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    await resetDb();
    app = await createApp();
    a = await createTenant('imp-a');
    b = await createTenant('imp-b');
    admin = await login(app, a.admin.email, true);
    teacher = await login(app, a.teacher.email, true);
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  const upload = (path: string, token: string, csv: string) =>
    http()
      .post(path)
      .set(...bearer(token))
      .attach('fichier', Buffer.from(csv), 'import.csv');

  it('importe les lignes valides et rapporte chaque erreur avec son numero de ligne', async () => {
    const csv = [
      'email,prenom,nom,classe,mineur',
      'ok1@imp-a.test,Lea,Un,6A,oui', // ligne 2 : valide
      'pas-un-mail,Bob,Deux,6A,non', // ligne 3 : e-mail invalide
      'ok2@imp-a.test,,Trois,6A,non', // ligne 4 : prenom manquant
      'ok3@imp-a.test,Dan,Quatre,9Z,non', // ligne 5 : classe inconnue
      'ok1@imp-a.test,Eve,Cinq,6A,non', // ligne 6 : doublon
      `${a.student.email},Fay,Six,6A,non`, // ligne 7 : e-mail deja utilise
      'ok4@imp-a.test,Gil,Sept,,non', // ligne 8 : valide sans classe
    ].join('\n');
    const res = await upload('/imports/eleves', admin, csv);
    expect(res.status).toBe(201);
    expect(res.body.total).toBe(7);
    expect(res.body.crees).toBe(2);
    const lignes = res.body.erreurs.map((e: { ligne: number }) => e.ligne);
    expect(lignes).toEqual([3, 4, 5, 6, 7]);
    expect(res.body.erreurs.find((e: { ligne: number }) => e.ligne === 5).message).toContain(
      'Classe inconnue',
    );

    const lea = await prisma.utilisateur.findUniqueOrThrow({ where: { email: 'ok1@imp-a.test' } });
    expect(lea.role).toBe('ELEVE');
    expect(lea.mineur).toBe(true);
    expect(lea.etablissementId).toBe(a.etabId);
    expect(
      await prisma.inscription.count({ where: { eleveId: lea.id, classeId: a.classeId } }),
    ).toBe(1);
    expect(await prisma.utilisateur.count({ where: { email: 'ok2@imp-a.test' } })).toBe(0);
    expect(await prisma.journalAudit.count({ where: { action: 'IMPORT_ELEVES' } })).toBe(1);
  });

  it('n inscrit jamais un eleve dans une classe d un autre etablissement', async () => {
    await prisma.classe.update({ where: { id: b.classeId }, data: { nom: 'CLASSE-B-SECRETE' } });
    const res = await upload(
      '/imports/eleves',
      admin,
      'email,prenom,nom,classe\nx1@imp-a.test,Max,Un,CLASSE-B-SECRETE',
    );
    expect(res.body.crees).toBe(0);
    expect(res.body.erreurs[0].message).toContain('Classe inconnue');
  });

  it('importe des enseignants avec le point-virgule comme separateur', async () => {
    const res = await upload(
      '/imports/enseignants',
      admin,
      'email;prenom;nom\nprof9@imp-a.test;Ada;Lovelace',
    );
    expect(res.body.crees).toBe(1);
    const row = await prisma.utilisateur.findUniqueOrThrow({
      where: { email: 'prof9@imp-a.test' },
    });
    expect(row.role).toBe('ENSEIGNANT');
    expect(row.totpActive).toBe(false);
  });

  it('refuse un fichier sans les colonnes requises, un type inconnu ou l absence de fichier', async () => {
    expect((await upload('/imports/eleves', admin, 'mail,nom\na@b.test,X')).status).toBe(400);
    expect(
      (await upload('/imports/administrateurs', admin, 'email,prenom,nom\na@b.test,A,B')).status,
    ).toBe(400);
    expect(
      (
        await http()
          .post('/imports/eleves')
          .set(...bearer(admin))
      ).status,
    ).toBe(400);
  });

  it('refuse l import a un enseignant', async () => {
    expect(
      (await upload('/imports/eleves', teacher, 'email,prenom,nom\nz@imp-a.test,A,B')).status,
    ).toBe(403);
  });

  it('importe le referentiel de competences hierarchique avec rapport d erreurs', async () => {
    const csv = [
      'matiere,niveau,code,libelle,parent',
      'MATH,6eme,D1,Nombres et calculs,',
      'MATH,6eme,D1.1,Fractions,D1',
      'MATH,6eme,D1.2,Decimaux,INCONNU',
      'XXX,6eme,D2,Matiere inconnue,',
      'MATH,6eme,D1,Doublon,',
    ].join('\n');
    const res = await upload('/imports/competences', admin, csv);
    expect(res.status).toBe(201);
    expect(res.body.crees).toBe(2);
    expect(res.body.erreurs.map((e: { ligne: number }) => e.ligne)).toEqual([4, 5, 6]);
    const enfant = await prisma.competence.findFirstOrThrow({ where: { code: 'D1.1' } });
    const parent = await prisma.competence.findFirstOrThrow({ where: { code: 'D1' } });
    expect(enfant.parentId).toBe(parent.id);
    const list = await http()
      .get(`/competences?matiereId=${a.matiereId}`)
      .set(...bearer(admin));
    expect(list.body).toHaveLength(2);
  });
});
