import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { EnregistrerTraceInput } from '@lms/shared';
import { TracesService } from '../src/exercices/traces.service';
import { AuthUser } from '../src/common/auth-user';
import { createApp, createTenant, prisma, resetDb, Tenant } from './helpers';

describe('traces d apprentissage', () => {
  let app: INestApplication;
  let svc: TracesService;
  let a: Tenant;
  let b: Tenant;
  let exerciceId: string;
  let versionId: string;
  let eleve: AuthUser;

  const asEleve = (t: Tenant): AuthUser => ({
    id: t.student.id,
    etablissementId: t.etabId,
    role: 'ELEVE',
    scope: 'full',
  });
  const envoi = (over: Partial<EnregistrerTraceInput> = {}): EnregistrerTraceInput => ({
    reponseId: randomUUID(),
    exerciceId,
    exerciceVersionId: versionId,
    reponse: { type: 'QCM_UNIQUE', choix: 'b' },
    dureeMs: 4200,
    indicesUtilises: 1,
    repondueLe: new Date().toISOString(),
    ...over,
  });

  beforeAll(async () => {
    app = await createApp();
    svc = app.get(TracesService);
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });
  beforeEach(async () => {
    await resetDb();
    a = await createTenant('a');
    b = await createTenant('b');
    eleve = asEleve(a);
    const ex = await prisma.exercice.create({
      data: {
        etablissementId: a.etabId,
        auteurId: a.teacher.id,
        matiereId: a.matiereId,
        niveauId: a.niveauId,
        titre: 'Test',
        type: 'QCM_UNIQUE',
        statut: 'PUBLIE',
        entrainement: true,
      },
    });
    const v = await prisma.exerciceVersion.create({
      data: {
        etablissementId: a.etabId,
        exerciceId: ex.id,
        numero: 1,
        enonce: 'Question ?',
        contenu: {
          type: 'QCM_UNIQUE',
          options: [
            { id: 'a', texte: 'A' },
            { id: 'b', texte: 'B' },
          ],
          bonne: 'b',
        },
        explication: 'Parce que B.',
      },
    });
    exerciceId = ex.id;
    versionId = v.id;
  });

  it('enregistre et corrige cote serveur', async () => {
    const r = await svc.enregistrer(eleve, envoi());
    expect(r).toMatchObject({ doublon: false, tentative: 1, explication: 'Parce que B.' });
    expect(r.resultat.statut).toBe('CORRECT');
    const faux = await svc.enregistrer(
      eleve,
      envoi({ reponse: { type: 'QCM_UNIQUE', choix: 'a' } }),
    );
    expect(faux.resultat.statut).toBe('INCORRECT');
    expect(faux.tentative).toBe(2);
  });

  it('idempotent : le meme reponseId envoye deux fois ne cree qu une ligne', async () => {
    const dto = envoi();
    const un = await svc.enregistrer(eleve, dto);
    const deux = await svc.enregistrer(eleve, dto);
    expect(un.doublon).toBe(false);
    expect(deux).toMatchObject({ doublon: true, tentative: 1 });
    expect(deux.resultat).toEqual(un.resultat);
    expect(await prisma.traceApprentissage.count()).toBe(1);
  });

  it('idempotent sous concurrence', async () => {
    const dto = envoi();
    const res = await Promise.all([1, 2, 3, 4, 5].map(() => svc.enregistrer(eleve, dto)));
    expect(res.filter((r) => !r.doublon)).toHaveLength(1);
    expect(await prisma.traceApprentissage.count()).toBe(1);
  });

  it('le meme identifiant utilise par un autre eleve ou etablissement est refuse', async () => {
    const dto = envoi();
    await svc.enregistrer(eleve, dto);
    await expect(svc.enregistrer(asEleve(b), dto)).rejects.toMatchObject({ status: 404 });
    const autre = await prisma.utilisateur.create({
      data: {
        etablissementId: a.etabId,
        email: 'autre@a.test',
        prenom: 'x',
        nom: 'y',
        role: 'ELEVE',
        passwordHash: 'x',
      },
    });
    await expect(svc.enregistrer({ ...eleve, id: autre.id }, dto)).rejects.toMatchObject({
      status: 409,
    });
    expect(await prisma.traceApprentissage.count()).toBe(1);
  });

  it('refuse les roles non eleve, les exercices non publies et les versions etrangeres', async () => {
    await expect(
      svc.enregistrer({ ...eleve, id: a.teacher.id, role: 'ENSEIGNANT' }, envoi()),
    ).rejects.toMatchObject({ status: 403 });
    await prisma.exercice.update({ where: { id: exerciceId }, data: { statut: 'BROUILLON' } });
    await expect(svc.enregistrer(eleve, envoi())).rejects.toMatchObject({ status: 404 });
    await prisma.exercice.update({ where: { id: exerciceId }, data: { statut: 'PUBLIE' } });
    await expect(
      svc.enregistrer(eleve, envoi({ exerciceVersionId: randomUUID() })),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('respecte le nombre de tentatives maximal', async () => {
    await prisma.exerciceVersion.update({ where: { id: versionId }, data: { tentativesMax: 2 } });
    await svc.enregistrer(eleve, envoi());
    await svc.enregistrer(eleve, envoi());
    await expect(svc.enregistrer(eleve, envoi())).rejects.toMatchObject({ status: 403 });
    expect(await prisma.traceApprentissage.count()).toBe(2);
  });

  it('une trace ne peut etre ni modifiee ni supprimee (trigger SQL)', async () => {
    const dto = envoi();
    await svc.enregistrer(eleve, dto);
    await expect(
      prisma.traceApprentissage.update({ where: { id: dto.reponseId }, data: { score: 1 } }),
    ).rejects.toThrow(/ajout seul/);
    await expect(
      prisma.traceApprentissage.delete({ where: { id: dto.reponseId } }),
    ).rejects.toThrow(/ajout seul/);
    await expect(prisma.traceApprentissage.deleteMany()).rejects.toThrow(/ajout seul/);
  });
});
