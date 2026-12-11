import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ExerciceVersion, Prisma } from '@prisma/client';
import { z } from 'zod';
import {
  contenuExerciceSchema,
  exercicesIncrustes,
  modeleExerciceSchema,
  type NoeudDoc,
  validerContenu,
  EnregistrerTraceInput,
  creerExerciceSchema,
  parametreVarianteSchema,
  publierExerciceSchema,
  rechercheExercicesSchema,
} from '@lms/shared';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/auth-user';
import { CoursService } from '../cours/cours.service';
import { PrismaService } from '../prisma/prisma.service';
import { TenantClient } from '../prisma/tenant';
import { contenuPublic, verifierContenu } from './validation';
import { leconPublieePourEleve } from '../cours/visibilite';
import { ParcoursService } from '../parcours/parcours.service';
import { genererValeurs, melanger, substituer } from './variantes';
import { corriger } from './correction';

type Creer = z.infer<typeof creerExerciceSchema>;
type Recherche = z.infer<typeof rechercheExercicesSchema>;
type Publier = z.infer<typeof publierExerciceSchema>;
type ContexteStudio = { leconId: string } | { devoirId: string; versionId: string };

const parametresDe = (json: unknown) => z.array(parametreVarianteSchema).parse(json ?? []);

function unitesAvecExercice(
  exerciceId: string,
  cours: Prisma.CoursWhereInput = {},
): Prisma.LeconWhereInput {
  return {
    chapitre: { deletedAt: null, module: { deletedAt: null } },
    cours: { ...cours, deletedAt: null },
    OR: [
      { exercices: { some: { exerciceId } } },
      {
        brouillon: {
          path: ['content'],
          array_contains: [{ type: 'exercice', attrs: { exerciceId } }],
        },
      },
    ],
  };
}

/** Graine d'une variante : reproductible pour (élève, version, tentative). */
export const graineVariante = (eleveId: string, versionId: string, tentative: number): string =>
  `${eleveId}:${versionId}:${tentative}`;

function preparerJeu(
  user: AuthUser,
  v: Pick<
    ExerciceVersion,
    'id' | 'contenu' | 'enonce' | 'parametres' | 'indices' | 'tentativesMax' | 'dureeMaxSec'
  >,
  tentative: number,
) {
  const graine = graineVariante(user.id, v.id, tentative);
  const valeurs = genererValeurs(parametresDe(v.parametres), graine);
  return {
    graine,
    contenu: substituer(contenuExerciceSchema.parse(v.contenu), valeurs),
    enonce: substituer(v.enonce, valeurs),
    indices: z.array(z.string()).parse(v.indices),
    valeurs,
  };
}

export interface AccesEleve {
  exerciceId: string;
  versionId: string;
  devoirId: string | null;
  leconId: string | null;
}

@Injectable()
export class ExercicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly cours: CoursService,
    private readonly parcours: ParcoursService,
  ) {}

  private db(user: AuthUser): TenantClient {
    return this.prisma.tenant(user.etablissementId);
  }

  // ---------------------------------------------------------------------------
  // Création / modification (enseignant, administrateur)
  // ---------------------------------------------------------------------------

  /** Vérifie matière, niveau, compétences (dans l'établissement) et droits sur la matière. */
  async contexteCreation(
    user: AuthUser,
    dto: Pick<Creer, 'matiereId' | 'niveauId' | 'competenceIds'>,
  ) {
    const db = this.db(user);
    const [matiere, niveau, nbComp] = await Promise.all([
      db.matiere.findFirst({ where: { id: dto.matiereId } }),
      db.niveau.findFirst({ where: { id: dto.niveauId } }),
      db.competence.count({
        where: {
          id: { in: dto.competenceIds },
          matiereId: dto.matiereId,
          niveauId: dto.niveauId,
        },
      }),
    ]);
    if (!matiere) throw new BadRequestException('Matière inconnue');
    if (!niveau) throw new BadRequestException('Niveau inconnu');
    if (nbComp !== new Set(dto.competenceIds).size)
      throw new BadRequestException('Compétence inconnue ou hors matière/niveau');
    if (user.role === 'ENSEIGNANT') {
      const affecte = await db.affectation.count({
        where: { enseignantId: user.id, matiereId: dto.matiereId },
      });
      if (affecte === 0) throw new ForbiddenException('Matière non affectée à cet enseignant');
    }
    return { matiere: matiere.nom, niveau: niveau.nom };
  }

  private async verifierReferences(user: AuthUser, dto: Creer): Promise<void> {
    await this.contexteCreation(user, dto);
    const problemes = verifierContenu(dto.contenu, dto.parametres);
    if (problemes.length) throw new BadRequestException(problemes);
  }

  async unitePourExercice(user: AuthUser, leconId: string, matiereId: string, niveauId: string) {
    const unite = await this.db(user).lecon.findFirst({
      where: { id: leconId, chapitre: { deletedAt: null, module: { deletedAt: null } } },
      select: {
        id: true,
        titre: true,
        version: true,
        brouillon: true,
        coursId: true,
        chapitre: { select: { titre: true, module: { select: { titre: true } } } },
      },
    });
    if (!unite) throw new NotFoundException('Unité introuvable');
    const { cours } = await this.cours.acces(user, unite.coursId, 'ajouter');
    if (cours.statut === 'ARCHIVE') throw new BadRequestException('Le cours est archivé');
    if (cours.matiereId !== matiereId || cours.niveauId !== niveauId)
      throw new BadRequestException('La matière et le niveau doivent correspondre à ceux du cours');
    return { ...unite, cours: cours.titre };
  }

  async creer(user: AuthUser, dto: Creer) {
    await this.verifierReferences(user, dto);
    const unite = dto.leconId
      ? await this.unitePourExercice(user, dto.leconId, dto.matiereId, dto.niveauId)
      : null;
    const db = this.db(user);
    const id = await db.$transaction(async (tx) => {
      const ex = await tx.exercice.create({
        data: {
          etablissementId: user.etablissementId,
          auteurId: user.id,
          matiereId: dto.matiereId,
          niveauId: dto.niveauId,
          titre: dto.titre,
          type: dto.contenu.type,
          difficulte: dto.difficulte,
          tags: [...new Set(dto.tags)],
        },
      });
      await tx.exerciceVersion.create({ data: this.versionData(user, ex.id, 1, dto) });
      await tx.exerciceCompetence.createMany({
        data: [...new Set(dto.competenceIds)].map((competenceId) => ({
          exerciceId: ex.id,
          competenceId,
        })),
      });
      if (unite) await this.insererDansUnite(tx, unite, ex);
      return ex.id;
    });
    await this.log(user, 'EXERCICE_CREATE', id);
    return this.detail(user, id);
  }

  async rattacher(user: AuthUser, id: string, leconId: string) {
    const ex = await this.modifiable(user, id);
    if (ex.statut === 'ARCHIVE') throw new BadRequestException('L’exercice est archivé');
    const unite = await this.unitePourExercice(user, leconId, ex.matiereId, ex.niveauId);
    if (await this.insererDansUnite(this.db(user), unite, ex)) {
      await this.log(user, 'EXERCICE_ATTACH', id, { leconId });
    }
    return this.detail(user, id);
  }

  private async insererDansUnite(
    db: Pick<TenantClient, 'lecon'>,
    unite: { id: string; version: number; brouillon: unknown },
    ex: { id: string; titre: string },
  ) {
    const doc = unite.brouillon as unknown as NoeudDoc;
    if (exercicesIncrustes(doc).includes(ex.id)) return false;
    const contenu: NoeudDoc = {
      ...doc,
      content: [
        ...(doc.content ?? []),
        {
          type: 'exercice',
          attrs: { exerciceId: ex.id, titre: ex.titre },
        },
      ],
    };
    const erreurs = validerContenu(contenu);
    if (erreurs.length) throw new BadRequestException(erreurs);
    const maj = await db.lecon.updateMany({
      where: { id: unite.id, version: unite.version },
      data: { brouillon: contenu as unknown as Prisma.InputJsonValue, version: { increment: 1 } },
    });
    if (maj.count !== 1) throw new ConflictException('L’unité a été modifiée. Réessayez.');
    return true;
  }

  private versionData(
    user: AuthUser,
    exerciceId: string,
    numero: number,
    dto: Creer,
  ): Prisma.ExerciceVersionUncheckedCreateInput {
    return {
      etablissementId: user.etablissementId,
      exerciceId,
      numero,
      enonce: dto.enonce,
      contenu: dto.contenu as Prisma.InputJsonValue,
      indices: dto.indices,
      parametres: dto.parametres as Prisma.InputJsonValue,
      explication: dto.explication ?? null,
      tentativesMax: dto.tentativesMax,
      dureeMaxSec: dto.dureeMaxSec,
    };
  }

  /** Charge un exercice et vérifie que l'utilisateur peut le modifier (auteur ou admin). */
  private async modifiable(user: AuthUser, id: string) {
    const ex = await this.db(user).exercice.findFirst({ where: { id } });
    if (!ex) throw new NotFoundException('Exercice introuvable');
    if (user.role !== 'ADMINISTRATEUR' && ex.auteurId !== user.id) {
      // Le brouillon d'un collegue n'existe pas pour les autres : meme reponse que la lecture.
      if (ex.statut !== 'PUBLIE') throw new NotFoundException('Exercice introuvable');
      throw new ForbiddenException('Seul l’auteur peut modifier cet exercice');
    }
    return ex;
  }

  async modifier(user: AuthUser, id: string, dto: Creer) {
    const ex = await this.modifiable(user, id);
    if (dto.contenu.type !== ex.type)
      throw new BadRequestException('Le type d’un exercice ne peut pas changer');
    await this.verifierReferences(user, dto);
    const db = this.db(user);
    await db.$transaction(async (tx) => {
      const numero = ex.versionCourante + 1;
      await tx.exerciceVersion.create({ data: this.versionData(user, id, numero, dto) });
      await tx.exercice.update({
        where: { id },
        data: {
          matiereId: dto.matiereId,
          niveauId: dto.niveauId,
          titre: dto.titre,
          difficulte: dto.difficulte,
          tags: [...new Set(dto.tags)],
          versionCourante: numero,
          version: { increment: 1 },
        },
      });
      await tx.exerciceCompetence.deleteMany({ where: { exerciceId: id } });
      await tx.exerciceCompetence.createMany({
        data: [...new Set(dto.competenceIds)].map((competenceId) => ({
          exerciceId: id,
          competenceId,
        })),
      });
    });
    await this.log(user, 'EXERCICE_UPDATE', id, { version: ex.versionCourante + 1 });
    return this.detail(user, id);
  }

  async publier(user: AuthUser, id: string, dto: Publier) {
    const ex = await this.modifiable(user, id);
    if (ex.statut === 'ARCHIVE') throw new ConflictException('Exercice archivé');
    await this.db(user).exercice.update({
      where: { id },
      data: { statut: 'PUBLIE', entrainement: dto.entrainement, version: { increment: 1 } },
    });
    await this.log(user, 'EXERCICE_PUBLISH', id, { entrainement: dto.entrainement });
    return this.detail(user, id);
  }

  async archiver(user: AuthUser, id: string) {
    await this.modifiable(user, id);
    await this.db(user).exercice.update({
      where: { id },
      data: { statut: 'ARCHIVE', entrainement: false, version: { increment: 1 } },
    });
    await this.log(user, 'EXERCICE_ARCHIVE', id);
  }

  async supprimer(user: AuthUser, id: string) {
    await this.modifiable(user, id);
    const db = this.db(user);
    const [dansDevoir, dansUnite] = await Promise.all([
      db.devoir.findFirst({ where: { items: { some: { exerciceId: id } } }, select: { id: true } }),
      db.lecon.findFirst({ where: unitesAvecExercice(id), select: { id: true } }),
    ]);
    if (dansDevoir) throw new ConflictException('Exercice utilisé dans un devoir');
    if (dansUnite) throw new ConflictException('Exercice utilisé dans une unité de cours');
    await db.exercice.update({ where: { id }, data: { deletedAt: new Date() } });
    await this.log(user, 'EXERCICE_DELETE', id);
  }

  // ---------------------------------------------------------------------------
  // Banque : recherche et lecture (personnel)
  // ---------------------------------------------------------------------------

  async rechercher(user: AuthUser, q: Recherche) {
    const where: Prisma.ExerciceWhereInput = {
      matiereId: q.matiereId,
      niveauId: q.niveauId,
      type: q.type,
      difficulte: q.difficulte,
      statut: q.statut,
      entrainement: q.entrainement,
      // Les ressources générées par l'IA restent hors banque tant qu'un enseignant ne les a pas validées.
      genere: false,
      updatedAt:
        q.depuis || q.avant
          ? {
              gte: q.depuis ? new Date(q.depuis) : undefined,
              lt: q.avant ? new Date(q.avant) : undefined,
            }
          : undefined,
      ...(q.q ? { titre: { contains: q.q, mode: 'insensitive' } } : {}),
      ...(q.tags.length ? { tags: { hasEvery: q.tags } } : {}),
      ...(q.competenceId ? { competences: { some: { competenceId: q.competenceId } } } : {}),
      ...(q.leconId ? { lecons: { some: { leconId: q.leconId } } } : {}),
      ...(q.mine ? { auteurId: user.id } : {}),
    };
    // Un enseignant voit la banque publiée + ses propres brouillons ; jamais ceux des autres.
    if (user.role === 'ENSEIGNANT') {
      where.AND = [{ OR: [{ statut: 'PUBLIE' }, { auteurId: user.id }] }];
    }
    const db = this.db(user);
    const [total, items] = await Promise.all([
      db.exercice.count({ where }),
      db.exercice.findMany({
        where,
        orderBy:
          q.tri === 'titre'
            ? [{ titre: 'asc' }, { id: 'asc' }]
            : [{ updatedAt: q.tri === 'ancien' ? 'asc' : 'desc' }, { id: 'asc' }],
        skip: (q.page - 1) * q.limit,
        take: q.limit,
        include: {
          competences: { select: { competenceId: true } },
          matiere: { select: { nom: true, code: true } },
          niveau: { select: { nom: true } },
        },
      }),
    ]);
    const versions = items.length
      ? await db.exerciceVersion.findMany({
          where: { OR: items.map((e) => ({ exerciceId: e.id, numero: e.versionCourante })) },
          select: { exerciceId: true, contenu: true },
        })
      : [];
    const modeles = new Map(
      versions.map(({ exerciceId, contenu }) => [
        exerciceId,
        modeleExerciceSchema.safeParse(
          contenu && typeof contenu === 'object' && !Array.isArray(contenu)
            ? contenu['modele']
            : undefined,
        ).data,
      ]),
    );
    return {
      total,
      page: q.page,
      items: items.map((e) => ({
        id: e.id,
        titre: e.titre,
        type: e.type,
        modele: modeles.get(e.id),
        difficulte: e.difficulte,
        tags: e.tags,
        statut: e.statut,
        entrainement: e.entrainement,
        matiereId: e.matiereId,
        niveauId: e.niveauId,
        matiere: e.matiere,
        niveau: e.niveau,
        auteurId: e.auteurId,
        versionCourante: e.versionCourante,
        competenceIds: e.competences.map((c) => c.competenceId),
        updatedAt: e.updatedAt,
      })),
    };
  }

  /** Vue complète (avec bonnes réponses) : auteur, administrateur, responsable pédagogique, ou
   *  tout enseignant pour un exercice publié (réutilisation de la banque). */
  async detail(user: AuthUser, id: string) {
    const ex = await this.db(user).exercice.findFirst({
      where: { id },
      include: {
        competences: {
          select: { competenceId: true, competence: { select: { code: true, libelle: true } } },
        },
        matiere: { select: { nom: true, code: true } },
        niveau: { select: { nom: true } },
      },
    });
    if (!ex) throw new NotFoundException('Exercice introuvable');
    if (user.role === 'ENSEIGNANT' && ex.auteurId !== user.id && ex.statut !== 'PUBLIE')
      throw new NotFoundException('Exercice introuvable');
    const db = this.db(user);
    const [v, unites] = await Promise.all([
      db.exerciceVersion.findFirst({ where: { exerciceId: id, numero: ex.versionCourante } }),
      db.lecon.findMany({
        where: unitesAvecExercice(
          id,
          user.role === 'ENSEIGNANT'
            ? { OR: [{ auteurId: user.id }, { partages: { some: { enseignantId: user.id } } }] }
            : {},
        ),
        orderBy: [{ cours: { titre: 'asc' } }, { ordre: 'asc' }],
        select: {
          id: true,
          titre: true,
          cours: { select: { id: true, titre: true } },
          chapitre: {
            select: { id: true, titre: true, module: { select: { id: true, titre: true } } },
          },
        },
      }),
    ]);
    if (!v) throw new NotFoundException('Version introuvable');
    return {
      id: ex.id,
      titre: ex.titre,
      type: ex.type,
      difficulte: ex.difficulte,
      tags: ex.tags,
      statut: ex.statut,
      entrainement: ex.entrainement,
      matiereId: ex.matiereId,
      niveauId: ex.niveauId,
      matiere: ex.matiere,
      niveau: ex.niveau,
      createdAt: ex.createdAt,
      updatedAt: ex.updatedAt,
      auteurId: ex.auteurId,
      competenceIds: ex.competences.map((c) => c.competenceId),
      competences: ex.competences.map((c) => ({ id: c.competenceId, ...c.competence })),
      emplacements: unites.map((u) => ({
        cours: u.cours,
        section: u.chapitre.module,
        sousSection: { id: u.chapitre.id, titre: u.chapitre.titre },
        unite: { id: u.id, titre: u.titre },
      })),
      version: {
        id: v.id,
        numero: v.numero,
        enonce: v.enonce,
        contenu: contenuExerciceSchema.parse(v.contenu),
        indices: v.indices,
        parametres: v.parametres,
        explication: v.explication,
        tentativesMax: v.tentativesMax,
        dureeMaxSec: v.dureeMaxSec,
      },
    };
  }

  // ---------------------------------------------------------------------------
  // Élève : accès, lecture sans réponses, indices
  // ---------------------------------------------------------------------------

  /**
   * Un élève peut jouer un exercice (a) dans un devoir ouvert de l'une de ses classes — la
   * version épinglée du devoir s'applique — ou (b) s'il est publié en entraînement libre.
   * `maintenant` sert à la fenêtre d'ouverture (date de la réponse pour une synchronisation
   * différée).
   */
  async resoudreAcces(
    user: AuthUser,
    exerciceId: string,
    devoirId: string | undefined,
    maintenant: Date,
    versionDemandee?: string,
    leconId?: string,
  ): Promise<AccesEleve> {
    const db = this.db(user);
    if (devoirId && leconId) throw new BadRequestException('Devoir et leçon ne se combinent pas');
    if (leconId) {
      // Exercice incrusté dans une leçon publiée visible par l'élève (version publiée du cours).
      const lecon = await leconPublieePourEleve(db, user.id, leconId);
      if (lecon) await this.parcours.verifierAcces(user, lecon.coursId);
      const incruste = lecon
        ? await db.leconExercice.findFirst({ where: { leconId, exerciceId } })
        : null;
      const ex = incruste
        ? await db.exercice.findFirst({ where: { id: exerciceId, statut: 'PUBLIE' } })
        : null;
      if (!ex) throw new NotFoundException('Exercice introuvable');
      const v = await db.exerciceVersion.findFirst({
        where: versionDemandee
          ? { id: versionDemandee, exerciceId }
          : { exerciceId, numero: ex.versionCourante },
      });
      if (!v) throw new NotFoundException('Version introuvable');
      return { exerciceId, versionId: v.id, devoirId: null, leconId };
    }
    if (devoirId) {
      const devoir = await db.devoir.findFirst({
        where: {
          id: devoirId,
          classe: { inscriptions: { some: { eleveId: user.id, active: true, deletedAt: null } } },
        },
        include: { items: { where: { exerciceId } } },
      });
      const item = devoir?.items[0];
      if (!devoir || !item) throw new NotFoundException('Devoir introuvable');
      if (maintenant < devoir.ouvreLe) throw new ForbiddenException('Devoir pas encore ouvert');
      if (maintenant > devoir.fermeLe) throw new ForbiddenException('Devoir clos');
      if (versionDemandee && versionDemandee !== item.exerciceVersionId)
        throw new NotFoundException('Version introuvable');
      return { exerciceId, versionId: item.exerciceVersionId, devoirId, leconId: null };
    }
    // Entraînement libre, OU exercice d'une remédiation en cours / d'une révision arrivée à échéance.
    const parcoursAutorise = await this.parcours.exerciceAutorise(
      user.etablissementId,
      user.id,
      exerciceId,
    );
    const ex = await db.exercice.findFirst({
      where: {
        id: exerciceId,
        statut: 'PUBLIE',
        ...(parcoursAutorise ? {} : { entrainement: true }),
      },
    });
    if (!ex) throw new NotFoundException('Exercice introuvable');
    const v = await db.exerciceVersion.findFirst({
      where: versionDemandee
        ? { id: versionDemandee, exerciceId }
        : { exerciceId, numero: ex.versionCourante },
    });
    if (!v) throw new NotFoundException('Version introuvable');
    return { exerciceId, versionId: v.id, devoirId: null, leconId: null };
  }

  async jouer(user: AuthUser, exerciceId: string, devoirId?: string, leconId?: string) {
    if (user.role !== 'ELEVE') throw new ForbiddenException('Réservé aux élèves');
    const acces = await this.resoudreAcces(
      user,
      exerciceId,
      devoirId,
      new Date(),
      undefined,
      leconId,
    );
    const db = this.db(user);
    const [ex, v, precedentes] = await Promise.all([
      db.exercice.findFirstOrThrow({ where: { id: exerciceId } }),
      db.exerciceVersion.findFirstOrThrow({ where: { id: acces.versionId } }),
      db.traceApprentissage.count({
        where: { eleveId: user.id, exerciceId, exerciceVersionId: acces.versionId },
      }),
    ]);
    if (v.tentativesMax !== null && precedentes >= v.tentativesMax)
      throw new ForbiddenException('Nombre de tentatives atteint');
    const tentative = precedentes + 1;
    const { contenu, enonce, indices, graine } = preparerJeu(user, v, tentative);
    return {
      exerciceId,
      exerciceVersionId: v.id,
      devoirId: acces.devoirId,
      leconId: acces.leconId,
      titre: ex.titre,
      type: ex.type,
      enonce,
      contenu: contenuPublic(contenu, (l) => melanger(l, graine)),
      modele: 'modele' in contenu ? contenu.modele : undefined,
      palette: 'palette' in contenu ? contenu.palette : undefined,
      nbIndices: indices.length,
      tentative,
      tentativesMax: v.tentativesMax,
      dureeMaxSec: v.dureeMaxSec,
    };
  }

  private async versionStudio(user: AuthUser, exerciceId: string, contexte?: ContexteStudio) {
    // La version épinglée provient du devoir autorisé, jamais de la requête du navigateur.
    if (contexte && 'versionId' in contexte) {
      const version = await this.db(user).exerciceVersion.findFirst({
        where: { id: contexte.versionId, exerciceId, exercice: { deletedAt: null } },
        include: { exercice: { select: { titre: true, type: true } } },
      });
      if (!version) throw new NotFoundException('Version introuvable');
      return { ...version.exercice, version };
    }
    const ex = await this.detail(user, exerciceId);
    if (contexte && ex.statut === 'ARCHIVE') throw new NotFoundException('Exercice introuvable');
    return ex;
  }

  async jouerStudio(user: AuthUser, exerciceId: string, contexte?: ContexteStudio) {
    const ex = await this.versionStudio(user, exerciceId, contexte);
    const v = ex.version;
    const { contenu, enonce, indices, graine, valeurs } = preparerJeu(user, v, 1);
    return {
      exerciceId,
      exerciceVersionId: v.id,
      devoirId: contexte && 'devoirId' in contexte ? contexte.devoirId : null,
      leconId: contexte && 'leconId' in contexte ? contexte.leconId : null,
      titre: ex.titre,
      type: ex.type,
      enonce,
      contenu: contenuPublic(contenu, (l) => melanger(l, graine)),
      modele: 'modele' in contenu ? contenu.modele : undefined,
      palette: 'palette' in contenu ? contenu.palette : undefined,
      nbIndices: indices.length,
      indicesStudio: substituer(indices, valeurs),
      tentative: 1,
      tentativesMax: v.tentativesMax,
      dureeMaxSec: v.dureeMaxSec,
    };
  }

  async corrigerStudio(
    user: AuthUser,
    exerciceId: string,
    dto: Pick<EnregistrerTraceInput, 'exerciceVersionId' | 'reponse' | 'dureeMs'>,
    contexte?: ContexteStudio,
  ) {
    const ex = await this.versionStudio(user, exerciceId, contexte);
    const v = ex.version;
    if (v.id !== dto.exerciceVersionId) throw new ConflictException('L’exercice a été modifié');
    const { contenu } = preparerJeu(user, v, 1);
    const resultat =
      v.dureeMaxSec !== null && dto.dureeMs > v.dureeMaxSec * 1000 + 2000
        ? { statut: 'INCORRECT' as const, score: 0 }
        : corriger(contenu, dto.reponse);
    return { resultat, tentative: 1, explication: v.explication };
  }

  /** Indice n (à partir de 1) pour la tentative en cours. L'élève déclare ensuite le nombre
   *  d'indices utilisés dans sa réponse. */
  async indice(user: AuthUser, exerciceId: string, n: number, devoirId?: string, leconId?: string) {
    if (user.role !== 'ELEVE') throw new ForbiddenException('Réservé aux élèves');
    const acces = await this.resoudreAcces(
      user,
      exerciceId,
      devoirId,
      new Date(),
      undefined,
      leconId,
    );
    const v = await this.db(user).exerciceVersion.findFirstOrThrow({
      where: { id: acces.versionId },
    });
    const indices = z.array(z.string()).parse(v.indices);
    const precedentes = await this.db(user).traceApprentissage.count({
      where: { eleveId: user.id, exerciceId, exerciceVersionId: v.id },
    });
    const valeurs = genererValeurs(
      parametresDe(v.parametres),
      graineVariante(user.id, v.id, precedentes + 1),
    );
    const texte = indices[n - 1];
    if (texte === undefined) throw new NotFoundException('Indice introuvable');
    return { numero: n, texte: substituer(texte, valeurs) };
  }

  private log(user: AuthUser, action: string, id: string, details?: Prisma.InputJsonValue) {
    return this.audit.log({
      etablissementId: user.etablissementId,
      acteurId: user.id,
      action,
      cibleType: 'Exercice',
      cibleId: id,
      details,
    });
  }
}
