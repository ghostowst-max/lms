import { Injectable, Logger } from '@nestjs/common';
import { AuthUser } from '../common/auth-user';
import { IaService, UsageIA } from '../ia/ia.service';
import { PrismaService } from '../prisma/prisma.service';
import { meilleuresCompetences, prerequisProbables } from './similarite';

/**
 * Liens pédagogiques déduits AUTOMATIQUEMENT (aucune saisie de l'enseignant) :
 *  - exercice → compétence(s) de sa matière ;
 *  - leçon publiée → compétence(s) de sa matière ;
 *  - compétence → prérequis (niveau strictement antérieur).
 * Étape 1 (gratuite, instantanée) : rapprochement lexical. Étape 2 (seulement si l'étape 1 ne
 * trouve rien) : l'IA CHOISIT parmi les compétences existantes (numéros) ; ses réponses sont
 * filtrées (numéros connus, niveau strictement inférieur pour les prérequis). Les liens créés
 * sont marqués `auto` ; un exercice déjà relié (par l'enseignant ou le système) n'est jamais
 * modifié. Chaque élément n'est analysé qu'une fois par période (`classeLe`), pas de boucle.
 */
const SEUIL_LEXICAL = 0.6;
const SEUIL_IA = 0.6;
const DELAI_RETENTATIVE_MS = 7 * 24 * 3600 * 1000;
const DELAI_PREREQUIS_MS = 30 * 24 * 3600 * 1000;
const MAX_COMPETENCES_IA = 100;

interface SortieClasser {
  resultat: { numeros: number[]; confiance: number };
  usage?: UsageIA;
}
interface SortiePrerequis {
  resultat: { liens: { competence: number; prerequis: number }[] };
  usage?: UsageIA;
}

@Injectable()
export class LiensAutoService {
  private readonly log = new Logger(LiensAutoService.name);
  private readonly enCours = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly ia: IaService,
  ) {}

  private async candidats(etablissementId: string, matiereId: string) {
    const rows = await this.prisma.tenant(etablissementId).competence.findMany({
      where: { matiereId },
      select: {
        id: true,
        libelle: true,
        code: true,
        niveau: { select: { nom: true, ordre: true } },
      },
    });
    rows.sort((a, b) => a.niveau.ordre - b.niveau.ordre || a.libelle.localeCompare(b.libelle));
    return rows.map((c) => ({
      id: c.id,
      libelle: c.libelle,
      code: c.code,
      niveauNom: c.niveau.nom,
      niveauOrdre: c.niveau.ordre,
    }));
  }

  /**
   * Relie un exercice à ses compétences s'il n'en a aucune. Renvoie les identifiants reliés.
   * `utiliserIa` = autoriser l'appel au modèle si le rapprochement lexical ne trouve rien.
   */
  async lierExercice(user: AuthUser, exerciceId: string, utiliserIa: boolean): Promise<string[]> {
    const cle = `ex:${exerciceId}`;
    if (this.enCours.has(cle)) return [];
    this.enCours.add(cle);
    try {
      const db = this.prisma.tenant(user.etablissementId);
      const ex = await db.exercice.findFirst({
        where: { id: exerciceId },
        select: {
          id: true,
          titre: true,
          genere: true,
          matiereId: true,
          classeLe: true,
          niveau: { select: { nom: true, ordre: true } },
          competences: { select: { competenceId: true } },
          versions: { orderBy: { numero: 'desc' }, take: 1, select: { enonce: true } },
        },
      });
      if (!ex || ex.genere || ex.competences.length > 0)
        return ex?.competences.map((c) => c.competenceId) ?? [];
      const cands = (await this.candidats(user.etablissementId, ex.matiereId)).filter(
        (c) => c.niveauOrdre <= ex.niveau.ordre,
      );
      if (cands.length === 0) return [];
      const enonce = ex.versions[0]?.enonce ?? '';
      const texte = `${ex.titre} ${enonce}`;

      let choisis = meilleuresCompetences(texte, cands, {
        seuil: SEUIL_LEXICAL,
        max: 2,
        niveauOrdre: ex.niveau.ordre,
      }).map((x) => x.id);

      const recent = ex.classeLe && Date.now() - ex.classeLe.getTime() < DELAI_RETENTATIVE_MS;
      if (choisis.length === 0 && utiliserIa && !recent) {
        choisis = await this.classerParIa(user, ex.titre, enonce, ex.niveau.nom, cands);
        await db.exercice.update({ where: { id: ex.id }, data: { classeLe: new Date() } });
      }
      if (choisis.length === 0) return [];
      await db.exerciceCompetence.createMany({
        data: choisis.map((competenceId) => ({ exerciceId: ex.id, competenceId, auto: true })),
        skipDuplicates: true,
      });
      return choisis;
    } catch (e) {
      this.log.warn(`lierExercice : ${e instanceof Error ? e.message : String(e)}`);
      return [];
    } finally {
      this.enCours.delete(cle);
    }
  }

  private async classerParIa(
    user: AuthUser,
    titre: string,
    enonce: string,
    niveau: string,
    cands: { id: string; libelle: string; niveauNom: string; niveauOrdre: number }[],
  ): Promise<string[]> {
    const liste = cands.slice(0, MAX_COMPETENCES_IA);
    try {
      const r = await this.ia.appeler<SortieClasser>(user, 'REMEDIATION', '/v1/parcours/classer', {
        matiere: 'matière scolaire',
        niveau_exercice: niveau,
        titre: titre.slice(0, 300),
        enonce: enonce.slice(0, 3000),
        competences: liste.map((c, i) => ({
          i: i + 1,
          libelle: c.libelle.slice(0, 200),
          niveau: c.niveauNom,
        })),
      });
      if (r.resultat.confiance < SEUIL_IA) return [];
      return r.resultat.numeros.map((n) => liste[n - 1]?.id).filter((x): x is string => !!x);
    } catch {
      return []; // IA indisponible : le système reste utilisable sans lien (secours).
    }
  }

  /** Relie une leçon publiée à des compétences (lexical seulement : titres de leçon et de cours). */
  async lierLecon(user: AuthUser, leconId: string): Promise<void> {
    const db = this.prisma.tenant(user.etablissementId);
    const l = await db.lecon.findFirst({
      where: { id: leconId },
      select: {
        titre: true,
        classeLe: true,
        competences: { select: { competenceId: true } },
        cours: { select: { titre: true, matiereId: true, niveau: { select: { ordre: true } } } },
      },
    });
    if (!l || l.competences.length > 0) return;
    const cands = (await this.candidats(user.etablissementId, l.cours.matiereId)).filter(
      (c) => c.niveauOrdre <= l.cours.niveau.ordre,
    );
    const choisis = meilleuresCompetences(`${l.titre} ${l.cours.titre}`, cands, {
      seuil: SEUIL_LEXICAL,
      max: 2,
      niveauOrdre: l.cours.niveau.ordre,
    });
    await db.lecon.update({ where: { id: leconId }, data: { classeLe: new Date() } });
    if (choisis.length === 0) return;
    await db.leconCompetence.createMany({
      data: choisis.map((c) => ({ leconId, competenceId: c.id, auto: true })),
      skipDuplicates: true,
    });
  }

  /**
   * Déduit les prérequis d'une matière : lexical d'abord (gratuit), puis une seule requête IA pour
   * toute la matière. Au plus une analyse par matière et par 30 jours. N'écrase jamais un prérequis
   * existant. Renvoie le nombre de liens créés.
   */
  async deduirePrerequis(user: AuthUser, matiereId: string, forcer = false): Promise<number> {
    const cle = `pre:${matiereId}`;
    if (this.enCours.has(cle)) return 0;
    this.enCours.add(cle);
    try {
      const db = this.prisma.tenant(user.etablissementId);
      const limite = new Date(Date.now() - DELAI_PREREQUIS_MS);
      const recente = await db.competence.count({
        where: { matiereId, prerequisAnalysesLe: { gt: limite } },
      });
      if (recente > 0 && !forcer) return 0;
      const cands = await this.candidats(user.etablissementId, matiereId);
      if (cands.length < 2) return 0;

      const aCreer = new Map<string, { competenceId: string; prerequisId: string }>();
      const ajouter = (competenceId: string, prerequisId: string) =>
        aCreer.set(`${competenceId}>${prerequisId}`, { competenceId, prerequisId });

      for (const c of cands)
        for (const p of prerequisProbables(c, cands, { seuil: 0.6, max: 2 })) ajouter(c.id, p);

      try {
        const r = await this.ia.appeler<SortiePrerequis>(
          user,
          'REMEDIATION',
          '/v1/parcours/prerequis',
          {
            matiere: 'matière scolaire',
            competences: cands.slice(0, 150).map((c, i) => ({
              i: i + 1,
              libelle: c.libelle.slice(0, 200),
              niveau: c.niveauNom,
              rang: c.niveauOrdre,
            })),
          },
        );
        for (const l of r.resultat.liens) {
          const a = cands[l.competence - 1];
          const b = cands[l.prerequis - 1];
          if (a && b && b.niveauOrdre < a.niveauOrdre) ajouter(a.id, b.id);
        }
      } catch {
        // Secours : le lexical suffit.
      }

      if (aCreer.size > 0)
        await db.competencePrerequis.createMany({
          data: [...aCreer.values()].map((x) => ({
            ...x,
            etablissementId: user.etablissementId,
            auto: true,
          })),
          skipDuplicates: true,
        });
      await db.competence.updateMany({
        where: { matiereId },
        data: { prerequisAnalysesLe: new Date() },
      });
      return aCreer.size;
    } catch (e) {
      this.log.warn(`deduirePrerequis : ${e instanceof Error ? e.message : String(e)}`);
      return 0;
    } finally {
      this.enCours.delete(cle);
    }
  }

  /** Analyse complète de l'établissement (bouton « Analyser maintenant » du personnel). */
  async analyserTout(user: AuthUser, utiliserIa: boolean) {
    const db = this.prisma.tenant(user.etablissementId);
    const exercices = await db.exercice.findMany({
      where: { genere: false, statut: 'PUBLIE', competences: { none: {} } },
      select: { id: true },
      take: 200,
    });
    let exercicesLies = 0;
    for (const e of exercices)
      if ((await this.lierExercice(user, e.id, utiliserIa)).length > 0) exercicesLies++;

    const lecons = await db.lecon.findMany({
      where: {
        versionPublieeId: { not: null },
        competences: { none: {} },
        cours: { statut: 'PUBLIE', deletedAt: null },
      },
      select: { id: true },
      take: 500,
    });
    for (const l of lecons) await this.lierLecon(user, l.id);
    const leconsLiees = await db.lecon.count({
      where: { id: { in: lecons.map((l) => l.id) }, competences: { some: {} } },
    });

    const matieres = await db.competence.findMany({
      distinct: ['matiereId'],
      select: { matiereId: true },
    });
    let prerequis = 0;
    for (const m of matieres) prerequis += await this.deduirePrerequis(user, m.matiereId, true);
    return {
      exercicesAnalyses: exercices.length,
      exercicesLies,
      leconsAnalysees: lecons.length,
      leconsLiees,
      prerequisCrees: prerequis,
    };
  }
}
