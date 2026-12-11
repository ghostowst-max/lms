import { HttpException, HttpStatus, INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { AuthUser } from '../src/common/auth-user';
import { TracesService } from '../src/exercices/traces.service';
import { IaService } from '../src/ia/ia.service';
import { bearer, createApp, createTenant, login, prisma, resetDb, Tenant } from './helpers';

const q = (enonce: string, difficulte: 'FACILE' | 'MOYEN' | 'DIFFICILE', extra = {}) => ({
  enonce,
  options: ['5', '4', '6', '7'],
  bonne: 0,
  explication: 'Correction détaillée.',
  difficulte,
  notions: ['addition'],
  ...extra,
});

/** Sortie « modèle » conforme au schéma du service IA. */
const sortie = (surcharge: Record<string, unknown> = {}) => ({
  resultat: {
    explication: {
      definition: 'Définition.',
      explication_simple: 'Explication simple.',
      methode: ['Étape 1'],
      exemples: [{ enonce: 'Ex', solution: 'Sol' }],
      erreurs_frequentes: ['Oublier une étape'],
      resume: 'Résumé.',
    },
    exercices: [
      q('Ex F1', 'FACILE'),
      q('Ex F2', 'FACILE'),
      q('Ex M1', 'MOYEN'),
      q('Ex M2', 'MOYEN'),
      q('Ex D1', 'DIFFICILE'),
      q('Ex D2', 'DIFFICILE'),
    ],
    evaluation: [q('Eval 1', 'MOYEN'), q('Eval 2', 'MOYEN'), q('Eval 3', 'DIFFICILE')],
    prerequis_a_reviser: [],
    hors_programme: false,
    incertitudes: ['Vérifier la notation utilisée en classe.'],
    ...surcharge,
  },
  usage: { modele: 'gemini-test' },
});

describe('assistant pédagogique intelligent (IA)', () => {
  let app: INestApplication;
  let traces: TracesService;
  let t: Tenant;
  let eleve: AuthUser;
  let tokenEleve: string;
  let tokenProf: string;
  let comp: string;
  let appeler: jest.SpyInstance;
  const sources: string[] = [];

  async function exerciceSource(titre: string) {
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
        competences: { create: [{ competenceId: comp }] },
      },
    });
    const v = await prisma.exerciceVersion.create({
      data: {
        etablissementId: t.etabId,
        exerciceId: ex.id,
        numero: 1,
        enonce: titre,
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
    return { id: ex.id, versionId: v.id };
  }

  const repondreSource = async () => {
    for (const s of sources) {
      const [id, versionId] = s.split('|');
      await traces.enregistrer(eleve, {
        reponseId: randomUUID(),
        exerciceId: id!,
        exerciceVersionId: versionId!,
        reponse: { type: 'QCM_UNIQUE', choix: 'a' },
        dureeMs: 2000,
        indicesUtilises: 0,
        repondueLe: new Date().toISOString(),
      });
    }
  };

  const generer = () =>
    request(app.getHttpServer())
      .post('/parcours/ia/moi/remediations')
      .set(...bearer(tokenEleve))
      .send({ competenceId: comp });

  beforeAll(async () => {
    app = await createApp();
    traces = app.get(TracesService);
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });
  afterEach(() => appeler?.mockRestore());

  beforeEach(async () => {
    await resetDb();
    sources.length = 0;
    t = await createTenant('pia');
    await prisma.niveau.update({ where: { id: t.niveauId }, data: { nom: '5eme' } });
    eleve = { id: t.student.id, etablissementId: t.etabId, role: 'ELEVE', scope: 'full' };
    comp = (
      await prisma.competence.create({
        data: {
          etablissementId: t.etabId,
          matiereId: t.matiereId,
          niveauId: t.niveauId,
          code: 'CALC',
          libelle: 'Calcul algébrique',
        },
      })
    ).id;
    // Trois mauvaises réponses : la lacune existe, mais aucune ressource de remédiation n'est liée.
    for (const n of [1, 2, 3]) {
      const s = await exerciceSource(`Source ${n}`);
      sources.push(`${s.id}|${s.versionId}`);
    }
    await repondreSource();
    tokenEleve = await login(app, t.student.email, false);
    tokenProf = await login(app, t.teacher.email, true);
    appeler = jest.spyOn(app.get(IaService), 'appeler').mockResolvedValue(sortie() as never);
  });

  it('alerte de lacune : renvoyée avec la réponse fausse, sans rien créer', async () => {
    const avant = await prisma.ressourceGeneree.count();
    const [id, versionId] = sources[0]!.split('|');
    const res = await request(app.getHttpServer())
      .post('/traces')
      .set(...bearer(tokenEleve))
      .send({
        reponseId: randomUUID(),
        exerciceId: id,
        exerciceVersionId: versionId,
        reponse: { type: 'QCM_UNIQUE', choix: 'a' },
        dureeMs: 1000,
        indicesUtilises: 0,
        repondueLe: new Date().toISOString(),
      })
      .expect(201);
    expect(res.body.resultat.statut).toBe('INCORRECT');
    expect(res.body.alerteLacune.competenceId).toBe(comp);
    expect(res.body.alerteLacune.competence).toBe('Calcul algébrique');
    expect(res.body.alerteLacune.ressourceId).toBeNull();
    expect(await prisma.ressourceGeneree.count()).toBe(avant);
    // Bonne réponse : pas d'alerte.
    const ok = await request(app.getHttpServer())
      .post('/traces')
      .set(...bearer(tokenEleve))
      .send({
        reponseId: randomUUID(),
        exerciceId: id,
        exerciceVersionId: versionId,
        reponse: { type: 'QCM_UNIQUE', choix: 'b' },
        dureeMs: 1000,
        indicesUtilises: 0,
        repondueLe: new Date().toISOString(),
      })
      .expect(201);
    expect(ok.body.alerteLacune).toBeNull();
  });

  it('génère une remédiation individuelle : ressource complémentaire liée à la compétence et au parcours', async () => {
    const res = await generer().expect(200);
    expect(res.body.reutilisee).toBe(false);
    const r = res.body.ressource;
    expect(r.origine).toBe('IA');
    expect(r.statut).toBe('PERSONNELLE');
    expect(r.exercices).toHaveLength(6);
    expect(r.evaluation).toHaveLength(3);
    expect(r.incertitudes).toHaveLength(1);
    // Jamais de bonne réponse côté élève.
    expect(JSON.stringify(r)).not.toContain('"bonne"');

    // Le contexte envoyé au modèle est pédagogique : aucune identité de l'élève.
    const envoye = JSON.stringify(appeler.mock.calls[0]![3]);
    expect(envoye).toContain('Calcul algébrique');
    expect(envoye).not.toContain(t.student.email);
    expect(envoye).not.toContain(t.student.id);

    // Exercices marqués « générés », liés à la compétence, hors banque des enseignants.
    const gen = await prisma.exercice.findMany({
      where: { genere: true },
      include: { competences: true },
    });
    expect(gen).toHaveLength(9);
    expect(gen.every((e) => e.competences[0]?.competenceId === comp)).toBe(true);
    expect(gen.every((e) => e.tags.includes('genere-ia'))).toBe(true);
    const banque = await request(app.getHttpServer())
      .get('/exercices?limit=100')
      .set(...bearer(tokenProf))
      .expect(200);
    expect(
      banque.body.items.some((e: { titre: string }) => e.titre.startsWith('Remédiation IA')),
    ).toBe(false);

    // Parcours créé : 6 exercices + 3 évaluations ; l'élève peut jouer ces exercices (étape de parcours).
    const p = await prisma.parcoursRemediation.findFirstOrThrow({
      where: { eleveId: t.student.id, competenceId: comp, statut: 'EN_COURS' },
      include: { etapes: true },
    });
    // Les ressources existantes (3 sources) restent proposées ; l'IA ajoute 6 exercices + 3 évaluations.
    const generees = p.etapes.filter((e) => e.raison.includes('générée automatiquement'));
    expect(generees).toHaveLength(9);
    expect(generees.filter((e) => e.type === 'EVALUATION')).toHaveLength(3);
    expect(p.etapes).toHaveLength(12);
    const idEx = r.exercices[0].id;
    await request(app.getHttpServer())
      .get(`/exercices/${idEx}/jouer`)
      .set(...bearer(tokenEleve))
      .expect(200);
  });

  it('réutilise la ressource existante : un seul appel au modèle', async () => {
    await generer().expect(200);
    const encore = await generer().expect(200);
    expect(encore.body.reutilisee).toBe(true);
    expect(appeler).toHaveBeenCalledTimes(1);
    expect(await prisma.ressourceGeneree.count()).toBe(1);
  });

  it('refuse sans lacune détectée', async () => {
    await prisma.traceApprentissage.deleteMany({}).catch(() => undefined);
    const autre = await prisma.competence.create({
      data: {
        etablissementId: t.etabId,
        matiereId: t.matiereId,
        niveauId: t.niveauId,
        code: 'AUTRE',
        libelle: 'Autre compétence',
      },
    });
    await request(app.getHttpServer())
      .post('/parcours/ia/moi/remediations')
      .set(...bearer(tokenEleve))
      .send({ competenceId: autre.id })
      .expect(409);
    expect(appeler).not.toHaveBeenCalled();
  });

  it('ne publie pas un contenu hors programme (notion de niveau supérieur)', async () => {
    appeler.mockResolvedValue(
      sortie({
        explication: {
          definition: 'On utilise une intégrale.',
          explication_simple: 'Explication.',
          methode: [],
          exemples: [],
          erreurs_frequentes: [],
          resume: 'r',
        },
      }) as never,
    );
    const res = await generer().expect(422);
    expect(res.body.code).toBe('HORS_PROGRAMME');
    expect(await prisma.ressourceGeneree.count()).toBe(0);
    expect(await prisma.exercice.count({ where: { genere: true } })).toBe(0);
  });

  it('écarte une question dont le calcul est faux (vérification déterministe)', async () => {
    appeler.mockResolvedValue(
      sortie({
        exercices: [
          q('Ex F1', 'FACILE'),
          q('Ex F2', 'FACILE'),
          q('Ex M1', 'MOYEN'),
          q('Ex M2', 'MOYEN'),
          q('Ex faux', 'MOYEN', { calcul: '2+2', resultat_calcul: 5 }),
        ],
      }) as never,
    );
    const res = await generer().expect(200);
    expect(res.body.ressource.exercices).toHaveLength(4);
    const ressource = await prisma.ressourceGeneree.findFirstOrThrow();
    expect(JSON.stringify(ressource.controles)).toContain('résultat annoncé différent');
  });

  it('secours : service IA indisponible → erreur claire, moteur de règles intact', async () => {
    appeler.mockRejectedValue(
      new HttpException(
        { code: 'IA_INACTIVE', message: 'IA coupée' },
        HttpStatus.SERVICE_UNAVAILABLE,
      ),
    );
    const res = await generer().expect(503);
    expect(res.body.code).toBe('IA_INACTIVE');
    expect(await prisma.ressourceGeneree.count()).toBe(0);
    // Le moteur pédagogique continue de fonctionner sans IA.
    const moi = await request(app.getHttpServer())
      .get('/parcours/moi')
      .set(...bearer(tokenEleve))
      .expect(200);
    expect(moi.body.lacunes.map((l: { competenceId: string }) => l.competenceId)).toContain(comp);
  });

  it('les résultats des exercices générés passent par le moteur pédagogique (serveur)', async () => {
    const res = await generer().expect(200);
    const evalId = res.body.ressource.evaluation[0].id as string;
    const v = await prisma.exerciceVersion.findFirstOrThrow({ where: { exerciceId: evalId } });
    // Un score envoyé par le client est ignoré : le serveur corrige lui-même (bonne réponse = o1).
    await traces.enregistrer(eleve, {
      reponseId: randomUUID(),
      exerciceId: evalId,
      exerciceVersionId: v.id,
      reponse: { type: 'QCM_UNIQUE', choix: 'o2' },
      dureeMs: 2000,
      indicesUtilises: 0,
      repondueLe: new Date().toISOString(),
      score: 1,
    } as never);
    const trace = await prisma.traceApprentissage.findFirstOrThrow({
      where: { exerciceId: evalId },
    });
    expect(trace.score).toBe(0);
    const etape = await prisma.remediationEtape.findFirstOrThrow({ where: { exerciceId: evalId } });
    expect(etape.faitLe).not.toBeNull();
    expect(etape.score).toBe(0);
  });

  describe('mode enseignant : validation', () => {
    const generEns = () =>
      request(app.getHttpServer())
        .post('/parcours/ia/ressources')
        .set(...bearer(tokenProf))
        .send({ competenceId: comp });

    it('en attente : invisible des élèves ; validée : exercices dans la banque', async () => {
      const res = await generEns().expect(200);
      expect(res.body.statut).toBe('EN_ATTENTE');
      expect(res.body.exercices[0].bonne).toBe(0); // l'enseignant voit les réponses attendues
      const idEx = res.body.exercices[0].id as string;

      await request(app.getHttpServer())
        .get(`/exercices/${idEx}/jouer`)
        .set(...bearer(tokenEleve))
        .expect(404);
      const mes = await request(app.getHttpServer())
        .get('/parcours/ia/moi/ressources')
        .set(...bearer(tokenEleve))
        .expect(200);
      expect(mes.body).toHaveLength(0);

      await request(app.getHttpServer())
        .put(`/parcours/ia/ressources/${res.body.id}`)
        .set(...bearer(tokenProf))
        .send({ explication: { ...res.body.explication, resume: 'Résumé corrigé.' } })
        .expect(200);

      const ok = await request(app.getHttpServer())
        .post(`/parcours/ia/ressources/${res.body.id}/valider`)
        .set(...bearer(tokenProf))
        .expect(200);
      expect(ok.body.statut).toBe('VALIDEE');
      const ex = await prisma.exercice.findFirstOrThrow({ where: { id: idEx } });
      expect(ex.statut).toBe('PUBLIE');
      expect(ex.genere).toBe(false);
      expect(ex.tags).toContain('ia-validee');
      // Une ressource déjà traitée ne se revalide pas.
      await request(app.getHttpServer())
        .post(`/parcours/ia/ressources/${res.body.id}/valider`)
        .set(...bearer(tokenProf))
        .expect(409);
    });

    it('refusée : exercices archivés ; l’élève ne peut pas utiliser la route enseignant', async () => {
      const res = await generEns().expect(200);
      const ko = await request(app.getHttpServer())
        .post(`/parcours/ia/ressources/${res.body.id}/refuser`)
        .set(...bearer(tokenProf))
        .expect(200);
      expect(ko.body.statut).toBe('REFUSEE');
      expect(await prisma.exercice.count({ where: { statut: 'ARCHIVE', genere: true } })).toBe(9);
      await request(app.getHttpServer())
        .post('/parcours/ia/ressources')
        .set(...bearer(tokenEleve))
        .send({ competenceId: comp })
        .expect(403);
    });

    it('un autre établissement ne voit pas la ressource', async () => {
      const res = await generEns().expect(200);
      const autre = await createTenant('pia2');
      const tok = await login(app, autre.teacher.email, true);
      await request(app.getHttpServer())
        .post(`/parcours/ia/ressources/${res.body.id}/valider`)
        .set(...bearer(tok))
        .expect(404);
    });
  });
});
