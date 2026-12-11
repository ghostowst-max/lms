import {
  BadGatewayException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthUser } from '../common/auth-user';
import { AuditService } from '../audit/audit.service';
import { QUOTAS_ELEVE } from '../adaptation/adaptation.service';
import { IaService, UsageIA } from '../ia/ia.service';
import { bonneReponse, reponseEleve } from '../ia/reponses-texte';
import { PrismaService } from '../prisma/prisma.service';
import type { TenantClient } from '../prisma/tenant';
import {
  ContenuRefuse,
  ControleParcours,
  controlerParcours,
  cycleDe,
  ExplicationIa,
  explicationIaSchema,
  QuestionIa,
  sortieParcoursSchema,
} from './controle-ia';
import { competencesLiees } from './moteur';
import { ParcoursStaffService } from './parcours-staff.service';
import { ParcoursService } from './parcours.service';

const ORDRE_DIFFICULTE = { FACILE: 0, MOYEN: 1, DIFFICILE: 2 } as const;
const debutDuJour = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

interface Cible {
  competenceId: string;
  /** Élève concerné (remédiation individuelle) ; null = ressource proposée par un enseignant. */
  eleveId: string | null;
}

/**
 * Ressources complémentaires générées par l'IA (Gemini ou Claude selon `IA_FOURNISSEUR`) pour
 * combler un manque de ressources d'une compétence. L'IA n'intervient jamais dans le calcul de
 * la maîtrise ni dans les accès : les exercices générés passent par le circuit habituel
 * (traces corrigées par le serveur → moteur pédagogique → déblocage).
 */
@Injectable()
export class ParcoursIaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly ia: IaService,
    private readonly parcours: ParcoursService,
    private readonly staff: ParcoursStaffService,
  ) {}

  private db(user: AuthUser) {
    return this.prisma.tenant(user.etablissementId);
  }

  private async trace(
    user: AuthUser,
    action: string,
    cibleId: string,
    details: Prisma.InputJsonValue,
  ) {
    await this.audit.log({
      etablissementId: user.etablissementId,
      acteurId: user.id,
      action,
      cibleType: 'RessourceGeneree',
      cibleId,
      details,
    });
  }

  // ---------------------------------------------------------------- contexte envoyé au modèle

  /**
   * Contexte pédagogique STRUCTURÉ tiré du LMS : niveau, matière, compétence, prérequis non
   * maîtrisés, cours réellement disponibles, ressources déjà liées, erreurs récentes, énoncés
   * déjà traités. Aucune identité (ni nom, ni e-mail, ni identifiant) n'est envoyée.
   */
  private async contexte(user: AuthUser, cible: Cible) {
    const db = this.db(user);
    const competence = await db.competence.findFirst({
      where: { id: cible.competenceId },
      include: {
        matiere: { select: { nom: true } },
        niveau: { select: { id: true, nom: true, ordre: true } },
      },
    });
    if (!competence) throw new NotFoundException('Compétence introuvable');

    let niveauEleve = competence.niveau;
    if (cible.eleveId) {
      const insc = await db.inscription.findFirst({
        where: { eleveId: cible.eleveId, active: true },
        select: {
          classe: { select: { niveau: { select: { id: true, nom: true, ordre: true } } } },
        },
        orderBy: { createdAt: 'desc' },
      });
      if (insc) niveauEleve = insc.classe.niveau;
    }

    const [r, maitrise, g] = await Promise.all([
      this.parcours.reglages(user.etablissementId),
      cible.eleveId
        ? this.parcours.maitrise(user.etablissementId, cible.eleveId)
        : Promise.resolve(new Map<string, { taux: number; reponses: number }>()),
      this.parcours.graphe(user.etablissementId),
    ]);
    const liees = competencesLiees(cible.competenceId, g.parId, g.prerequis, maitrise, r);
    const ids = liees.map((l) => l.competenceId);
    const prerequis = liees
      .filter((l) => l.competenceId !== cible.competenceId)
      .flatMap((l) => {
        const c = g.parId.get(l.competenceId);
        // Jamais un prérequis d'un niveau supérieur à celui de l'élève.
        return c && c.niveauOrdre <= niveauEleve.ordre ? [`${c.libelle} (${c.niveauNom})`] : [];
      });

    const [cours, lecons, exercices] = await Promise.all([
      db.cours.findMany({
        where: {
          matiereId: competence.matiereId,
          statut: 'PUBLIE',
          niveau: { ordre: { lte: niveauEleve.ordre } },
        },
        select: { titre: true, niveau: { select: { nom: true } } },
        orderBy: [{ niveau: { ordre: 'asc' } }, { titre: 'asc' }],
        take: 40,
      }),
      db.lecon.findMany({
        where: {
          versionPublieeId: { not: null },
          competences: { some: { competenceId: { in: ids } } },
        },
        select: { titre: true },
        take: 15,
      }),
      db.exercice.findMany({
        where: {
          statut: 'PUBLIE',
          genere: false,
          competences: { some: { competenceId: { in: ids } } },
        },
        select: { titre: true },
        take: 15,
      }),
    ]);

    let erreurs: { enonce: string; bonne_reponse: string | null; reponse_eleve: string | null }[] =
      [];
    let dejaTraites: string[] = [];
    if (cible.eleveId) {
      const traces = await db.traceApprentissage.findMany({
        where: {
          eleveId: cible.eleveId,
          exercice: { competences: { some: { competenceId: { in: ids } } } },
        },
        orderBy: { repondueLe: 'desc' },
        take: 40,
        select: {
          resultat: true,
          reponse: true,
          exerciceVersion: { select: { enonce: true, contenu: true } },
        },
      });
      erreurs = traces
        .filter((t) => t.resultat === 'INCORRECT' || t.resultat === 'PARTIEL')
        .slice(0, 6)
        .map((t) => ({
          enonce: t.exerciceVersion.enonce.slice(0, 1800),
          bonne_reponse: bonneReponse(t.exerciceVersion.contenu)?.slice(0, 900) ?? null,
          reponse_eleve: reponseEleve(t.exerciceVersion.contenu, t.reponse)?.slice(0, 1800) ?? null,
        }));
      dejaTraites = traces.map((t) => t.exerciceVersion.enonce.slice(0, 300));
      const anciennes = await db.ressourceGeneree.findMany({
        where: { eleveId: cible.eleveId, competenceId: cible.competenceId },
        select: { exerciceIds: true, evaluationIds: true },
      });
      const exIds = anciennes.flatMap((a) => [...a.exerciceIds, ...a.evaluationIds]);
      if (exIds.length) {
        const vs = await db.exerciceVersion.findMany({
          where: { exerciceId: { in: exIds } },
          select: { enonce: true },
          take: 60,
        });
        dejaTraites.push(...vs.map((v) => v.enonce.slice(0, 300)));
      }
    }

    return {
      competence,
      niveauEleve,
      prerequis,
      dejaTraites: dejaTraites.slice(0, 30),
      corps: {
        matiere: competence.matiere.nom,
        niveau_eleve: niveauEleve.nom,
        cycle: cycleDe(niveauEleve.nom),
        competence: competence.libelle,
        niveau_competence: competence.niveau.nom,
        taux_maitrise: maitrise.get(cible.competenceId)?.taux ?? null,
        prerequis,
        programme_disponible: [...new Set(cours.map((c) => `${c.titre} (${c.niveau.nom})`))],
        ressources_existantes: [...lecons.map((l) => l.titre), ...exercices.map((e) => e.titre)],
        erreurs,
        deja_traites: dejaTraites.slice(0, 30),
        langue: 'fr',
      },
    };
  }

  // ---------------------------------------------------------------- appel + contrôle

  private async produire(user: AuthUser, cible: Cible) {
    const ctx = await this.contexte(user, cible);
    const r = await this.ia.appeler<{ resultat: unknown; usage: UsageIA }>(
      user,
      'REMEDIATION',
      '/v1/parcours/remediation',
      ctx.corps,
    );
    const brut = sortieParcoursSchema.safeParse(r.resultat);
    if (!brut.success)
      throw new BadGatewayException({
        code: 'REPONSE_INVALIDE',
        message: 'La réponse du modèle est invalide : rien n’a été enregistré.',
      });
    let controle: ControleParcours;
    try {
      controle = controlerParcours(brut.data, {
        niveauEleve: ctx.niveauEleve.nom,
        prerequis: ctx.prerequis,
        dejaTraites: ctx.dejaTraites,
      });
    } catch (e) {
      if (e instanceof ContenuRefuse)
        throw new UnprocessableEntityException({ code: e.code, message: e.message });
      throw e;
    }
    return { ctx, controle, modele: r.usage?.modele ?? null };
  }

  // ---------------------------------------------------------------- enregistrement

  private async enregistrer(
    user: AuthUser,
    p: {
      cible: Cible;
      ctx: Awaited<ReturnType<ParcoursIaService['contexte']>>;
      controle: ControleParcours;
      modele: string | null;
      statut: 'PERSONNELLE' | 'EN_ATTENTE';
      parcoursId: string | null;
    },
  ) {
    const db = this.db(user);
    const { competence } = p.ctx;
    const publie = p.statut === 'PERSONNELLE';
    const titre = (nom: string, i: number, q: QuestionIa) =>
      `Remédiation IA — ${competence.libelle.slice(0, 90)} — ${nom} ${i + 1} (${q.difficulte.toLowerCase()})`;

    const creer = async (
      tx: Pick<TenantClient, 'exercice' | 'exerciceVersion' | 'exerciceCompetence'>,
      q: QuestionIa,
      nom: string,
      i: number,
      essais: number | null,
    ) => {
      const ex = await tx.exercice.create({
        data: {
          etablissementId: user.etablissementId,
          auteurId: user.id,
          matiereId: competence.matiereId,
          niveauId: p.ctx.niveauEleve.id,
          titre: titre(nom, i, q),
          type: 'QCM_UNIQUE',
          difficulte: q.difficulte,
          tags: [
            'genere-ia',
            'parcours-ia',
            ...q.notions.slice(0, 3).map((n) => `notion:${n.slice(0, 33)}`),
          ],
          statut: publie ? 'PUBLIE' : 'BROUILLON',
          genere: true,
        },
      });
      await tx.exerciceVersion.create({
        data: {
          etablissementId: user.etablissementId,
          exerciceId: ex.id,
          numero: 1,
          enonce: q.enonce,
          contenu: {
            type: 'QCM_UNIQUE',
            options: q.options.map((texte, j) => ({ id: `o${j + 1}`, texte })),
            bonne: `o${q.bonne + 1}`,
          } as Prisma.InputJsonValue,
          indices: [],
          parametres: [] as Prisma.InputJsonValue,
          explication: q.explication,
          tentativesMax: essais,
          dureeMaxSec: null,
        },
      });
      await tx.exerciceCompetence.create({
        data: { exerciceId: ex.id, competenceId: competence.id },
      });
      return ex;
    };

    const exercices = [...p.controle.exercices].sort(
      (a, b) => ORDRE_DIFFICULTE[a.difficulte] - ORDRE_DIFFICULTE[b.difficulte],
    );
    const { ressource, exEx, exEv } = await db.$transaction(async (tx) => {
      const exEx = [];
      for (const [i, q] of exercices.entries()) exEx.push(await creer(tx, q, 'Exercice', i, null));
      const exEv = [];
      for (const [i, q] of p.controle.evaluation.entries())
        exEv.push(await creer(tx, q, 'Évaluation', i, 1));
      const ressource = await tx.ressourceGeneree.create({
        data: {
          etablissementId: user.etablissementId,
          competenceId: competence.id,
          eleveId: p.cible.eleveId,
          parcoursId: p.parcoursId,
          auteurId: user.id,
          statut: p.statut,
          explication: p.controle.explication as unknown as Prisma.InputJsonValue,
          exerciceIds: exEx.map((e) => e.id),
          evaluationIds: exEv.map((e) => e.id),
          incertitudes: p.controle.incertitudes as unknown as Prisma.InputJsonValue,
          controles: p.controle.rapport as unknown as Prisma.InputJsonValue,
          modele: p.modele,
        },
      });
      return { ressource, exEx, exEv };
    });

    // Remédiation individuelle : les exercices rejoignent le parcours (le moteur pédagogique
    // corrige, mesure la maîtrise et décide du déblocage).
    if (publie) {
      let parcoursId = p.parcoursId;
      if (!parcoursId && p.cible.eleveId) {
        const [precedents, maitrise] = await Promise.all([
          db.parcoursRemediation.count({
            where: { eleveId: p.cible.eleveId, competenceId: competence.id },
          }),
          this.parcours.maitrise(user.etablissementId, p.cible.eleveId),
        ]);
        const created = await db.parcoursRemediation.create({
          data: {
            eleveId: p.cible.eleveId,
            competenceId: competence.id,
            tentative: precedents + 1,
            motif: 'DEMANDE_ELEVE',
            tauxDebut: maitrise.get(competence.id)?.taux ?? 0,
          } as Prisma.ParcoursRemediationUncheckedCreateInput,
        });
        parcoursId = created.id;
        await db.ressourceGeneree.update({
          where: { id: ressource.id },
          data: { parcoursId },
        });
      }
      if (parcoursId) {
        const dernier = await db.remediationEtape.aggregate({
          where: { parcoursId },
          _max: { ordre: true },
        });
        let ordre = (dernier._max.ordre ?? -1) + 1;
        const raison = 'Ressource complémentaire générée automatiquement';
        const etapes: Prisma.RemediationEtapeCreateManyInput[] = [
          ...exEx.map((e, i) => ({
            etablissementId: user.etablissementId,
            parcoursId: parcoursId as string,
            ordre: ordre++,
            type: 'EXERCICE' as const,
            exerciceId: e.id,
            competenceId: competence.id,
            difficulte: exercices[i]?.difficulte ?? 'MOYEN',
            pertinence: 0.6,
            raison,
          })),
          ...exEv.map((e, i) => ({
            etablissementId: user.etablissementId,
            parcoursId: parcoursId as string,
            ordre: ordre++,
            type: 'EVALUATION' as const,
            exerciceId: e.id,
            competenceId: competence.id,
            difficulte: p.controle.evaluation[i]?.difficulte ?? 'MOYEN',
            pertinence: 0.6,
            raison: `${raison} (évaluation de maîtrise)`,
          })),
        ];
        await db.remediationEtape.createMany({ data: etapes });
      }
    }

    await this.trace(user, 'RESSOURCE_IA_GENEREE', ressource.id, {
      competenceId: competence.id,
      statut: p.statut,
      exercices: exEx.length,
      evaluation: exEv.length,
      rejets: p.controle.rapport.rejets.length,
      modele: p.modele,
    });
    return ressource.id;
  }

  // ---------------------------------------------------------------- élève

  /**
   * « Générer une remédiation personnalisée ». Ordre : (1) le serveur vérifie la lacune ;
   * (2) le moteur de règles construit d'abord le parcours avec les ressources existantes ;
   * (3) une ressource déjà générée ou validée est réutilisée (cache, pas d'appel inutile) ;
   * (4) sinon le modèle complète, puis le contrôle qualité décide de la publication.
   */
  async genererPourEleve(user: AuthUser, competenceId: string) {
    const db = this.db(user);
    const [r, m] = await Promise.all([
      this.parcours.reglages(user.etablissementId),
      this.parcours.maitrise(user.etablissementId, user.id),
    ]);
    const lacune = this.parcours.lacunesDe(m, r).find((l) => l.competenceId === competenceId);
    const actif = await db.parcoursRemediation.findFirst({
      where: { eleveId: user.id, competenceId, statut: 'EN_COURS' },
    });
    if (!lacune && !actif)
      throw new ConflictException('Aucune lacune détectée pour cette compétence');

    // Cache 1 : ressource personnelle déjà générée pour le parcours en cours.
    if (actif) {
      const existante = await db.ressourceGeneree.findFirst({
        where: { eleveId: user.id, competenceId, parcoursId: actif.id, statut: 'PERSONNELLE' },
      });
      if (existante)
        return { reutilisee: true, ressource: await this.vueEleve(user, existante.id) };
    }

    const parcoursId =
      actif?.id ??
      (await this.parcours.creerParcours(
        user.etablissementId,
        user.id,
        competenceId,
        'DEMANDE_ELEVE',
      ));

    // Cache 2 : ressource validée par un enseignant déjà présente dans le parcours.
    if (parcoursId) {
      const etapes = await db.remediationEtape.findMany({
        where: { parcoursId, exerciceId: { not: null } },
        select: { exerciceId: true },
      });
      const ids = etapes.map((e) => e.exerciceId as string);
      const validee = await db.ressourceGeneree.findFirst({
        where: { competenceId, statut: 'VALIDEE', exerciceIds: { hasSome: ids } },
        orderBy: { valideLe: 'desc' },
      });
      if (validee) return { reutilisee: true, ressource: await this.vueEleve(user, validee.id) };
    }

    const utilises = await db.appelIA.count({
      where: {
        utilisateurId: user.id,
        fonction: 'REMEDIATION',
        statut: 'OK',
        createdAt: { gte: debutDuJour() },
      },
    });
    if (utilises >= QUOTAS_ELEVE.REMEDIATION)
      throw new HttpException(
        { code: 'QUOTA_JOUR', message: 'Quota d’aide de l’IA atteint pour aujourd’hui.' },
        HttpStatus.TOO_MANY_REQUESTS,
      );

    const cible = { competenceId, eleveId: user.id };
    const { ctx, controle, modele } = await this.produire(user, cible);
    const id = await this.enregistrer(user, {
      cible,
      ctx,
      controle,
      modele,
      statut: 'PERSONNELLE',
      parcoursId,
    });
    return { reutilisee: false, ressource: await this.vueEleve(user, id) };
  }

  /** Vue élève : jamais les bonnes réponses (elles restent dans les versions d'exercices). */
  async vueEleve(user: AuthUser, id: string) {
    const db = this.db(user);
    const r = await db.ressourceGeneree.findFirst({
      where: {
        id,
        OR: [{ eleveId: user.id }, { statut: 'VALIDEE' }],
      },
      include: { competence: { select: { libelle: true } } },
    });
    if (!r) throw new NotFoundException('Ressource introuvable');
    const ids = [...r.exerciceIds, ...r.evaluationIds];
    const [exs, faits] = await Promise.all([
      db.exercice.findMany({
        where: { id: { in: ids } },
        select: { id: true, titre: true, difficulte: true },
      }),
      db.traceApprentissage.findMany({
        where: { eleveId: user.id, exerciceId: { in: ids } },
        distinct: ['exerciceId'],
        select: { exerciceId: true, score: true },
      }),
    ]);
    const fait = new Map(faits.map((f) => [f.exerciceId, f.score]));
    const ligne = (exId: string) => {
      const e = exs.find((x) => x.id === exId);
      return e
        ? {
            id: e.id,
            titre: e.titre,
            difficulte: e.difficulte,
            fait: fait.has(e.id),
            score: fait.get(e.id) ?? null,
          }
        : null;
    };
    const controles = r.controles as { avertissements?: string[]; programme?: string } | null;
    return {
      id: r.id,
      competenceId: r.competenceId,
      competence: r.competence.libelle,
      statut: r.statut,
      origine: 'IA' as const,
      modele: r.modele,
      creeLe: r.createdAt.toISOString(),
      explication: r.explication as unknown as ExplicationIa,
      exercices: r.exerciceIds.flatMap((x) => ligne(x) ?? []),
      evaluation: r.evaluationIds.flatMap((x) => ligne(x) ?? []),
      incertitudes: r.incertitudes as unknown as string[],
      avertissements: controles?.avertissements ?? [],
      programmeVerifie: controles?.programme === 'VERIFIE',
    };
  }

  async mesRessources(user: AuthUser) {
    const db = this.db(user);
    const propres = await db.ressourceGeneree.findMany({
      where: { eleveId: user.id, statut: 'PERSONNELLE' },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { id: true },
    });
    const liste = [];
    for (const p of propres) liste.push(await this.vueEleve(user, p.id));
    return liste;
  }

  // ---------------------------------------------------------------- enseignant : validation

  private async exigerCompetence(user: AuthUser, competenceId: string) {
    const c = await this.db(user).competence.findFirst({ where: { id: competenceId } });
    if (!c) throw new NotFoundException('Compétence introuvable');
    const gerees = await this.staff.matieresGerees(user);
    if (gerees && !gerees.includes(c.matiereId))
      throw new ForbiddenException('Matière non affectée');
    return c;
  }

  /** Mode enseignant : la ressource est générée en attente de validation (invisible des élèves). */
  async genererPourEnseignant(user: AuthUser, competenceId: string) {
    await this.exigerCompetence(user, competenceId);
    const cible = { competenceId, eleveId: null };
    const { ctx, controle, modele } = await this.produire(user, cible);
    const id = await this.enregistrer(user, {
      cible,
      ctx,
      controle,
      modele,
      statut: 'EN_ATTENTE',
      parcoursId: null,
    });
    return this.vueStaff(user, id);
  }

  async vueStaff(user: AuthUser, id: string) {
    const db = this.db(user);
    const r = await db.ressourceGeneree.findFirst({
      where: { id, eleveId: null },
      include: {
        competence: {
          select: { libelle: true, matiereId: true, matiere: { select: { nom: true } } },
        },
      },
    });
    if (!r) throw new NotFoundException('Ressource introuvable');
    const gerees = await this.staff.matieresGerees(user);
    if (gerees && !gerees.includes(r.competence.matiereId))
      throw new NotFoundException('Ressource introuvable');
    const ids = [...r.exerciceIds, ...r.evaluationIds];
    const versions = await db.exerciceVersion.findMany({
      where: { exerciceId: { in: ids } },
      select: {
        exerciceId: true,
        enonce: true,
        contenu: true,
        explication: true,
        exercice: { select: { titre: true, difficulte: true } },
      },
    });
    const question = (exId: string) => {
      const v = versions.find((x) => x.exerciceId === exId);
      if (!v) return [];
      const c = v.contenu as { options: { id: string; texte: string }[]; bonne: string };
      return [
        {
          id: exId,
          difficulte: v.exercice.difficulte,
          enonce: v.enonce,
          options: c.options.map((o) => o.texte),
          bonne: c.options.findIndex((o) => o.id === c.bonne),
          explication: v.explication,
        },
      ];
    };
    return {
      id: r.id,
      competenceId: r.competenceId,
      competence: r.competence.libelle,
      matiere: r.competence.matiere.nom,
      statut: r.statut,
      modele: r.modele,
      creeLe: r.createdAt.toISOString(),
      explication: r.explication as unknown as ExplicationIa,
      exercices: r.exerciceIds.flatMap(question),
      evaluation: r.evaluationIds.flatMap(question),
      incertitudes: r.incertitudes as unknown as string[],
      controles: r.controles,
    };
  }

  async lister(user: AuthUser, statut?: 'EN_ATTENTE' | 'VALIDEE' | 'REFUSEE') {
    const gerees = await this.staff.matieresGerees(user);
    const rows = await this.db(user).ressourceGeneree.findMany({
      where: {
        eleveId: null,
        ...(statut ? { statut } : {}),
        ...(gerees ? { competence: { matiereId: { in: gerees } } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: { id: true },
    });
    const out = [];
    for (const x of rows) out.push(await this.vueStaff(user, x.id));
    return out;
  }

  private async enAttente(user: AuthUser, id: string) {
    const r = await this.vueStaff(user, id);
    if (r.statut !== 'EN_ATTENTE') throw new ConflictException('Ressource déjà traitée');
    return r;
  }

  async modifier(user: AuthUser, id: string, explication: unknown) {
    await this.enAttente(user, id);
    const ok = explicationIaSchema.safeParse(explication);
    if (!ok.success) throw new UnprocessableEntityException('Explication invalide');
    await this.db(user).ressourceGeneree.update({
      where: { id },
      data: {
        explication: ok.data as unknown as Prisma.InputJsonValue,
        version: { increment: 1 },
      },
    });
    await this.trace(user, 'RESSOURCE_IA_MODIFIEE', id, {});
    return this.vueStaff(user, id);
  }

  /** Validation par l'enseignant : les exercices entrent dans la banque et dans les parcours. */
  async valider(user: AuthUser, id: string) {
    const r = await this.enAttente(user, id);
    const db = this.db(user);
    const ids = [...r.exercices, ...r.evaluation].map((q) => q.id);
    await db.$transaction(async (tx) => {
      for (const exId of ids) {
        const ex = await tx.exercice.findFirst({ where: { id: exId } });
        if (!ex) continue;
        await tx.exercice.update({
          where: { id: exId },
          data: { statut: 'PUBLIE', genere: false, tags: [...new Set([...ex.tags, 'ia-validee'])] },
        });
      }
      await tx.ressourceGeneree.update({
        where: { id },
        data: { statut: 'VALIDEE', valideParId: user.id, valideLe: new Date() },
      });
    });
    await this.trace(user, 'RESSOURCE_IA_VALIDEE', id, { exercices: ids.length });
    return this.vueStaff(user, id);
  }

  async refuser(user: AuthUser, id: string) {
    const r = await this.enAttente(user, id);
    const db = this.db(user);
    await db.$transaction(async (tx) => {
      await tx.exercice.updateMany({
        where: { id: { in: [...r.exercices, ...r.evaluation].map((q) => q.id) } },
        data: { statut: 'ARCHIVE' },
      });
      await tx.ressourceGeneree.update({
        where: { id },
        data: { statut: 'REFUSEE', valideParId: user.id, valideLe: new Date() },
      });
    });
    await this.trace(user, 'RESSOURCE_IA_REFUSEE', id, {});
    return this.vueStaff(user, id);
  }
}
