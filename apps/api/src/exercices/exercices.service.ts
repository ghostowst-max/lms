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
  creerExerciceSchema,
  parametreVarianteSchema,
  publierExerciceSchema,
  rechercheExercicesSchema,
} from '@lms/shared';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/auth-user';
import { PrismaService } from '../prisma/prisma.service';
import { TenantClient } from '../prisma/tenant';
import { contenuPublic, verifierContenu } from './validation';
import { leconPublieePourEleve } from '../cours/visibilite';
import { genererValeurs, melanger, substituer } from './variantes';

type Creer = z.infer<typeof creerExerciceSchema>;
type Recherche = z.infer<typeof rechercheExercicesSchema>;
type Publier = z.infer<typeof publierExerciceSchema>;

const parametresDe = (json: unknown) => z.array(parametreVarianteSchema).parse(json ?? []);

/** Graine d'une variante : reproductible pour (élève, version, tentative). */
export const graineVariante = (eleveId: string, versionId: string, tentative: number): string =>
  `${eleveId}:${versionId}:${tentative}`;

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
  ) {}

  private db(user: AuthUser): TenantClient {
    return this.prisma.tenant(user.etablissementId);
  }

  // ---------------------------------------------------------------------------
  // Création / modification (enseignant, administrateur)
  // ---------------------------------------------------------------------------

  /** Vérifie matière, niveau, compétences (dans l'établissement) et droits sur la matière. */
  private async verifierReferences(user: AuthUser, dto: Creer): Promise<void> {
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
    const problemes = verifierContenu(dto.contenu, dto.parametres);
    if (problemes.length) throw new BadRequestException(problemes);
  }

  async creer(user: AuthUser, dto: Creer) {
    await this.verifierReferences(user, dto);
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
      return ex.id;
    });
    await this.log(user, 'EXERCICE_CREATE', id);
    return this.detail(user, id);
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
    const dansDevoir = await this.db(user).devoir.count({
      where: { items: { some: { exerciceId: id } } },
    });
    if (dansDevoir > 0) throw new ConflictException('Exercice utilisé dans un devoir');
    await this.db(user).exercice.update({ where: { id }, data: { deletedAt: new Date() } });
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
      ...(q.q ? { titre: { contains: q.q, mode: 'insensitive' } } : {}),
      ...(q.tags.length ? { tags: { hasEvery: q.tags } } : {}),
      ...(q.competenceId ? { competences: { some: { competenceId: q.competenceId } } } : {}),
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
        orderBy: { updatedAt: 'desc' },
        skip: (q.page - 1) * q.limit,
        take: q.limit,
        include: { competences: { select: { competenceId: true } } },
      }),
    ]);
    return {
      total,
      page: q.page,
      items: items.map((e) => ({
        id: e.id,
        titre: e.titre,
        type: e.type,
        difficulte: e.difficulte,
        tags: e.tags,
        statut: e.statut,
        entrainement: e.entrainement,
        matiereId: e.matiereId,
        niveauId: e.niveauId,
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
      include: { competences: { select: { competenceId: true } } },
    });
    if (!ex) throw new NotFoundException('Exercice introuvable');
    if (user.role === 'ENSEIGNANT' && ex.auteurId !== user.id && ex.statut !== 'PUBLIE')
      throw new NotFoundException('Exercice introuvable');
    const v = await this.db(user).exerciceVersion.findFirst({
      where: { exerciceId: id, numero: ex.versionCourante },
    });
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
      auteurId: ex.auteurId,
      competenceIds: ex.competences.map((c) => c.competenceId),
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
    const ex = await db.exercice.findFirst({
      where: { id: exerciceId, statut: 'PUBLIE', entrainement: true },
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
    const graine = graineVariante(user.id, v.id, tentative);
    const valeurs = genererValeurs(parametresDe(v.parametres), graine);
    const contenu = substituer(contenuExerciceSchema.parse(v.contenu), valeurs);
    return {
      exerciceId,
      exerciceVersionId: v.id,
      devoirId: acces.devoirId,
      leconId: acces.leconId,
      titre: ex.titre,
      type: ex.type,
      enonce: substituer(v.enonce, valeurs),
      contenu: contenuPublic(contenu, (l) => melanger(l, graine)),
      nbIndices: z.array(z.string()).parse(v.indices).length,
      tentative,
      tentativesMax: v.tentativesMax,
      dureeMaxSec: v.dureeMaxSec,
    };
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
