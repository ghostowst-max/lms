import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { AuthUser } from '../src/common/auth-user';
import { TracesService } from '../src/exercices/traces.service';
import { bearer, createApp, createTenant, login, prisma, resetDb, Tenant } from './helpers';

type Diff = 'FACILE' | 'MOYEN' | 'DIFFICILE';

describe('parcours adaptatif', () => {
  let app: INestApplication;
  let traces: TracesService;
  let t: Tenant;
  let eleve: AuthUser;
  let tokenEleve: string;
  let tokenProf: string;
  let tokenAutreProf: string;

  // Référentiel : Calcul littéral (N-2) <- Calcul algébrique (N-1) <- Fonctions (niveau courant).
  let cLit: string;
  let cAlg: string;
  let cFonc: string;
  let coursA: string;
  let coursB: string;
  let leconA: string;
  let leconB: string;
  let leconAncienne: string;
  let leconHorsSujet: string;
  const versions = new Map<string, string>();
  const embarques: string[] = [];

  async function exercice(
    titre: string,
    difficulte: Diff,
    competenceIds: string[],
  ): Promise<string> {
    const ex = await prisma.exercice.create({
      data: {
        etablissementId: t.etabId,
        auteurId: t.teacher.id,
        matiereId: t.matiereId,
        niveauId: t.niveauId,
        titre,
        type: 'QCM_UNIQUE',
        difficulte,
        statut: 'PUBLIE',
        entrainement: false,
        competences: { create: competenceIds.map((competenceId) => ({ competenceId })) },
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
    versions.set(ex.id, v.id);
    return ex.id;
  }

  async function lecon(
    coursId: string,
    titre: string,
    competenceIds: string[],
    exerciceIds: string[] = [],
  ) {
    const module = await prisma.module.create({
      data: { etablissementId: t.etabId, coursId, titre: 'S', ordre: 0 },
    });
    const chap = await prisma.chapitre.create({
      data: { etablissementId: t.etabId, coursId, moduleId: module.id, titre: 'C', ordre: 0 },
    });
    const contenu = {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: titre }] }],
    };
    const l = await prisma.lecon.create({
      data: {
        etablissementId: t.etabId,
        coursId,
        chapitreId: chap.id,
        titre,
        ordre: 0,
        brouillon: contenu,
      },
    });
    const v = await prisma.leconVersion.create({
      data: {
        etablissementId: t.etabId,
        leconId: l.id,
        numero: 1,
        contenu,
        libelle: 'Publication',
        auteurId: t.teacher.id,
      },
    });
    await prisma.lecon.update({ where: { id: l.id }, data: { versionPublieeId: v.id } });
    for (const competenceId of competenceIds)
      await prisma.leconCompetence.create({ data: { leconId: l.id, competenceId } });
    for (const exerciceId of exerciceIds)
      await prisma.leconExercice.create({ data: { leconId: l.id, exerciceId } });
    return l.id;
  }

  async function cours(titre: string, niveauId: string, classe: boolean) {
    return (
      await prisma.cours.create({
        data: {
          etablissementId: t.etabId,
          auteurId: t.teacher.id,
          matiereId: t.matiereId,
          niveauId,
          titre,
          statut: 'PUBLIE',
          publieLe: new Date(Date.now() - 1000),
          ...(classe ? { classes: { create: [{ classeId: t.classeId }] } } : {}),
        },
      })
    ).id;
  }

  /** Une réponse, corrigée par le serveur. `juste` = bonne réponse du QCM. */
  async function repondre(exerciceId: string, juste: boolean, leconId?: string) {
    return traces.enregistrer(eleve, {
      reponseId: randomUUID(),
      exerciceId,
      exerciceVersionId: versions.get(exerciceId)!,
      reponse: { type: 'QCM_UNIQUE', choix: juste ? 'b' : 'a' },
      dureeMs: 3000,
      indicesUtilises: 0,
      repondueLe: new Date().toISOString(),
      ...(leconId ? { leconId } : {}),
    });
  }
  const echouerCoursA = async () => {
    for (const id of embarques) await repondre(id, false, leconA);
  };
  const reussirCoursA = async () => {
    for (const id of embarques) await repondre(id, true, leconA);
  };
  const lire = (token: string, leconId: string) =>
    request(app.getHttpServer())
      .get(`/lecons/${leconId}/lire`)
      .set(...bearer(token));
  const parcoursActif = () =>
    prisma.parcoursRemediation.findFirst({
      where: { eleveId: t.student.id, competenceId: cFonc, statut: 'EN_COURS' },
      include: { etapes: { orderBy: { ordre: 'asc' } } },
    });

  beforeAll(async () => {
    app = await createApp();
    traces = app.get(TracesService);
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await resetDb();
    versions.clear();
    embarques.length = 0;
    t = await createTenant('p');
    eleve = { id: t.student.id, etablissementId: t.etabId, role: 'ELEVE', scope: 'full' };
    const n2 = await prisma.niveau.create({
      data: { etablissementId: t.etabId, nom: 'N-2', ordre: -2 },
    });
    const n1 = await prisma.niveau.create({
      data: { etablissementId: t.etabId, nom: 'N-1', ordre: -1 },
    });
    const comp = async (niveauId: string, code: string, libelle: string) =>
      (
        await prisma.competence.create({
          data: { etablissementId: t.etabId, matiereId: t.matiereId, niveauId, code, libelle },
        })
      ).id;
    cLit = await comp(n2.id, 'LIT', 'Calcul littéral');
    cAlg = await comp(n1.id, 'ALG', 'Calcul algébrique');
    cFonc = await comp(t.niveauId, 'FONC', 'Fonctions');
    await prisma.competencePrerequis.createMany({
      data: [
        { etablissementId: t.etabId, competenceId: cFonc, prerequisId: cAlg },
        { etablissementId: t.etabId, competenceId: cAlg, prerequisId: cLit },
      ],
    });

    // Ressources de remédiation : anciens cours (non destinés à la classe de l'élève).
    const ancien = await cours('Maths N-2', n2.id, false);
    leconAncienne = await lecon(ancien, 'Révisions de calcul littéral', [cLit]);
    const horsSujet = await cours('Géométrie N-2', n2.id, false);
    leconHorsSujet = await lecon(horsSujet, 'Triangles', []);
    for (const [d, n] of [
      ['FACILE', 4],
      ['MOYEN', 4],
      ['DIFFICILE', 3],
    ] as [Diff, number][])
      for (let i = 1; i <= n; i++) await exercice(`Fonctions ${d} ${i}`, d, [cFonc]);
    await exercice('Algèbre facile', 'FACILE', [cAlg]);
    await exercice('Littéral facile', 'FACILE', [cLit]);

    // Cours A (classe de l'élève), exercices incrustés ; cours B verrouillé tant que A n'est pas maîtrisé.
    for (const d of ['FACILE', 'MOYEN', 'DIFFICILE'] as Diff[])
      embarques.push(await exercice(`Cours A ${d}`, d, [cFonc]));
    coursA = await cours('Cours A', t.niveauId, true);
    leconA = await lecon(coursA, 'Leçon A', [cFonc], embarques);
    await prisma.coursCompetence.create({
      data: {
        etablissementId: t.etabId,
        coursId: coursA,
        competenceId: cFonc,
        indispensable: true,
      },
    });
    coursB = await cours('Cours B', t.niveauId, true);
    leconB = await lecon(coursB, 'Leçon B', []);
    await prisma.coursPrerequis.create({
      data: { etablissementId: t.etabId, coursId: coursB, prerequisId: coursA },
    });

    tokenEleve = await login(app, t.student.email, false);
    tokenProf = await login(app, t.teacher.email, true);
    tokenAutreProf = await login(app, t.otherTeacher.email, true);
  });

  it('test 1 : 40 % → cours suivant verrouillé et remédiation proposée', async () => {
    // 2 réponses justes sur 5 = 40 % sur la compétence (puis la 3e série de réponses fausses).
    await repondre(embarques[0]!, true, leconA);
    await repondre(embarques[1]!, false, leconA);
    await repondre(embarques[2]!, false, leconA);
    const moi = await request(app.getHttpServer())
      .get('/parcours/moi')
      .set(...bearer(tokenEleve))
      .expect(200);
    const b = moi.body.cours.find((c: { id: string }) => c.id === coursB);
    expect(b.statut).toBe('VERROUILLE');
    expect(b.raisons[0].code).toBe('PREREQUIS_NON_MAITRISE');
    expect(moi.body.lacunes.map((l: { competenceId: string }) => l.competenceId)).toContain(cFonc);
    const p = await parcoursActif();
    expect(p).not.toBeNull();
    expect(p!.etapes.some((e) => e.type === 'EVALUATION')).toBe(true);
    // Chaque étape explique pourquoi elle est proposée.
    expect(p!.etapes.every((e) => e.raison.length > 10)).toBe(true);
  });

  it('test 2 : 65 % après remédiation → toujours verrouillé, nouvelle remédiation, exercices différents', async () => {
    await echouerCoursA();
    const p1 = (await parcoursActif())!;
    const evals = p1.etapes.filter((e) => e.type === 'EVALUATION');
    expect(evals).toHaveLength(3);
    // Entraînement fait, puis évaluation : 2 justes sur 3 (≈ 67 %, sous le seuil de 70 %).
    for (const e of p1.etapes.filter((x) => x.type === 'EXERCICE'))
      await repondre(e.exerciceId!, true);
    await repondre(evals[0]!.exerciceId!, true);
    await repondre(evals[1]!.exerciceId!, true);
    await repondre(evals[2]!.exerciceId!, false);
    const apres = await prisma.parcoursRemediation.findUniqueOrThrow({ where: { id: p1.id } });
    expect(apres.statut).toBe('ECHOUEE');
    const p2 = await parcoursActif();
    expect(p2).not.toBeNull();
    expect(p2!.tentative).toBe(2);
    const avant = new Set(p1.etapes.flatMap((e) => (e.exerciceId ? [e.exerciceId] : [])));
    const eval2 = p2!.etapes.filter((e) => e.type === 'EVALUATION');
    expect(eval2.some((e) => !avant.has(e.exerciceId!))).toBe(true);
    await lire(tokenEleve, leconB).expect(403);
  });

  it('test 3 : 85 % + compétence indispensable maîtrisée → cours suivant débloqué (et journalisé)', async () => {
    await echouerCoursA();
    await request(app.getHttpServer())
      .get('/parcours/moi')
      .set(...bearer(tokenEleve))
      .expect(200);
    await lire(tokenEleve, leconB).expect(403);
    await reussirCoursA();
    await reussirCoursA();
    await reussirCoursA();
    const moi = await request(app.getHttpServer())
      .get('/parcours/moi')
      .set(...bearer(tokenEleve))
      .expect(200);
    expect(moi.body.cours.find((c: { id: string }) => c.id === coursB).statut).not.toBe(
      'VERROUILLE',
    );
    await lire(tokenEleve, leconB).expect(200);
    const types = (
      await prisma.deblocageCours.findMany({
        where: { eleveId: t.student.id, coursId: coursB },
        orderBy: { createdAt: 'asc' },
      })
    ).map((d) => d.type);
    expect(types).toEqual(['VERROUILLAGE_AUTO', 'DEBLOCAGE_AUTO']);
  });

  it('test 3 bis : bon score mais compétence indispensable à renforcer → reste verrouillé, raison précise', async () => {
    // Le cours A exige aussi « Calcul algébrique », jamais évalué.
    await prisma.coursCompetence.create({
      data: { etablissementId: t.etabId, coursId: coursA, competenceId: cAlg, indispensable: true },
    });
    await reussirCoursA();
    const moi = await request(app.getHttpServer())
      .get('/parcours/moi')
      .set(...bearer(tokenEleve))
      .expect(200);
    const b = moi.body.cours.find((c: { id: string }) => c.id === coursB);
    expect(b.statut).toBe('VERROUILLE');
    expect(JSON.stringify(b.raisons)).toContain('COMPETENCE_NON_MAITRISEE');
    expect(JSON.stringify(b.raisons)).toContain('Calcul algébrique');
  });

  it('test 4 : lacune sur une compétence étudiée deux niveaux plus tôt → anciens cours retrouvés', async () => {
    await echouerCoursA();
    const p = (await parcoursActif())!;
    const lecons = p.etapes.filter((e) => e.type === 'COURS').map((e) => e.leconId);
    expect(lecons).toContain(leconAncienne);
    expect(lecons).not.toContain(leconHorsSujet);
    const ancienne = p.etapes.find((e) => e.leconId === leconAncienne)!;
    expect(ancienne.raison).toContain('prérequis');
    // Les exercices de la compétence visée sont classés du facile au difficile.
    const ordre = p.etapes
      .filter((e) => e.type === 'EXERCICE' && e.competenceId === cFonc)
      .map((e) => e.difficulte);
    expect(ordre).toEqual(
      [...ordre].sort(
        (a, b) =>
          ['FACILE', 'MOYEN', 'DIFFICILE'].indexOf(a!) -
          ['FACILE', 'MOYEN', 'DIFFICILE'].indexOf(b!),
      ),
    );
    // L'ancien cours s'ouvre alors que l'élève n'y est pas inscrit ; une leçon hors sujet reste fermée.
    await lire(tokenEleve, leconAncienne).expect(200);
    await lire(tokenEleve, leconHorsSujet).expect(404);
  });

  it('test 5 : échec d’une révision espacée → maîtrise réévaluée et nouvelle remédiation', async () => {
    await reussirCoursA(); // compétence maîtrisée : pas de remédiation en cours
    expect(await parcoursActif()).toBeNull();
    const ex = embarques[0]!;
    const rev = await prisma.revisionEspacee.create({
      data: {
        etablissementId: t.etabId,
        eleveId: t.student.id,
        competenceId: cFonc,
        exerciceId: ex,
        rang: 0,
        delaiJours: 2,
        dueLe: new Date(Date.now() - 3600_000),
      },
    });
    await repondre(ex, false); // accès autorisé par la révision échue
    const apres = await prisma.revisionEspacee.findUniqueOrThrow({ where: { id: rev.id } });
    expect(apres.statut).toBe('ECHOUEE');
    const p = await parcoursActif();
    expect(p?.motif).toBe('REVISION_ECHOUEE');
  });

  it('révision espacée réussie : le rang suivant est programmé (J+7 après J+2)', async () => {
    await reussirCoursA();
    const ex = embarques[1]!;
    await prisma.revisionEspacee.create({
      data: {
        etablissementId: t.etabId,
        eleveId: t.student.id,
        competenceId: cFonc,
        exerciceId: ex,
        rang: 0,
        delaiJours: 2,
        dueLe: new Date(Date.now() - 1000),
      },
    });
    await repondre(ex, true);
    const suivante = await prisma.revisionEspacee.findFirst({
      where: { eleveId: t.student.id, statut: 'A_FAIRE' },
    });
    expect(suivante?.rang).toBe(1);
    expect(suivante?.delaiJours).toBe(5); // 7 - 2 : le rappel tombe à J+7 de la maîtrise initiale
  });

  it('une révision pas encore échue n’est pas accessible', async () => {
    const ex = await exercice('Révision future', 'FACILE', [cFonc]);
    await prisma.revisionEspacee.create({
      data: {
        etablissementId: t.etabId,
        eleveId: t.student.id,
        competenceId: cFonc,
        exerciceId: ex,
        rang: 0,
        delaiJours: 2,
        dueLe: new Date(Date.now() + 86_400_000),
      },
    });
    await expect(repondre(ex, true)).rejects.toThrow();
  });

  it('test 6 : déblocage manuel par l’enseignant, justifié et historisé', async () => {
    await echouerCoursA();
    await lire(tokenEleve, leconB).expect(403);
    const url = `/parcours/cours/${coursB}/eleves/${t.student.id}/deblocage`;
    // Justification obligatoire.
    await request(app.getHttpServer())
      .post(url)
      .set(...bearer(tokenProf))
      .send({ justification: 'ok' })
      .expect(400);
    // Un enseignant non affecté à la matière ne peut pas débloquer.
    await request(app.getHttpServer())
      .post(url)
      .set(...bearer(tokenAutreProf))
      .send({ justification: 'Je décide ainsi, sans raison.' })
      .expect(403);
    // L'élève lui-même ne le peut pas.
    await request(app.getHttpServer())
      .post(url)
      .set(...bearer(tokenEleve))
      .send({ justification: 'Je me débloque moi-même.' })
      .expect(403);
    await request(app.getHttpServer())
      .post(url)
      .set(...bearer(tokenProf))
      .send({ justification: 'Maîtrise constatée à l’oral en classe.' })
      .expect(204);
    await lire(tokenEleve, leconB).expect(200);
    const h = await prisma.deblocageCours.findFirstOrThrow({
      where: { coursId: coursB, type: 'DEBLOCAGE_MANUEL' },
    });
    expect(h).toMatchObject({ auteurId: t.teacher.id, eleveId: t.student.id });
    expect(h.justification).toContain('oral');
    // L'historique est en ajout seul (trigger SQL).
    await expect(
      prisma.deblocageCours.update({ where: { id: h.id }, data: { justification: 'falsifiée' } }),
    ).rejects.toThrow();
    await expect(prisma.deblocageCours.delete({ where: { id: h.id } })).rejects.toThrow();
    // L'enseignant peut aussi reverrouiller (révocation tracée).
    await request(app.getHttpServer())
      .post(`/parcours/cours/${coursB}/eleves/${t.student.id}/revocation`)
      .set(...bearer(tokenProf))
      .send({ justification: 'Déblocage accordé par erreur.' })
      .expect(204);
    await lire(tokenEleve, leconB).expect(403);
  });

  it('test 7 : accès direct par URL à un cours verrouillé → refusé par le serveur', async () => {
    await echouerCoursA();
    const r = await lire(tokenEleve, leconB).expect(403);
    expect(r.body.code ?? r.body.message?.code).toBeDefined();
    const arbre = await request(app.getHttpServer())
      .get(`/cours/${coursB}/lecture`)
      .set(...bearer(tokenEleve));
    expect(arbre.status).toBe(403);
    await request(app.getHttpServer())
      .put(`/lecons/${leconB}/progression`)
      .set(...bearer(tokenEleve))
      .send({ position: 1, termine: true, tempsSec: 10 })
      .expect(403);
    // Aucune progression n'a été enregistrée.
    expect(await prisma.progressionLecture.count({ where: { leconId: leconB } })).toBe(0);
  });

  it('test 8 : un score ou un résultat envoyé par le navigateur est ignoré', async () => {
    const res = await request(app.getHttpServer())
      .post('/traces')
      .set(...bearer(tokenEleve))
      .send({
        reponseId: randomUUID(),
        exerciceId: embarques[0],
        exerciceVersionId: versions.get(embarques[0]!),
        leconId: leconA,
        reponse: { type: 'QCM_UNIQUE', choix: 'a' }, // mauvaise réponse
        dureeMs: 3000,
        indicesUtilises: 0,
        repondueLe: new Date().toISOString(),
        score: 1,
        resultat: 'CORRECT',
        resultatCorrection: { statut: 'CORRECT', score: 1 },
        tauxMaitrise: 1,
        deblocage: true,
      });
    expect(res.status).toBeLessThan(300);
    expect(res.body.resultat).toMatchObject({ statut: 'INCORRECT', score: 0 });
    const trace = await prisma.traceApprentissage.findFirstOrThrow({
      where: { eleveId: t.student.id },
    });
    expect(trace).toMatchObject({ resultat: 'INCORRECT', score: 0 });
    await lire(tokenEleve, leconB).expect(403);
  });

  it('un élève ne peut ni démarrer une remédiation sans lacune ni lire le tableau de bord', async () => {
    await request(app.getHttpServer())
      .post('/parcours/moi/remediations')
      .set(...bearer(tokenEleve))
      .send({ competenceId: cFonc })
      .expect(409);
    await request(app.getHttpServer())
      .get(`/parcours/classes/${t.classeId}`)
      .set(...bearer(tokenEleve))
      .expect(403);
  });

  it('tableau de bord enseignant, rapport, réglages et prérequis', async () => {
    await echouerCoursA();
    const classe = await request(app.getHttpServer())
      .get(`/parcours/classes/${t.classeId}`)
      .set(...bearer(tokenProf))
      .expect(200);
    expect(classe.body.eleves[0]).toMatchObject({
      lacunes: 1,
      remediationsActives: 1,
      coursVerrouilles: 1,
      enDifficulte: true,
    });
    expect(classe.body.competencesFaibles[0].libelle).toBe('Fonctions');
    const rapport = await request(app.getHttpServer())
      .get(`/parcours/classes/${t.classeId}/eleves/${t.student.id}/rapport`)
      .set(...bearer(tokenProf))
      .expect(200);
    expect(rapport.body.competencesNonMaitrisees).toHaveLength(1);
    expect(rapport.body.prochaines.map((p: { libelle: string }) => p.libelle)).toEqual(
      expect.arrayContaining(['Fonctions', 'Calcul algébrique']),
    );
    // Seuil modifiable (tracé dans le journal d'audit), délais croissants obligatoires.
    await request(app.getHttpServer())
      .put('/parcours/reglages')
      .set(...bearer(tokenProf))
      .send({ seuilMaitrise: 0.8, delaisRevisionJours: [3, 10, 20, 40], reponsesMin: 3 })
      .expect(200);
    await request(app.getHttpServer())
      .put('/parcours/reglages')
      .set(...bearer(tokenProf))
      .send({ seuilMaitrise: 0.8, delaisRevisionJours: [10, 3], reponsesMin: 3 })
      .expect(400);
    expect(await prisma.journalAudit.count({ where: { action: 'PARCOURS_REGLAGES' } })).toBe(1);
    // Une boucle de prérequis est refusée.
    await request(app.getHttpServer())
      .put(`/parcours/competences/${cLit}/prerequis`)
      .set(...bearer(tokenProf))
      .send({ prerequisIds: [cFonc] })
      .expect(409);
    // Un autre enseignant (matière non affectée) ne voit pas la classe.
    await request(app.getHttpServer())
      .get(`/parcours/classes/${t.classeId}`)
      .set(...bearer(tokenAutreProf))
      .expect(404);
  });

  it('isolation : un autre établissement ne voit rien', async () => {
    const autre = await createTenant('q');
    const token = await login(app, autre.teacher.email, true);
    await request(app.getHttpServer())
      .get(`/parcours/classes/${t.classeId}`)
      .set(...bearer(token))
      .expect(404);
    await request(app.getHttpServer())
      .post(`/parcours/cours/${coursB}/eleves/${t.student.id}/deblocage`)
      .set(...bearer(token))
      .send({ justification: 'Tentative inter-établissements.' })
      .expect(404);
  });
});
