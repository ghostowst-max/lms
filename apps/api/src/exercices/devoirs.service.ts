import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import {
  contenuExerciceSchema,
  creerDevoirSchema,
  evaluationManuelleSchema,
  modifierDevoirSchema,
} from '@lms/shared';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/auth-user';
import { PrismaService } from '../prisma/prisma.service';
import { TenantClient } from '../prisma/tenant';

type Creer = z.infer<typeof creerDevoirSchema>;
type Modifier = z.infer<typeof modifierDevoirSchema>;
type Evaluation = z.infer<typeof evaluationManuelleSchema>;

const arrondi = (n: number): number => Math.round(n * 100) / 100;
const META_DEVOIR = {
  matiere: { select: { nom: true, code: true } },
  classe: { select: { nom: true, niveau: { select: { id: true, nom: true } } } },
} satisfies Prisma.DevoirInclude;

interface LigneDetail {
  exerciceId: string;
  sur: number;
  /** Points obtenus ; null tant que la correction manuelle est attendue. */
  points: number | null;
  statut: 'NON_RENDU' | 'CORRECT' | 'PARTIEL' | 'INCORRECT' | 'EN_ATTENTE';
  tentatives: number;
  traceId: string | null;
  commentaire: string | null;
}

@Injectable()
export class DevoirsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private db(user: AuthUser): TenantClient {
    return this.prisma.tenant(user.etablissementId);
  }

  // ---------------------------------------------------------------------------
  // Création et gestion (enseignant auteur, administrateur)
  // ---------------------------------------------------------------------------

  async creer(user: AuthUser, dto: Creer) {
    const db = this.db(user);
    const [classe, matiere] = await Promise.all([
      db.classe.findFirst({ where: { id: dto.classeId } }),
      db.matiere.findFirst({ where: { id: dto.matiereId } }),
    ]);
    if (!classe) throw new BadRequestException('Classe inconnue');
    if (!matiere) throw new BadRequestException('Matière inconnue');
    if (user.role === 'ENSEIGNANT') {
      const affecte = await db.affectation.count({
        where: { enseignantId: user.id, classeId: dto.classeId, matiereId: dto.matiereId },
      });
      if (affecte === 0) throw new ForbiddenException('Classe/matière non affectée');
    }
    const items = await this.figerItems(user, dto.items);
    const devoir = await db.$transaction(async (tx) => {
      const d = await tx.devoir.create({
        data: {
          etablissementId: user.etablissementId,
          auteurId: user.id,
          classeId: dto.classeId,
          matiereId: dto.matiereId,
          titre: dto.titre,
          consigne: dto.consigne ?? null,
          ouvreLe: new Date(dto.ouvreLe),
          fermeLe: new Date(dto.fermeLe),
        },
      });
      await tx.devoirExercice.createMany({
        data: items.map((it, i) => ({ ...it, devoirId: d.id, ordre: i })),
      });
      return d;
    });
    await this.log(user, 'DEVOIR_CREATE', devoir.id);
    return this.detail(user, devoir.id);
  }

  /** Les exercices doivent être publiés ; leur version courante est épinglée. */
  private async figerItems(user: AuthUser, items: Creer['items']) {
    const db = this.db(user);
    const exercices = await db.exercice.findMany({
      where: { id: { in: items.map((i) => i.exerciceId) }, statut: 'PUBLIE' },
    });
    if (exercices.length !== items.length)
      throw new BadRequestException('Exercice inconnu ou non publié');
    const versions = await db.exerciceVersion.findMany({
      where: { OR: exercices.map((e) => ({ exerciceId: e.id, numero: e.versionCourante })) },
    });
    return items.map((it) => {
      const v = versions.find((x) => x.exerciceId === it.exerciceId);
      if (!v) throw new BadRequestException('Version introuvable');
      return { exerciceId: it.exerciceId, exerciceVersionId: v.id, points: it.points };
    });
  }

  private async modifiable(user: AuthUser, id: string) {
    const d = await this.db(user).devoir.findFirst({ where: { id } });
    if (!d) throw new NotFoundException('Devoir introuvable');
    // Les devoirs d'un collegue ne sont pas visibles : meme reponse que la lecture.
    if (user.role !== 'ADMINISTRATEUR' && d.auteurId !== user.id)
      throw new NotFoundException('Devoir introuvable');
    return d;
  }

  async modifier(user: AuthUser, id: string, dto: Modifier) {
    const d = await this.modifiable(user, id);
    const ouvert = new Date() >= d.ouvreLe;
    if (ouvert && (dto.items || dto.ouvreLe))
      throw new ConflictException('Barème et ouverture figés une fois le devoir ouvert');
    const ouvreLe = dto.ouvreLe ? new Date(dto.ouvreLe) : d.ouvreLe;
    const fermeLe = dto.fermeLe ? new Date(dto.fermeLe) : d.fermeLe;
    if (fermeLe <= ouvreLe) throw new BadRequestException('La clôture doit suivre l’ouverture');
    const items = dto.items ? await this.figerItems(user, dto.items) : null;
    await this.db(user).$transaction(async (tx) => {
      await tx.devoir.update({
        where: { id },
        data: {
          titre: dto.titre,
          consigne: dto.consigne,
          ouvreLe,
          fermeLe,
          version: { increment: 1 },
        },
      });
      if (items) {
        await tx.devoirExercice.deleteMany({ where: { devoirId: id } });
        await tx.devoirExercice.createMany({
          data: items.map((it, i) => ({ ...it, devoirId: id, ordre: i })),
        });
      }
    });
    await this.log(user, 'DEVOIR_UPDATE', id);
    return this.detail(user, id);
  }

  async supprimer(user: AuthUser, id: string) {
    await this.modifiable(user, id);
    await this.db(user).devoir.update({ where: { id }, data: { deletedAt: new Date() } });
    await this.log(user, 'DEVOIR_DELETE', id);
  }

  // ---------------------------------------------------------------------------
  // Lecture
  // ---------------------------------------------------------------------------

  async lister(user: AuthUser) {
    const db = this.db(user);
    const where: Prisma.DevoirWhereInput =
      user.role === 'ELEVE'
        ? {
            ouvreLe: { lte: new Date() },
            classe: { inscriptions: { some: { eleveId: user.id, active: true, deletedAt: null } } },
          }
        : user.role === 'ENSEIGNANT'
          ? { auteurId: user.id }
          : {};
    const rows = await db.devoir.findMany({
      where,
      orderBy: { fermeLe: 'desc' },
      include: { ...META_DEVOIR, items: { select: { points: true } } },
    });
    return rows.map((d) => ({
      id: d.id,
      titre: d.titre,
      consigne: d.consigne,
      classeId: d.classeId,
      classe: d.classe,
      matiereId: d.matiereId,
      matiere: d.matiere,
      ouvreLe: d.ouvreLe,
      fermeLe: d.fermeLe,
      nbExercices: d.items.length,
      totalPoints: arrondi(d.items.reduce((s, i) => s + i.points, 0)),
    }));
  }

  /** Charge un devoir visible par l'utilisateur (élève : inscrit et devoir ouvert). */
  async visible(user: AuthUser, id: string) {
    const d = await this.db(user).devoir.findFirst({
      where: { id },
      include: { ...META_DEVOIR, items: { orderBy: { ordre: 'asc' } } },
    });
    if (!d) throw new NotFoundException('Devoir introuvable');
    if (user.role === 'ELEVE') {
      const inscrit = await this.db(user).inscription.count({
        where: { eleveId: user.id, classeId: d.classeId, active: true },
      });
      if (!inscrit || new Date() < d.ouvreLe) throw new NotFoundException('Devoir introuvable');
    } else if (user.role === 'ENSEIGNANT' && d.auteurId !== user.id) {
      throw new NotFoundException('Devoir introuvable');
    }
    return d;
  }

  async detail(user: AuthUser, id: string) {
    const d = await this.visible(user, id);
    const [exercices, versions] = await Promise.all([
      this.db(user).exercice.findMany({
        where: { id: { in: d.items.map((i) => i.exerciceId) } },
        select: { id: true, titre: true, type: true },
      }),
      // Version épinglée : son nombre d'essais permis dit à l'élève s'il peut encore jouer.
      this.db(user).exerciceVersion.findMany({
        where: { id: { in: d.items.map((i) => i.exerciceVersionId) } },
        select: { id: true, tentativesMax: true },
      }),
    ]);
    const base = {
      id: d.id,
      titre: d.titre,
      consigne: d.consigne,
      classeId: d.classeId,
      classe: d.classe,
      matiereId: d.matiereId,
      matiere: d.matiere,
      ouvreLe: d.ouvreLe,
      fermeLe: d.fermeLe,
      ouvert: new Date() >= d.ouvreLe && new Date() <= d.fermeLe,
      items: d.items.map((i) => ({
        exerciceId: i.exerciceId,
        points: i.points,
        titre: exercices.find((e) => e.id === i.exerciceId)?.titre ?? '',
        type: exercices.find((e) => e.id === i.exerciceId)?.type ?? null,
        tentativesMax: versions.find((v) => v.id === i.exerciceVersionId)?.tentativesMax ?? null,
      })),
    };
    if (user.role !== 'ELEVE') return base;
    const [moi] = await this.calculer(user, d, [user.id]);
    return { ...base, mesResultats: moi ?? null };
  }

  async exerciceStudio(user: AuthUser, devoirId: string, exerciceId: string) {
    const devoir = await this.visible(user, devoirId);
    const item = devoir.items.find((i) => i.exerciceId === exerciceId);
    if (!item) throw new NotFoundException('Exercice introuvable dans ce devoir');
    return { devoirId, versionId: item.exerciceVersionId };
  }

  // ---------------------------------------------------------------------------
  // Résultats, correction manuelle, export
  // ---------------------------------------------------------------------------

  /** Notes d'un lot d'élèves : dernière tentative de chacun, correction manuelle prioritaire. */
  async calculer(
    user: AuthUser,
    d: { id: string; items: { exerciceId: string; points: number }[] },
    eleveIds: string[],
  ) {
    const db = this.db(user);
    const traces = await db.traceApprentissage.findMany({
      where: { devoirId: d.id, eleveId: { in: eleveIds } },
      orderBy: { tentative: 'asc' },
    });
    const evals = await db.evaluationManuelle.findMany({
      where: { traceId: { in: traces.map((t) => t.id) } },
      orderBy: { createdAt: 'asc' },
    });
    const evalParTrace = new Map(evals.map((e) => [e.traceId, e])); // la plus récente écrase

    return eleveIds.map((eleveId) => {
      const details: LigneDetail[] = d.items.map((it) => {
        const siennes = traces.filter(
          (t) => t.eleveId === eleveId && t.exerciceId === it.exerciceId,
        );
        const derniere = siennes[siennes.length - 1];
        if (!derniere) {
          return {
            exerciceId: it.exerciceId,
            sur: it.points,
            points: 0,
            statut: 'NON_RENDU',
            tentatives: 0,
            traceId: null,
            commentaire: null,
          };
        }
        const ev = evalParTrace.get(derniere.id);
        const points = ev
          ? Math.min(ev.points, it.points)
          : derniere.resultat === 'EN_ATTENTE'
            ? null
            : arrondi(derniere.score * it.points);
        return {
          exerciceId: it.exerciceId,
          sur: it.points,
          points,
          statut: derniere.resultat,
          tentatives: siennes.length,
          traceId: derniere.id,
          commentaire: ev?.commentaire ?? null,
        };
      });
      return {
        eleveId,
        details,
        total: arrondi(details.reduce((s, l) => s + (l.points ?? 0), 0)),
        sur: arrondi(d.items.reduce((s, i) => s + i.points, 0)),
        enAttente: details.some((l) => l.points === null),
      };
    });
  }

  async resultats(user: AuthUser, id: string) {
    const d = await this.visible(user, id);
    const inscrits = await this.db(user).inscription.findMany({
      where: { classeId: d.classeId, active: true },
      include: { eleve: { select: { id: true, prenom: true, nom: true } } },
    });
    inscrits.sort((a, b) => a.eleve.nom.localeCompare(b.eleve.nom, 'fr'));
    const notes = await this.calculer(
      user,
      d,
      inscrits.map((i) => i.eleve.id),
    );
    return notes.map((n, i) => ({
      ...n,
      prenom: inscrits[i]?.eleve.prenom ?? '',
      nom: inscrits[i]?.eleve.nom ?? '',
    }));
  }

  /** Réponses en attente de correction manuelle (dernière tentative, sans évaluation). */
  async aCorriger(user: AuthUser, id: string) {
    const d = await this.visible(user, id);
    const lignes = await this.resultats(user, id);
    const attendus = lignes.flatMap((l) =>
      l.details.filter((x) => x.points === null && x.traceId).map((x) => ({ l, x })),
    );
    const traces = await this.db(user).traceApprentissage.findMany({
      where: { id: { in: attendus.map((a) => a.x.traceId as string) } },
      include: { exerciceVersion: true },
    });
    return attendus.map(({ l, x }) => {
      const t = traces.find((tr) => tr.id === x.traceId);
      const contenu = t ? contenuExerciceSchema.safeParse(t.exerciceVersion.contenu) : null;
      return {
        traceId: x.traceId,
        eleveId: l.eleveId,
        prenom: l.prenom,
        nom: l.nom,
        exerciceId: x.exerciceId,
        sur: x.sur,
        enonce: t?.exerciceVersion.enonce ?? '',
        criteres: contenu?.success && contenu.data.type === 'OUVERTE' ? contenu.data.criteres : [],
        reponse: t?.reponse ?? null,
        devoirId: d.id,
      };
    });
  }

  async evaluer(user: AuthUser, traceId: string, dto: Evaluation) {
    const db = this.db(user);
    const trace = await db.traceApprentissage.findFirst({ where: { id: traceId } });
    if (!trace?.devoirId) throw new NotFoundException('Trace introuvable');
    const d = await this.modifiable(user, trace.devoirId); // auteur du devoir ou admin
    const item = await db.devoirExercice.findFirst({
      where: { devoirId: d.id, exerciceId: trace.exerciceId },
    });
    if (!item) throw new NotFoundException('Trace introuvable');
    if (dto.points > item.points)
      throw new BadRequestException(`Maximum ${item.points} points pour cet exercice`);
    const ev = await db.evaluationManuelle.create({
      data: {
        etablissementId: user.etablissementId,
        traceId,
        evaluateurId: user.id,
        points: dto.points,
        commentaire: dto.commentaire ?? null,
      },
    });
    await this.audit.log({
      etablissementId: user.etablissementId,
      acteurId: user.id,
      action: 'TRACE_EVALUEE',
      cibleType: 'TraceApprentissage',
      cibleId: traceId,
      details: { devoirId: d.id, points: dto.points },
    });
    return { id: ev.id, traceId, points: ev.points, commentaire: ev.commentaire };
  }

  /** Export CSV (séparateur « ; », BOM UTF-8 pour Excel) avec neutralisation des formules. */
  async exporterNotes(user: AuthUser, id: string): Promise<string> {
    const d = await this.visible(user, id);
    const lignes = await this.resultats(user, id);
    const exercices = await this.db(user).exercice.findMany({
      where: { id: { in: d.items.map((i) => i.exerciceId) } },
      select: { id: true, titre: true },
    });
    const cell = (v: string | number | null): string => {
      let s = v === null ? '' : String(v);
      if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // injection de formule (tableur)
      return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const entete = [
      'Nom',
      'Prénom',
      ...d.items.map(
        (i) => `${exercices.find((e) => e.id === i.exerciceId)?.titre ?? ''} (/${i.points})`,
      ),
      'Total',
      'Sur',
      'En attente de correction',
    ];
    const corps = lignes.map((l) => [
      l.nom,
      l.prenom,
      ...l.details.map((x) => x.points),
      l.total,
      l.sur,
      l.enAttente ? 'oui' : 'non',
    ]);
    await this.log(user, 'DEVOIR_EXPORT', id);
    return '﻿' + [entete, ...corps].map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n';
  }

  private log(user: AuthUser, action: string, id: string) {
    return this.audit.log({
      etablissementId: user.etablissementId,
      acteurId: user.id,
      action,
      cibleType: 'Devoir',
      cibleId: id,
    });
  }
}
