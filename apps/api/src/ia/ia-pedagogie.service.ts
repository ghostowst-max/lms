import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { z } from 'zod';
import {
  brouillonExerciceIaSchema,
  generationExerciceIaSchema,
  TYPE_PAR_MODELE,
  CorrectionIa,
  devoirQcmIaSchema,
  leconIaSchema,
  type NoeudDoc,
  validerContenu,
  RemarquesIa,
} from '@lms/shared';
import { AuthUser } from '../common/auth-user';
import { DevoirsService } from '../exercices/devoirs.service';
import { ExercicesService } from '../exercices/exercices.service';
import { verifierContenu } from '../exercices/validation';
import { PrismaService } from '../prisma/prisma.service';
import { IaService, UsageIA } from './ia.service';
import { LeconIa, leconEnDocument } from './lecon-doc';
import { bonneReponse, reponseEleve } from './reponses-texte';

type DevoirQcm = z.output<typeof devoirQcmIaSchema>;
type LeconEntree = z.output<typeof leconIaSchema>;

export function texteUnite(doc: NoeudDoc): string {
  const blocs: string[] = [];
  for (const bloc of doc.content ?? []) {
    const texte = (n: NoeudDoc): string => n.text ?? n.content?.map(texte).join(' ') ?? '';
    const ligne = texte(bloc).trim();
    if (ligne) blocs.push(ligne);
  }
  return blocs.join('\n').slice(0, 6000);
}

/**
 * Usages pédagogiques de l'IA branchés sur les vrais devoirs :
 * - transformer un QCM généré en exercices publiés + devoir pour une classe ;
 * - rédiger des remarques sur les résultats d'un élève à un devoir (aucune identité envoyée au
 *   modèle : seulement énoncés, bonnes réponses, réponses et résultats).
 */
@Injectable()
export class IaPedagogieService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ia: IaService,
    private readonly exercices: ExercicesService,
    private readonly devoirs: DevoirsService,
  ) {}

  async genererExercice(user: AuthUser, dto: z.output<typeof generationExerciceIaSchema>) {
    const { matiere, niveau } = await this.exercices.contexteCreation(user, {
      matiereId: dto.matiereId,
      niveauId: dto.niveauId,
      competenceIds: [],
    });
    const { modele, sujet, difficulte, langue, consignes } = dto;
    const unite = dto.leconId
      ? await this.exercices.unitePourExercice(user, dto.leconId, dto.matiereId, dto.niveauId)
      : null;
    const r = await this.ia.appeler<{ resultat: unknown; usage: UsageIA }>(
      user,
      'GENERATION',
      '/v1/exercices',
      {
        modele,
        sujet,
        difficulte,
        langue,
        consignes,
        matiere,
        niveau,
        contexte: unite
          ? {
              cours: unite.cours,
              section: unite.chapitre.module.titre,
              sous_section: unite.chapitre.titre,
              unite: unite.titre,
              contenu: texteUnite(unite.brouillon as unknown as NoeudDoc),
            }
          : undefined,
      },
    );
    const brouillon = brouillonExerciceIaSchema.safeParse(r.resultat);
    if (
      !brouillon.success ||
      brouillon.data.contenu.type !== TYPE_PAR_MODELE[modele] ||
      verifierContenu(brouillon.data.contenu, []).length
    ) {
      throw new BadRequestException({
        code: 'REPONSE_INVALIDE',
        message: 'Exercice généré invalide',
      });
    }
    return { ...brouillon.data, contenu: { ...brouillon.data.contenu, modele } };
  }

  async qcmEnDevoir(user: AuthUser, dto: DevoirQcm) {
    const db = this.prisma.tenant(user.etablissementId);
    const classe = await db.classe.findFirst({
      where: { id: dto.classeId },
      select: { niveauId: true },
    });
    if (!classe) throw new BadRequestException('Classe inconnue');
    // Droits vérifiés AVANT de créer les exercices (pas d'exercices orphelins si refus).
    if (user.role === 'ENSEIGNANT') {
      const affecte = await db.affectation.count({
        where: { enseignantId: user.id, classeId: dto.classeId, matiereId: dto.matiereId },
      });
      if (affecte === 0)
        throw new ForbiddenException('Classe ou matière non affectée à cet enseignant');
    }
    const ids: string[] = [];
    for (const [i, q] of dto.questions.entries()) {
      const ex = await this.exercices.creer(user, {
        titre: `${dto.titre.slice(0, 180)} — Q${i + 1}`,
        matiereId: dto.matiereId,
        niveauId: classe.niveauId,
        difficulte: 'MOYEN',
        tags: ['ia', 'qcm-ia', ...(q.notion ? [`notion:${q.notion.slice(0, 33)}`] : [])],
        competenceIds: [],
        enonce: q.enonce,
        contenu: {
          type: 'QCM_UNIQUE',
          options: q.options.map((texte, j) => ({ id: `o${j + 1}`, texte })),
          bonne: `o${q.bonne + 1}`,
        },
        indices: [],
        explication: q.explication || undefined,
        // Un seul essai : l'enseignant voit la vraie première réponse de l'élève.
        tentativesMax: 1,
        dureeMaxSec: null,
        parametres: [],
      });
      await this.exercices.publier(user, ex.id, { entrainement: false });
      ids.push(ex.id);
    }
    const d = await this.devoirs.creer(user, {
      titre: dto.titre,
      consigne: dto.consigne,
      classeId: dto.classeId,
      matiereId: dto.matiereId,
      ouvreLe: new Date(Date.now() - 60_000).toISOString(),
      fermeLe: dto.fermeLe,
      items: ids.map((exerciceId) => ({ exerciceId, points: 1 })),
    });
    return { devoirId: d.id, exercices: ids.length };
  }

  /**
   * Proposition de correction d'une réponse ouverte « à corriger » d'un devoir : note sur les points
   * de l'exercice + commentaire. Rien n'est enregistré : l'enseignant valide (ou modifie) ensuite
   * par la correction manuelle habituelle (`EvaluationManuelle`).
   */
  async propositionCorrection(user: AuthUser, traceId: string) {
    const db = this.prisma.tenant(user.etablissementId);
    const trace = await db.traceApprentissage.findFirst({
      where: { id: traceId },
      select: { devoirId: true },
    });
    if (!trace?.devoirId) throw new NotFoundException('Réponse introuvable');
    // `aCorriger` applique les droits du devoir et ne garde que les réponses encore en attente.
    const copie = (await this.devoirs.aCorriger(user, trace.devoirId)).find(
      (c) => c.traceId === traceId,
    );
    if (!copie)
      throw new BadRequestException({
        code: 'DEJA_CORRIGEE',
        message: 'Cette réponse est déjà corrigée.',
      });
    const texte = (copie.reponse as { texte?: unknown } | null)?.texte;
    const d = await db.devoir.findFirst({
      where: { id: trace.devoirId },
      select: { classe: { select: { niveau: { select: { nom: true } } } } },
    });
    const r = await this.ia.appeler<{ resultat: CorrectionIa; usage: UsageIA }>(
      user,
      'CORRECTION',
      '/v1/corriger',
      {
        consigne: copie.enonce.slice(0, 2000) || '(consigne non fournie)',
        ...(copie.criteres.length ? { attendu: copie.criteres.join('\n').slice(0, 2000) } : {}),
        reponse: typeof texte === 'string' ? texte.slice(0, 4000) : '',
        bareme: copie.sur,
        ...(d ? { niveau: d.classe.niveau.nom.slice(0, 40) } : {}),
      },
    );
    return { ...r, sur: copie.sur };
  }

  async remarquesEleve(user: AuthUser, devoirId: string, eleveId: string) {
    // `resultats` applique les droits (auteur du devoir, administrateur, responsable) : 404 sinon.
    const lignes = await this.devoirs.resultats(user, devoirId);
    const ligne = lignes.find((l) => l.eleveId === eleveId);
    if (!ligne) throw new NotFoundException('Élève introuvable dans ce devoir');
    if (ligne.details.every((x) => x.statut === 'NON_RENDU'))
      throw new BadRequestException({ code: 'RIEN_RENDU', message: 'Aucune réponse rendue.' });

    const db = this.prisma.tenant(user.etablissementId);
    const d = await db.devoir.findFirst({
      where: { id: devoirId },
      include: {
        items: { orderBy: { ordre: 'asc' } },
        matiere: { select: { nom: true } },
        classe: { select: { niveau: { select: { nom: true } } } },
      },
    });
    if (!d) throw new NotFoundException('Devoir introuvable');
    const traceIds = ligne.details.map((x) => x.traceId).filter((x): x is string => !!x);
    const [versions, traces] = await Promise.all([
      db.exerciceVersion.findMany({
        where: { id: { in: d.items.map((i) => i.exerciceVersionId) } },
        select: { id: true, enonce: true, contenu: true },
      }),
      db.traceApprentissage.findMany({
        where: { id: { in: traceIds } },
        select: { id: true, reponse: true },
      }),
    ]);

    const questions = d.items.map((it, i) => {
      const v = versions.find((x) => x.id === it.exerciceVersionId);
      const det = ligne.details.find((x) => x.exerciceId === it.exerciceId);
      const tr = det?.traceId ? traces.find((x) => x.id === det.traceId) : undefined;
      return {
        numero: i + 1,
        enonce: (v?.enonce ?? '').slice(0, 2000),
        bonne_reponse: v ? (bonneReponse(v.contenu)?.slice(0, 1000) ?? null) : null,
        reponse_eleve: tr ? reponseEleve(v?.contenu, tr.reponse) : null,
        resultat: det?.statut ?? 'NON_RENDU',
        points: det?.points ?? null,
        sur: it.points,
      };
    });

    const r = await this.ia.appeler<{ resultat: RemarquesIa; usage: UsageIA }>(
      user,
      'CORRECTION',
      '/v1/remarques',
      {
        titre: d.titre,
        matiere: d.matiere.nom,
        niveau: d.classe.niveau.nom,
        total: ligne.total,
        sur: ligne.sur,
        questions,
      },
    );
    return {
      ...r,
      eleve: { prenom: ligne.prenom, nom: ligne.nom },
      total: ligne.total,
      sur: ligne.sur,
      questions: questions.map((q) => ({
        numero: q.numero,
        enonce: q.enonce,
        resultat: q.resultat,
      })),
    };
  }

  /**
   * Leçon rédigée par l'IA, convertie en document de leçon et revalidée par la liste blanche.
   * Rien n'est enregistré ici : l'éditeur l'insère dans le brouillon (droits de la leçon appliqués
   * par la sauvegarde habituelle), l'enseignant relit puis publie.
   */
  async genererLecon(user: AuthUser, dto: LeconEntree) {
    const r = await this.ia.appeler<{ resultat: LeconIa; usage: UsageIA }>(
      user,
      'GENERATION',
      '/v1/lecon',
      dto,
    );
    const contenu = leconEnDocument(r.resultat);
    const problemes = validerContenu(contenu);
    if (problemes.length)
      throw new BadRequestException({
        code: 'REPONSE_INVALIDE',
        message: 'La leçon produite par l’IA n’est pas exploitable.',
      });
    return { contenu, usage: r.usage };
  }
}
