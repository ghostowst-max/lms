import { HttpException, HttpStatus, INestApplication } from '@nestjs/common';
import { AuthUser } from '../src/common/auth-user';
import { IaService } from '../src/ia/ia.service';
import { LiensAutoService } from '../src/parcours/liens-auto.service';
import { createApp, createTenant, prisma, resetDb, Tenant } from './helpers';

describe('liens automatiques (exercice → compétence, prérequis)', () => {
  let app: INestApplication;
  let liens: LiensAutoService;
  let t: Tenant;
  let user: AuthUser;
  let niveauBas: string;
  let appeler: jest.SpyInstance;

  const competence = (niveauId: string, code: string, libelle: string) =>
    prisma.competence.create({
      data: { etablissementId: t.etabId, matiereId: t.matiereId, niveauId, code, libelle },
    });

  const exercice = async (titre: string, enonce: string) => {
    const ex = await prisma.exercice.create({
      data: {
        etablissementId: t.etabId,
        auteurId: t.teacher.id,
        matiereId: t.matiereId,
        niveauId: t.niveauId,
        titre,
        type: 'QCM_UNIQUE',
        statut: 'PUBLIE',
        entrainement: true,
      },
    });
    await prisma.exerciceVersion.create({
      data: {
        etablissementId: t.etabId,
        exerciceId: ex.id,
        numero: 1,
        enonce,
        contenu: {
          type: 'QCM_UNIQUE',
          options: [
            { id: 'a', texte: 'A' },
            { id: 'b', texte: 'B' },
          ],
          bonne: 'b',
        },
      },
    });
    return ex.id;
  };

  beforeAll(async () => {
    app = await createApp();
    liens = app.get(LiensAutoService);
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });
  afterEach(() => appeler?.mockRestore());

  beforeEach(async () => {
    await resetDb();
    t = await createTenant('lauto');
    user = { id: t.student.id, etablissementId: t.etabId, role: 'ELEVE', scope: 'full' };
    await prisma.niveau.update({ where: { id: t.niveauId }, data: { nom: '6eme test', ordre: 2 } });
    niveauBas = (
      await prisma.niveau.create({ data: { etablissementId: t.etabId, nom: 'CM2 test', ordre: 1 } })
    ).id;
    appeler = jest.spyOn(app.get(IaService), 'appeler');
  });

  it('relie un exercice par rapprochement lexical, sans appeler l’IA', async () => {
    await competence(t.niveauId, 'FRAC', 'Addition de fractions');
    await competence(t.niveauId, 'GEO', 'Aires et périmètres');
    const id = await exercice('Additionner des fractions', 'Calcule la somme de deux fractions.');
    const liees = await liens.lierExercice(user, id, true);
    expect(liees).toHaveLength(1);
    const lien = await prisma.exerciceCompetence.findFirst({ where: { exerciceId: id } });
    expect(lien?.auto).toBe(true);
    expect(appeler).not.toHaveBeenCalled();
  });

  it('demande à l’IA seulement si le lexical échoue, et ne garde que des numéros valides', async () => {
    const c = await competence(t.niveauId, 'PUIS', 'Puissances de dix');
    await competence(t.niveauId, 'GEO', 'Aires et périmètres');
    appeler.mockImplementation(
      (_u, _f, _chemin, corps: { competences: { i: number; libelle: string }[] }) => {
        const i = corps.competences.find((x) => x.libelle === 'Puissances de dix')?.i;
        return Promise.resolve({ resultat: { numeros: [i, 99], confiance: 0.9 }, usage: {} });
      },
    );
    const id = await exercice('Notation scientifique', 'Écris 3 000 sous la forme a × 10^n.');
    const liees = await liens.lierExercice(user, id, true);
    expect(liees).toHaveLength(1);
    expect(appeler).toHaveBeenCalledTimes(1);
    expect([c.id]).toContain(liees[0]);
    // Une seconde analyse ne rappelle pas l'IA (déjà relié).
    await liens.lierExercice(user, id, true);
    expect(appeler).toHaveBeenCalledTimes(1);
  });

  it('IA indisponible ou peu sûre : aucun lien inventé, aucune erreur', async () => {
    await competence(t.niveauId, 'GEO', 'Aires et périmètres');
    appeler.mockRejectedValue(
      new HttpException({ code: 'IA_INACTIVE' }, HttpStatus.SERVICE_UNAVAILABLE),
    );
    const id = await exercice('Sujet inconnu', 'Texte sans rapport.');
    expect(await liens.lierExercice(user, id, true)).toEqual([]);
    expect(await prisma.exerciceCompetence.count({ where: { exerciceId: id } })).toBe(0);
    // Pas de nouvel essai pendant 7 jours.
    await liens.lierExercice(user, id, true);
    expect(appeler).toHaveBeenCalledTimes(1);
  });

  it('un exercice déjà relié par l’enseignant n’est jamais modifié', async () => {
    const choisie = await competence(t.niveauId, 'GEO', 'Aires et périmètres');
    await competence(t.niveauId, 'FRAC', 'Addition de fractions');
    const id = await exercice('Additionner des fractions', 'Somme de fractions.');
    await prisma.exerciceCompetence.create({ data: { exerciceId: id, competenceId: choisie.id } });
    await liens.lierExercice(user, id, true);
    const l = await prisma.exerciceCompetence.findMany({ where: { exerciceId: id } });
    expect(l).toHaveLength(1);
    expect(l[0]?.auto).toBe(false);
  });

  it('prérequis : niveau strictement antérieur seulement, sans boucle', async () => {
    const bas = await competence(niveauBas, 'ALG1', 'Calcul algébrique de base');
    const haut = await competence(t.niveauId, 'ALG2', 'Calcul algébrique');
    appeler.mockResolvedValue({
      resultat: {
        liens: [
          { competence: 2, prerequis: 1 },
          { competence: 1, prerequis: 2 },
        ],
      },
      usage: {},
    });
    const n = await liens.deduirePrerequis(user, t.matiereId, true);
    expect(n).toBeGreaterThanOrEqual(1);
    const l = await prisma.competencePrerequis.findMany({});
    expect(l.every((x) => x.auto)).toBe(true);
    expect(l.some((x) => x.competenceId === haut.id && x.prerequisId === bas.id)).toBe(true);
    expect(l.some((x) => x.competenceId === bas.id)).toBe(false);
  });
});
