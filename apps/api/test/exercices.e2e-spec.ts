import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { IaService } from '../src/ia/ia.service';
import { bearer, createApp, createTenant, login, prisma, resetDb, Tenant } from './helpers';

const QCM = {
  titre: 'Capitale de la France',
  difficulte: 'FACILE',
  tags: ['geo', 'europe'],
  enonce: 'Quelle est la capitale de la France ?',
  contenu: {
    type: 'QCM_UNIQUE',
    options: [
      { id: 'a', texte: 'Lyon' },
      { id: 'b', texte: 'Paris' },
    ],
    bonne: 'b',
  },
  indices: ['C’est une grande ville.', 'Elle a une tour célèbre.'],
  explication: 'Paris est la capitale.',
};

describe('exercices, devoirs et correction manuelle', () => {
  let app: INestApplication;
  let a: Tenant;
  let b: Tenant;
  let tok: Record<'teacher' | 'teacher2' | 'student' | 'parent' | 'admin' | 'teacherB', string>;
  let studentOther: { id: string; token: string };
  const http = () => request(app.getHttpServer());

  const base = (t: Tenant) => ({ matiereId: t.matiereId, niveauId: t.niveauId });
  const post = (path: string, token: string, body: object = {}) =>
    http()
      .post(path)
      .set(...bearer(token))
      .send(body);
  const get = (path: string, token: string) =>
    http()
      .get(path)
      .set(...bearer(token));

  const creerQcm = async (over: object = {}, publier = true, entrainement = false) => {
    const res = await post('/exercices', tok.teacher, { ...base(a), ...QCM, ...over });
    expect(res.status).toBe(201);
    if (publier) {
      const p = await post(`/exercices/${res.body.id}/publier`, tok.teacher, { entrainement });
      expect(p.status).toBe(200);
    }
    return res.body as { id: string; version: { id: string } };
  };
  const dans = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();

  beforeAll(async () => {
    await resetDb();
    app = await createApp();
    a = await createTenant('etab-a');
    b = await createTenant('etab-b');
    // Un nom d'eleve commencant par « = » : doit etre neutralise dans l'export CSV.
    await prisma.utilisateur.update({ where: { id: a.student.id }, data: { prenom: '=SUM(1)' } });
    // Un eleve d'une AUTRE classe du meme etablissement.
    const autreClasse = await prisma.classe.create({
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
      data: { etablissementId: a.etabId, eleveId: autre.id, classeId: autreClasse.id },
    });
    tok = {
      teacher: await login(app, a.teacher.email, true),
      teacher2: await login(app, a.otherTeacher.email, true),
      student: await login(app, a.student.email, false),
      parent: await login(app, a.parent.email, false),
      admin: await login(app, a.admin.email, true),
      teacherB: await login(app, b.teacher.email, true),
    };
    studentOther = { id: autre.id, token: await login(app, 'autre@etab-a.test', false) };
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  describe('banque d exercices', () => {
    it('contextualise la génération et ajoute l’exercice à l’unité choisie', async () => {
      const cours = await post('/cours', tok.teacher, { ...base(a), titre: 'Calcul' });
      expect(cours.status).toBe(201);
      const section = await post(`/cours/${cours.body.id}/modules`, tok.teacher, {
        titre: 'Nombres',
      });
      const sousSection = await post(`/modules/${section.body.id}/chapitres`, tok.teacher, {
        titre: 'Fractions',
      });
      const unite = await post(`/chapitres/${sousSection.body.id}/lecons`, tok.teacher, {
        titre: 'Les demis',
      });
      expect(unite.status).toBe(201);
      const leconId = unite.body.id as string;
      const paragraphe = {
        type: 'paragraph',
        content: [{ type: 'text', text: 'Un demi représente une part sur deux.' }],
      };
      const sauvegarde = await http()
        .put(`/lecons/${leconId}/contenu`)
        .set(...bearer(tok.teacher))
        .send({ revision: 1, contenu: { type: 'doc', content: [paragraphe] } });
      expect(sauvegarde.status).toBe(200);

      const proposition = {
        usage: undefined,
        resultat: {
          ...QCM,
          titre: 'Reconnaître un demi',
          enonce: 'Quelle fraction représente un demi ?',
          contenu: {
            ...QCM.contenu,
            options: [
              { id: 'a', texte: '1/3' },
              { id: 'b', texte: '1/2' },
            ],
          },
        },
      };
      const moteur = jest.spyOn(app.get(IaService), 'appeler').mockResolvedValueOnce(proposition);
      let brouillon;
      try {
        brouillon = await post('/ia/exercices', tok.teacher, {
          ...base(a),
          leconId,
          sujet: 'Les demis',
          modele: 'choix-unique',
          difficulte: 'FACILE',
          langue: 'fr',
        });
        expect(brouillon.status).toBe(200);
        expect(moteur).toHaveBeenCalledWith(
          expect.anything(),
          'GENERATION',
          '/v1/exercices',
          expect.objectContaining({
            contexte: {
              cours: 'Calcul',
              section: 'Nombres',
              sous_section: 'Fractions',
              unite: 'Les demis',
              contenu: 'Un demi représente une part sur deux.',
            },
          }),
        );
      } finally {
        moteur.mockRestore();
      }

      const cree = await post('/exercices', tok.teacher, {
        ...base(a),
        ...brouillon.body,
        leconId,
      });
      expect(cree.status).toBe(201);
      const exerciceId = cree.body.id as string;
      expect(cree.body.emplacements).toEqual([
        {
          cours: { id: cours.body.id, titre: 'Calcul' },
          section: { id: section.body.id, titre: 'Nombres' },
          sousSection: { id: sousSection.body.id, titre: 'Fractions' },
          unite: { id: leconId, titre: 'Les demis' },
        },
      ]);
      const rattachement = await http()
        .put(`/exercices/${exerciceId}/unites/${leconId}`)
        .set(...bearer(tok.teacher));
      expect(rattachement.status).toBe(200);
      const lecon = await get(`/lecons/${leconId}`, tok.teacher);
      expect(lecon.body.contenu.content).toEqual([
        paragraphe,
        {
          type: 'exercice',
          attrs: { exerciceId, titre: 'Reconnaître un demi' },
        },
      ]);
      expect((await get(`/lecons/${leconId}/lire`, tok.student)).status).toBe(404);
      expect(
        (
          await http()
            .delete(`/exercices/${exerciceId}`)
            .set(...bearer(tok.teacher))
        ).status,
      ).toBe(409);
      expect((await post(`/exercices/${exerciceId}/publier`, tok.teacher)).status).toBe(200);
      expect(
        (await post(`/cours/${cours.body.id}/publier`, tok.teacher, { classeIds: [a.classeId] }))
          .status,
      ).toBe(200);
      expect((await get(`/lecons/${leconId}/lire`, tok.student)).body.exercices).toEqual([
        { id: exerciceId, titre: 'Reconnaître un demi', type: 'QCM_UNIQUE' },
      ]);
      expect(
        (await get(`/exercices/${exerciceId}/jouer?leconId=${leconId}`, tok.student)).status,
      ).toBe(200);
      expect(
        (
          await http()
            .delete(`/exercices/${exerciceId}`)
            .set(...bearer(tok.teacher))
        ).status,
      ).toBe(409);
      expect(
        (
          await http()
            .delete(`/cours/${cours.body.id}`)
            .set(...bearer(tok.teacher))
        ).status,
      ).toBe(204);
      expect((await get(`/lecons/${leconId}/lire`, tok.student)).status).toBe(404);
      expect(
        (
          await http()
            .delete(`/exercices/${exerciceId}`)
            .set(...bearer(tok.teacher))
        ).status,
      ).toBe(204);
      expect((await get(`/exercices/${exerciceId}`, tok.teacher)).status).toBe(404);
    });

    it('génère un brouillon dans le modèle choisi avant sa création explicite', async () => {
      const moteur = jest.spyOn(app.get(IaService), 'appeler');
      try {
        const count = await prisma.exercice.count({ where: { etablissementId: a.etabId } });
        const demande = {
          ...base(a),
          sujet: 'Les fractions',
          modele: 'choix-multiple',
          difficulte: 'MOYEN',
          langue: 'fr',
        };
        expect((await post('/ia/exercices', tok.student, demande)).status).toBe(403);
        expect((await post('/ia/exercices', tok.teacher2, demande)).status).toBe(403);
        expect(moteur).not.toHaveBeenCalled();
        const autreFormat = { usage: undefined, resultat: QCM };
        moteur.mockResolvedValueOnce(autreFormat);
        expect((await post('/ia/exercices', tok.teacher, demande)).body.code).toBe(
          'REPONSE_INVALIDE',
        );
        const multichoix = {
          usage: undefined,
          resultat: {
            ...QCM,
            contenu: {
              type: 'QCM_MULTIPLE',
              options: [
                { id: 'o1', texte: '1/2' },
                { id: 'o2', texte: '2/4' },
                { id: 'o3', texte: '1/3' },
              ],
              bonnes: ['o1', 'o2'],
            },
          },
        };
        moteur.mockResolvedValueOnce(multichoix);
        const proposition = await post('/ia/exercices', tok.teacher, demande);
        expect(proposition.status).toBe(200);
        expect(moteur).toHaveBeenLastCalledWith(
          expect.anything(),
          'GENERATION',
          '/v1/exercices',
          expect.objectContaining({ sujet: demande.sujet, modele: demande.modele, langue: 'fr' }),
        );
        expect(proposition.body.contenu).toMatchObject({
          type: 'QCM_MULTIPLE',
          modele: 'choix-multiple',
        });
        expect(await prisma.exercice.count({ where: { etablissementId: a.etabId } })).toBe(count);
        const cree = await post('/exercices', tok.teacher, { ...base(a), ...proposition.body });
        expect(cree.status).toBe(201);
        expect(cree.body.statut).toBe('BROUILLON');
        const studio = await get(`/exercices/${cree.body.id}/studio`, tok.teacher);
        expect(studio.body.modele).toBe('choix-multiple');
        expect(studio.body.contenu).not.toHaveProperty('bonnes');
      } finally {
        moteur.mockRestore();
      }
    });

    it('refuse les roles non autorises', async () => {
      expect((await get('/exercices', tok.student)).status).toBe(403);
      expect((await get('/exercices', tok.parent)).status).toBe(403);
      expect((await post('/exercices', tok.student, { ...base(a), ...QCM })).status).toBe(403);
    });

    it('valide la coherence du contenu', async () => {
      const mauvais = {
        ...QCM,
        ...base(a),
        contenu: { ...QCM.contenu, bonne: 'zzz' },
      };
      expect((await post('/exercices', tok.teacher, mauvais)).status).toBe(400);
      const trous = {
        ...QCM,
        ...base(a),
        contenu: {
          type: 'TEXTE_A_TROUS',
          texte: 'Un [[t1]] et un [[t2]]',
          trous: [{ id: 't1', acceptees: ['x'] }],
        },
      };
      expect((await post('/exercices', tok.teacher, trous)).status).toBe(400);
      const maths = {
        ...QCM,
        ...base(a),
        contenu: { type: 'MATHS', attendue: '2*(', mode: 'EQUIVALENT', variables: ['x'] },
      };
      expect((await post('/exercices', tok.teacher, maths)).status).toBe(400);
    });

    it('refuse une matiere non affectee et des references d un autre etablissement', async () => {
      const autreMatiere = await prisma.matiere.create({
        data: { etablissementId: a.etabId, nom: 'Histoire', code: 'HIST' },
      });
      const res = await post('/exercices', tok.teacher, {
        ...QCM,
        niveauId: a.niveauId,
        matiereId: autreMatiere.id,
      });
      expect(res.status).toBe(403);
      expect((await post('/exercices', tok.teacher, { ...QCM, ...base(b) })).status).toBe(400);
    });

    it('cree, versionne et protege les brouillons', async () => {
      const ex = await creerQcm({ titre: 'Brouillon prive' }, false);
      // Un autre enseignant ne voit pas le brouillon, ni dans la recherche ni en detail.
      expect((await get(`/exercices/${ex.id}`, tok.teacher2)).status).toBe(404);
      const liste = await get('/exercices?q=prive', tok.teacher2);
      expect(liste.body.total).toBe(0);
      // Seul l'auteur modifie ; la modification cree une version 2.
      const modif = { ...base(a), ...QCM, titre: 'Brouillon prive v2' };
      expect(
        (
          await http()
            .put(`/exercices/${ex.id}`)
            .set(...bearer(tok.teacher2))
            .send(modif)
        ).status,
      ).toBe(404);
      const ok = await http()
        .put(`/exercices/${ex.id}`)
        .set(...bearer(tok.teacher))
        .send(modif);
      expect(ok.status).toBe(200);
      expect(ok.body.version.numero).toBe(2);
      expect(await prisma.exerciceVersion.count({ where: { exerciceId: ex.id } })).toBe(2);
      // Le type ne peut pas changer.
      const autreType = { ...modif, contenu: { type: 'VRAI_FAUX', reponse: true } };
      expect(
        (
          await http()
            .put(`/exercices/${ex.id}`)
            .set(...bearer(tok.teacher))
            .send(autreType)
        ).status,
      ).toBe(400);
    });

    it('recherche par tags, texte, type, difficulte et competence', async () => {
      const comp = await prisma.competence.create({
        data: {
          etablissementId: a.etabId,
          matiereId: a.matiereId,
          niveauId: a.niveauId,
          code: 'C1',
          libelle: 'Se reperer',
        },
      });
      const ex = await creerQcm({
        titre: 'Recherchable',
        tags: ['zz-unique', 'geo'],
        competenceIds: [comp.id],
      });
      const q = async (qs: string) => (await get(`/exercices?${qs}`, tok.teacher2)).body;
      expect((await q('tags=zz-unique')).items.map((i: { id: string }) => i.id)).toEqual([ex.id]);
      expect((await q('tags=zz-unique,absent')).total).toBe(0);
      expect((await q('q=recherch')).total).toBe(1);
      expect((await q(`competenceId=${comp.id}`)).total).toBe(1);
      expect((await q('type=VRAI_FAUX&tags=zz-unique')).total).toBe(0);
      expect((await q('difficulte=FACILE&tags=zz-unique')).total).toBe(1);
      // Competence d'une autre matiere/niveau refusee.
      const bad = await post('/exercices', tok.teacher, {
        ...base(a),
        ...QCM,
        competenceIds: [randomUUID()],
      });
      expect(bad.status).toBe(400);
    });

    it('cloisonne par etablissement', async () => {
      const ex = await creerQcm();
      expect((await get(`/exercices/${ex.id}`, tok.teacherB)).status).toBe(404);
      expect((await get('/exercices?limit=100', tok.teacherB)).body.total).toBe(0);
    });
  });

  describe('realisation par l eleve', () => {
    it('prévisualise un exercice brouillon et le corrige sans enregistrer de réponse', async () => {
      const ex = await creerQcm({}, false);
      const url = `/exercices/${ex.id}/studio`;
      const apercu = await get(url, tok.teacher);
      expect(apercu.status).toBe(200);
      expect(apercu.body.contenu).not.toHaveProperty('bonne');
      expect(apercu.body.indicesStudio).toEqual(QCM.indices);
      const dto = {
        exerciceVersionId: ex.version.id,
        reponse: { type: 'QCM_UNIQUE', choix: 'b' },
        dureeMs: 1000,
      };
      expect((await post(url, tok.teacher, dto)).body.resultat.statut).toBe('CORRECT');
      expect((await get(url, tok.teacher2)).status).toBe(404);
      expect((await get(url, tok.teacherB)).status).toBe(404);
      expect((await get(url, tok.student)).status).toBe(403);
      expect((await post(url, tok.student, dto)).status).toBe(403);
      expect(await prisma.traceApprentissage.count({ where: { exerciceId: ex.id } })).toBe(0);
    });

    it('ne donne acces qu aux exercices en entrainement libre, sans reponses', async () => {
      const prive = await creerQcm({}, true, false);
      expect((await get(`/exercices/${prive.id}/jouer`, tok.student)).status).toBe(404);
      const libre = await creerQcm({}, true, true);
      const res = await get(`/exercices/${libre.id}/jouer`, tok.student);
      expect(res.status).toBe(200);
      expect(JSON.stringify(res.body)).not.toMatch(/bonne|Parce que|explication/);
      expect(res.body.contenu.options).toHaveLength(2);
      expect(res.body.nbIndices).toBe(2);
    });

    it('enregistre, corrige et reste idempotent via HTTP', async () => {
      const ex = await creerQcm({}, true, true);
      const jeu = (await get(`/exercices/${ex.id}/jouer`, tok.student)).body;
      const corps = {
        reponseId: randomUUID(),
        exerciceId: ex.id,
        exerciceVersionId: jeu.exerciceVersionId,
        reponse: { type: 'QCM_UNIQUE', choix: 'b' },
        dureeMs: 3000,
        indicesUtilises: 1,
        repondueLe: new Date().toISOString(),
      };
      const un = await post('/traces', tok.student, corps);
      const deux = await post('/traces', tok.student, corps);
      expect(un.status).toBe(201);
      expect(un.body).toMatchObject({ doublon: false, explication: 'Paris est la capitale.' });
      expect(un.body.resultat.statut).toBe('CORRECT');
      expect(deux.body).toMatchObject({ doublon: true, tentative: 1 });
      expect(await prisma.traceApprentissage.count({ where: { exerciceId: ex.id } })).toBe(1);
      // Un enseignant ne peut pas poster de trace.
      expect((await post('/traces', tok.teacher, corps)).status).toBe(403);

      const erreurs = { ...corps, reponse: { type: 'QCM_UNIQUE', choix: 'a' } };
      expect(
        (await post('/traces', tok.student, { ...erreurs, reponseId: randomUUID() })).status,
      ).toBe(201);
      expect(
        (await post('/traces', studentOther.token, { ...erreurs, reponseId: randomUUID() })).status,
      ).toBe(201);
      const chemin = `/exercices/${ex.id}/reponses`;
      const visibles = await get(`${chemin}?resultat=ERREURS&contexte=ENTRAINEMENT`, tok.teacher);
      expect(visibles.status).toBe(200);
      expect(visibles.body.total).toBe(1);
      expect(visibles.body.bilan).toMatchObject({ CORRECT: 1, INCORRECT: 1 });
      expect(visibles.body.items[0]).toMatchObject({
        reponse: { choix: 'a' },
        sujet: { numero: 1, contenu: { bonne: 'b' } },
        tentative: 2,
        resultat: 'INCORRECT',
      });
      expect((await get(`${chemin}?q=Autre`, tok.teacher)).body.total).toBe(0);
      expect((await get(chemin, tok.admin)).body.total).toBe(3);
      expect((await get(chemin, tok.student)).status).toBe(403);
      expect((await get(chemin, tok.teacherB)).status).toBe(404);
    });

    it('sert les indices un par un', async () => {
      const ex = await creerQcm({}, true, true);
      expect((await get(`/exercices/${ex.id}/indices/1`, tok.student)).body.texte).toBe(
        'C’est une grande ville.',
      );
      expect((await get(`/exercices/${ex.id}/indices/3`, tok.student)).status).toBe(404);
    });

    it('genere des variantes numeriques reproductibles et les corrige', async () => {
      const ex = await creerQcm(
        {
          titre: 'Addition variable',
          enonce: 'Calcule {a} + {b}',
          contenu: {
            type: 'MATHS',
            attendue: '{a}+{b}',
            mode: 'VALEUR',
            variables: [],
            tolerance: 1e-9,
          },
          parametres: [
            { nom: 'a', min: -50, max: 50, entier: true },
            { nom: 'b', min: 1, max: 99, entier: true },
          ],
          indices: [],
        },
        true,
        true,
      );
      const jeu1 = (await get(`/exercices/${ex.id}/jouer`, tok.student)).body;
      const jeu1bis = (await get(`/exercices/${ex.id}/jouer`, tok.student)).body;
      expect(jeu1.enonce).toBe(jeu1bis.enonce); // meme tentative = meme variante
      expect(jeu1.enonce).not.toMatch(/\{/);
      const m = /Calcule \(?(-?\d+)\)? \+ \(?(-?\d+)\)?/.exec(jeu1.enonce);
      expect(m).not.toBeNull();
      const somme = Number(m?.[1]) + Number(m?.[2]);
      const envoi = (formule: string) => ({
        reponseId: randomUUID(),
        exerciceId: ex.id,
        exerciceVersionId: jeu1.exerciceVersionId,
        reponse: { type: 'MATHS', formule },
        dureeMs: 1000,
        repondueLe: new Date().toISOString(),
      });
      expect(
        (await post('/traces', tok.student, envoi(String(somme + 1)))).body.resultat.statut,
      ).toBe('INCORRECT');
      // 2e tentative : autre variante, corrigee contre SES valeurs.
      const jeu2 = (await get(`/exercices/${ex.id}/jouer`, tok.student)).body;
      expect(jeu2.tentative).toBe(2);
      const m2 = /Calcule \(?(-?\d+)\)? \+ \(?(-?\d+)\)?/.exec(jeu2.enonce);
      const somme2 = Number(m2?.[1]) + Number(m2?.[2]);
      expect((await post('/traces', tok.student, envoi(String(somme2)))).body.resultat.statut).toBe(
        'CORRECT',
      );
      const historique = await get(`/exercices/${ex.id}/reponses?resultat=INCORRECT`, tok.teacher);
      expect(historique.status).toBe(200);
      expect(historique.body.items[0]).toMatchObject({
        sujet: { enonce: jeu1.enonce },
        reponse: { formule: String(somme + 1) },
      });
    });

    it('limite les tentatives et la duree', async () => {
      const ex = await creerQcm({ tentativesMax: 1, dureeMaxSec: 10 }, true, true);
      const jeu = (await get(`/exercices/${ex.id}/jouer`, tok.student)).body;
      const lent = await post('/traces', tok.student, {
        reponseId: randomUUID(),
        exerciceId: ex.id,
        exerciceVersionId: jeu.exerciceVersionId,
        reponse: { type: 'QCM_UNIQUE', choix: 'b' },
        dureeMs: 60_000, // correct mais hors delai
        repondueLe: new Date().toISOString(),
      });
      expect(lent.body.resultat.statut).toBe('INCORRECT');
      expect((await get(`/exercices/${ex.id}/jouer`, tok.student)).status).toBe(403);
    });
  });

  describe('devoirs et correction manuelle', () => {
    const ouverts = () => ({ ouvreLe: dans(-1), fermeLe: dans(24) });
    let qcm: { id: string };
    let ouverte: { id: string };
    let devoirId: string;

    beforeAll(async () => {
      qcm = await creerQcm({ titre: 'QCM devoir' });
      const o = await post('/exercices', tok.teacher, {
        ...base(a),
        titre: 'Redaction',
        enonce: 'Explique la photosynthese.',
        contenu: { type: 'OUVERTE', criteres: ['Mentionne la lumiere'] },
      });
      ouverte = o.body;
      expect((await post(`/exercices/${ouverte.id}/publier`, tok.teacher)).status).toBe(200);
      const d = await post('/devoirs', tok.teacher, {
        titre: 'Devoir 1',
        classeId: a.classeId,
        matiereId: a.matiereId,
        ...ouverts(),
        items: [
          { exerciceId: qcm.id, points: 2 },
          { exerciceId: ouverte.id, points: 3 },
        ],
      });
      expect(d.status).toBe(201);
      devoirId = d.body.id;
    });

    const repondre = async (token: string, exerciceId: string, reponse: object, dId = devoirId) => {
      const jeu = await get(`/exercices/${exerciceId}/jouer?devoirId=${dId}`, token);
      if (jeu.status !== 200) return jeu;
      return post('/traces', token, {
        reponseId: randomUUID(),
        exerciceId,
        exerciceVersionId: jeu.body.exerciceVersionId,
        devoirId: dId,
        reponse,
        dureeMs: 2000,
        repondueLe: new Date().toISOString(),
      });
    };

    it('prévisualise la version épinglée au devoir même avant son ouverture', async () => {
      const ex = await creerQcm();
      const devoir = await post('/devoirs', tok.teacher, {
        titre: 'Studio futur',
        classeId: a.classeId,
        matiereId: a.matiereId,
        ouvreLe: dans(2),
        fermeLe: dans(5),
        items: [{ exerciceId: ex.id, points: 1 }],
      });
      expect(devoir.status).toBe(201);
      const modifie = await http()
        .put(`/exercices/${ex.id}`)
        .set(...bearer(tok.teacher))
        .send({
          ...base(a),
          ...QCM,
          enonce: 'Nouvelle version',
          contenu: { ...QCM.contenu, bonne: 'a' },
        });
      expect(modifie.status).toBe(200);
      const url = `/devoirs/${devoir.body.id}/studio/exercices/${ex.id}`;
      const apercu = await get(url, tok.teacher);
      expect(apercu.status).toBe(200);
      expect(apercu.body).toMatchObject({ exerciceVersionId: ex.version.id, enonce: QCM.enonce });
      const dto = {
        exerciceVersionId: ex.version.id,
        reponse: { type: 'QCM_UNIQUE', choix: 'b' },
        dureeMs: 1000,
      };
      expect((await post(url, tok.teacher, dto)).body.resultat.statut).toBe('CORRECT');
      expect(
        (await post(url, tok.teacher, { ...dto, exerciceVersionId: modifie.body.version.id }))
          .status,
      ).toBe(409);
      expect((await get(url, tok.teacher2)).status).toBe(404);
      expect((await get(url, tok.student)).status).toBe(403);
      expect(
        (await get(`/devoirs/${devoir.body.id}/studio/exercices/${ouverte.id}`, tok.teacher))
          .status,
      ).toBe(404);
      expect(await prisma.traceApprentissage.count({ where: { devoirId: devoir.body.id } })).toBe(
        0,
      );
    });

    it('refuse un devoir invalide ou non autorise', async () => {
      const brouillon = await creerQcm({}, false);
      const corps = {
        titre: 'X',
        classeId: a.classeId,
        matiereId: a.matiereId,
        ...ouverts(),
        items: [{ exerciceId: brouillon.id, points: 1 }],
      };
      expect((await post('/devoirs', tok.teacher, corps)).status).toBe(400); // non publie
      const ok = { ...corps, items: [{ exerciceId: qcm.id, points: 1 }] };
      expect((await post('/devoirs', tok.teacher2, ok)).status).toBe(403); // pas affecte
      expect((await post('/devoirs', tok.student, ok)).status).toBe(403);
      expect((await post('/devoirs', tok.teacherB, ok)).status).toBe(400); // autre etablissement
      expect((await post('/devoirs', tok.teacher, { ...ok, fermeLe: dans(-5) })).status).toBe(400); // fermeture avant ouverture
    });

    it('seul l eleve de la classe y accede', async () => {
      expect((await get(`/devoirs/${devoirId}`, tok.student)).status).toBe(200);
      expect((await get(`/devoirs/${devoirId}`, studentOther.token)).status).toBe(404);
      expect((await get(`/devoirs/${devoirId}`, tok.teacher2)).status).toBe(404);
      expect((await get('/devoirs', studentOther.token)).body).toHaveLength(0);
      expect((await get('/devoirs', tok.student)).body).toHaveLength(1);
      expect(
        (await repondre(studentOther.token, qcm.id, { type: 'QCM_UNIQUE', choix: 'b' })).status,
      ).toBe(404);
    });

    it('refuse de repondre hors fenetre d ouverture', async () => {
      const futur = await post('/devoirs', tok.teacher, {
        titre: 'Futur',
        classeId: a.classeId,
        matiereId: a.matiereId,
        ouvreLe: dans(2),
        fermeLe: dans(5),
        items: [{ exerciceId: qcm.id, points: 1 }],
      });
      expect((await get(`/devoirs/${futur.body.id}`, tok.student)).status).toBe(404);
      const clos = await prisma.devoir.create({
        data: {
          etablissementId: a.etabId,
          auteurId: a.teacher.id,
          classeId: a.classeId,
          matiereId: a.matiereId,
          titre: 'Clos',
          ouvreLe: new Date(Date.now() - 7200_000),
          fermeLe: new Date(Date.now() - 3600_000),
        },
      });
      const v = await prisma.exerciceVersion.findFirstOrThrow({ where: { exerciceId: qcm.id } });
      await prisma.devoirExercice.create({
        data: {
          devoirId: clos.id,
          exerciceId: qcm.id,
          exerciceVersionId: v.id,
          ordre: 0,
          points: 1,
        },
      });
      const res = await repondre(tok.student, qcm.id, { type: 'QCM_UNIQUE', choix: 'b' }, clos.id);
      expect(res.status).toBe(403);
    });

    it('calcule les notes, attend la correction manuelle puis l integre', async () => {
      expect(
        (await repondre(tok.student, qcm.id, { type: 'QCM_UNIQUE', choix: 'b' })).body.resultat
          .statut,
      ).toBe('CORRECT');
      const ouv = await repondre(tok.student, ouverte.id, {
        type: 'OUVERTE',
        texte: 'Les plantes utilisent la lumiere.',
      });
      expect(ouv.body.resultat.statut).toBe('EN_ATTENTE');

      let res = (await get(`/devoirs/${devoirId}/resultats`, tok.teacher)).body;
      const ligne = res.find((l: { eleveId: string }) => l.eleveId === a.student.id);
      expect(ligne).toMatchObject({ total: 2, sur: 5, enAttente: true });

      const acorriger = (await get(`/devoirs/${devoirId}/a-corriger`, tok.teacher)).body;
      expect(acorriger).toHaveLength(1);
      expect(acorriger[0]).toMatchObject({
        exerciceId: ouverte.id,
        criteres: ['Mentionne la lumiere'],
        sur: 3,
      });
      expect(acorriger[0].reponse.texte).toMatch(/lumiere/);

      // Droits et bornes de la correction.
      const traceId = acorriger[0].traceId as string;
      const ev = (token: string, body: object) =>
        post(`/traces/${traceId}/evaluation`, token, body);
      expect((await ev(tok.student, { points: 3 })).status).toBe(403);
      expect((await ev(tok.teacher2, { points: 3 })).status).toBe(404); // pas son devoir
      expect((await ev(tok.teacher, { points: 3.5 })).status).toBe(400);
      expect((await ev(tok.teacher, { points: -1 })).status).toBe(400);
      expect((await ev(tok.teacher, { points: 2, commentaire: 'Incomplet' })).status).toBe(201);
      expect((await ev(tok.teacher, { points: 2.5, commentaire: 'Mieux' })).status).toBe(201); // la plus recente fait foi

      res = (await get(`/devoirs/${devoirId}/resultats`, tok.teacher)).body;
      expect(res.find((l: { eleveId: string }) => l.eleveId === a.student.id)).toMatchObject({
        total: 4.5,
        enAttente: false,
      });
      expect((await get(`/devoirs/${devoirId}/a-corriger`, tok.teacher)).body).toHaveLength(0);
      const historique = await get(
        `/exercices/${ouverte.id}/reponses?contexte=DEVOIR&resultat=EVALUE`,
        tok.teacher,
      );
      expect(historique.status).toBe(200);
      expect(historique.body.bilan).toMatchObject({ EN_ATTENTE: 0, EVALUE: 1 });
      expect(historique.body.items[0]).toMatchObject({
        devoir: { id: devoirId },
        evaluation: { points: 2.5, sur: 3, commentaire: 'Mieux' },
      });

      // L'eleve voit sa note et le commentaire, pas ceux des autres.
      const moi = (await get(`/devoirs/${devoirId}`, tok.student)).body.mesResultats;
      expect(moi.total).toBe(4.5);
      expect(
        moi.details.find((d: { exerciceId: string }) => d.exerciceId === ouverte.id).commentaire,
      ).toBe('Mieux');
      expect((await get(`/devoirs/${devoirId}/resultats`, tok.student)).status).toBe(403);
      expect((await get(`/devoirs/${devoirId}/resultats`, tok.teacher2)).status).toBe(404);
      expect((await get(`/devoirs/${devoirId}/resultats`, tok.admin)).status).toBe(200);
      expect(await prisma.traceApprentissage.count({ where: { id: traceId } })).toBe(1);
    });

    it('limite l’historique au devoir demandé et à son périmètre de lecture', async () => {
      const autre = await post('/devoirs', tok.teacher, {
        titre: 'Autre devoir avec le même QCM',
        classeId: a.classeId,
        matiereId: a.matiereId,
        ...ouverts(),
        items: [{ exerciceId: qcm.id, points: 1 }],
      });
      expect(autre.status).toBe(201);
      expect(
        (await repondre(tok.student, qcm.id, { type: 'QCM_UNIQUE', choix: 'a' }, autre.body.id))
          .status,
      ).toBe(201);

      const chemin = `/devoirs/${devoirId}/reponses`;
      const tout = await get(chemin, tok.teacher);
      expect(tout.status).toBe(200);
      expect(tout.body.bilan).toMatchObject({ CORRECT: 1, INCORRECT: 0, EVALUE: 1 });
      expect(tout.body.total).toBe(2);
      const note = await get(`${chemin}?exerciceId=${ouverte.id}&resultat=EVALUE`, tok.teacher);
      expect(note.body.items).toEqual([
        expect.objectContaining({
          exercice: expect.objectContaining({ id: ouverte.id }),
          evaluation: { points: 2.5, sur: 3, commentaire: 'Mieux' },
        }),
      ]);
      expect((await get(`${chemin}?resultat=ERREURS`, tok.teacher)).body.total).toBe(0);
      expect((await get(chemin, tok.teacher2)).status).toBe(404);
      expect((await get(chemin, tok.teacherB)).status).toBe(404);
      expect((await get(chemin, tok.student)).status).toBe(403);
    });

    it('exporte les notes en CSV en neutralisant les formules', async () => {
      const res = await get(`/devoirs/${devoirId}/notes.csv`, tok.teacher);
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/text\/csv/);
      expect(res.text.charCodeAt(0)).toBe(0xfeff);
      expect(res.text).toContain("'=SUM(1)"); // prenom « =SUM(1) » prefixe d'une apostrophe
      expect(res.text).not.toMatch(/(^|;)=SUM/m);
      expect(res.text).toMatch(/Nom;Pr.nom;QCM devoir \(\/2\);Redaction \(\/3\);Total;Sur/);
      expect((await get(`/devoirs/${devoirId}/notes.csv`, tok.student)).status).toBe(403);
    });

    it('fige le bareme apres ouverture', async () => {
      const put = (body: object) =>
        http()
          .put(`/devoirs/${devoirId}`)
          .set(...bearer(tok.teacher))
          .send(body);
      expect((await put({ items: [{ exerciceId: qcm.id, points: 9 }] })).status).toBe(409);
      expect((await put({ consigne: 'Soignez la redaction.', fermeLe: dans(48) })).status).toBe(
        200,
      );
      expect(
        (
          await http()
            .put(`/devoirs/${devoirId}`)
            .set(...bearer(tok.teacher2))
            .send({ titre: 'x' })
        ).status,
      ).toBe(404);
    });

    it('un exercice utilise dans un devoir ne se supprime pas', async () => {
      const del = await http()
        .delete(`/exercices/${qcm.id}`)
        .set(...bearer(tok.teacher));
      expect(del.status).toBe(409);
    });

    it('permet à l’auteur de supprimer un devoir', async () => {
      const nouveau = await post('/devoirs', tok.teacher, {
        titre: 'Devoir à supprimer',
        classeId: a.classeId,
        matiereId: a.matiereId,
        ouvreLe: dans(-1),
        fermeLe: dans(1),
        items: [{ exerciceId: qcm.id, points: 1 }],
      });
      expect(nouveau.status).toBe(201);
      const path = `/devoirs/${nouveau.body.id}`;
      expect((await get(path, tok.student)).status).toBe(200);
      expect(
        (
          await http()
            .delete(path)
            .set(...bearer(tok.teacher2))
        ).status,
      ).toBe(404);
      expect(
        (
          await http()
            .delete(path)
            .set(...bearer(tok.teacher))
        ).status,
      ).toBe(204);
      expect((await get(path, tok.student)).status).toBe(404);
    });
  });
});
