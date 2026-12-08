import { readFileSync } from 'fs';
import { join } from 'path';
import { randomBytes } from 'crypto';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ComposerActivite, EnvoyerLien, LienActiviteResume, LierActivite } from '@lms/shared';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/auth-user';
import { env } from '../config/env';
import { CoursService } from '../cours/cours.service';
import { JeuxService } from '../cours/jeux.service';
import { injecterDonnees } from '../ia/ia-cours.service';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { TenantClient } from '../prisma/tenant';

/** Alphabet sans caractères ambigus (0/O, 1/I) : 32 symboles, donc tirage sans biais. */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const nouveauCode = (): string => [...randomBytes(8)].map((o) => ALPHABET[o % 32]).join('');

const AVEC = {
  jeu: { select: { id: true, titre: true, coursId: true, deletedAt: true } },
  classe: { select: { id: true, nom: true } },
} satisfies Prisma.LienActiviteInclude;
type Ligne = Prisma.LienActiviteGetPayload<{ include: typeof AVEC }>;

const resume = (l: Ligne): LienActiviteResume => ({
  id: l.id,
  code: l.code,
  jeuId: l.jeuId,
  coursId: l.jeu.coursId,
  titre: l.jeu.titre,
  consigne: l.consigne,
  classe: l.classe,
  envoyeLe: l.envoyeLe?.toISOString() ?? null,
  createdAt: l.createdAt.toISOString(),
});

/**
 * Liens d'activité (lien + QR code) donnés à une classe.
 * Un enseignant ne vise que ses classes et ne gère que ses liens (sinon 404) ; l'administrateur
 * gère tous ceux de l'établissement. Un élève n'ouvre que les liens de ses classes (sinon 404).
 */
@Injectable()
export class LiensActivitesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cours: CoursService,
    private readonly jeux: JeuxService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
  ) {}

  private db(user: AuthUser): TenantClient {
    return this.prisma.tenant(user.etablissementId);
  }

  /** Classes (et matières) auxquelles l'appelant peut donner une activité. */
  async destinations(user: AuthUser) {
    const db = this.db(user);
    if (user.role === 'ENSEIGNANT') {
      const aff = await db.affectation.findMany({
        where: { enseignantId: user.id, classe: { deletedAt: null, archivee: false } },
        select: {
          classe: { select: { id: true, nom: true } },
          matiere: { select: { id: true, nom: true } },
        },
      });
      const classes = new Map<
        string,
        { id: string; nom: string; matieres: { id: string; nom: string }[] }
      >();
      for (const a of aff) {
        const c = classes.get(a.classe.id) ?? { ...a.classe, matieres: [] };
        c.matieres.push(a.matiere);
        classes.set(c.id, c);
      }
      return [...classes.values()].sort((x, y) => x.nom.localeCompare(y.nom, 'fr'));
    }
    const [classes, matieres] = await Promise.all([
      db.classe.findMany({
        where: { archivee: false },
        orderBy: { nom: 'asc' },
        select: { id: true, nom: true },
      }),
      db.matiere.findMany({ orderBy: { nom: 'asc' }, select: { id: true, nom: true } }),
    ]);
    return classes.map((c) => ({ ...c, matieres }));
  }

  private async verifierClasse(user: AuthUser, classeId: string, matiereId?: string) {
    const db = this.db(user);
    const classe = await db.classe.findFirst({ where: { id: classeId, archivee: false } });
    if (!classe) throw new BadRequestException('Classe inconnue');
    if (user.role === 'ENSEIGNANT') {
      const n = await db.affectation.count({
        where: { enseignantId: user.id, classeId, ...(matiereId ? { matiereId } : {}) },
      });
      if (n === 0) throw new ForbiddenException('Classe non affectée à cet enseignant');
    }
    return classe;
  }

  async composer(user: AuthUser, dto: ComposerActivite): Promise<LienActiviteResume> {
    const classe = await this.verifierClasse(user, dto.classeId, dto.matiereId);
    const db = this.db(user);
    const matiere = await db.matiere.findFirst({ where: { id: dto.matiereId } });
    if (!matiere) throw new BadRequestException('Matière inconnue');
    // Les activités composées sont rangées dans un cours brouillon de l'enseignant.
    const titre = `Mes activités — ${matiere.nom}`;
    const existant = await db.cours.findFirst({
      where: { auteurId: user.id, matiereId: matiere.id, niveauId: classe.niveauId, titre },
      select: { id: true },
    });
    const cours =
      existant ??
      (await this.cours.creer(user, { titre, matiereId: matiere.id, niveauId: classe.niveauId }));
    const moteur = readFileSync(
      join(process.cwd(), 'prisma', 'jeux-glisser', 'moteur.html'),
      'utf8',
    );
    const jeu = await this.jeux.creer(user, cours.id, {
      titre: dto.donnees.titre,
      html: injecterDonnees(moteur, dto.donnees),
    });
    return this.creerLien(user, jeu.id, dto.classeId, dto.consigne);
  }

  async lier(user: AuthUser, dto: LierActivite): Promise<LienActiviteResume> {
    await this.jeux.activite(user, dto.jeuId); // droit de lecture du cours, sinon 404
    await this.verifierClasse(user, dto.classeId);
    return this.creerLien(user, dto.jeuId, dto.classeId, dto.consigne);
  }

  /** Un seul lien par activité et classe : le redemander redonne le même code. */
  private async creerLien(user: AuthUser, jeuId: string, classeId: string, consigne?: string) {
    const db = this.db(user);
    // Le client cloisonné masquerait un lien désactivé : recherche brute, établissement filtré.
    const ancien = await this.prisma.lienActivite.findUnique({
      where: { jeuId_classeId: { jeuId, classeId } },
    });
    if (ancien && ancien.etablissementId !== user.etablissementId)
      throw new NotFoundException('Activité introuvable');
    if (ancien && !ancien.deletedAt && ancien.auteurId !== user.id) {
      return resume(
        await db.lienActivite.findFirstOrThrow({ where: { id: ancien.id }, include: AVEC }),
      );
    }
    const l = ancien
      ? await db.lienActivite.update({
          where: { id: ancien.id },
          data: {
            deletedAt: null,
            auteurId: user.id,
            consigne: consigne || null,
            version: { increment: 1 },
          },
          include: AVEC,
        })
      : await db.lienActivite.create({
          data: {
            etablissementId: user.etablissementId,
            jeuId,
            classeId,
            auteurId: user.id,
            code: nouveauCode(),
            consigne: consigne || null,
          },
          include: AVEC,
        });
    await this.log(user, 'LIEN_ACTIVITE_CREE', l.id, { jeuId, classeId });
    return resume(l);
  }

  /** Condition d'accès : les siens (enseignant), ceux de ses classes (élève), tous (admin). */
  private filtre(user: AuthUser): Prisma.LienActiviteWhereInput {
    if (user.role === 'ENSEIGNANT') return { auteurId: user.id };
    if (user.role !== 'ELEVE') return {};
    return {
      classe: {
        deletedAt: null,
        inscriptions: { some: { eleveId: user.id, active: true, deletedAt: null } },
      },
    };
  }

  async lister(user: AuthUser): Promise<LienActiviteResume[]> {
    const lignes = await this.db(user).lienActivite.findMany({
      where: { ...this.filtre(user), jeu: { deletedAt: null } },
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: AVEC,
    });
    return lignes.map(resume);
  }

  async ouvrir(user: AuthUser, code: string): Promise<LienActiviteResume> {
    const l = await this.db(user).lienActivite.findFirst({
      where: { ...this.filtre(user), code, jeu: { deletedAt: null } },
      include: AVEC,
    });
    if (!l) throw new NotFoundException('Activité introuvable');
    return resume(l);
  }

  private async mien(user: AuthUser, id: string): Promise<Ligne> {
    const l = await this.db(user).lienActivite.findFirst({
      where: { ...this.filtre(user), id },
      include: AVEC,
    });
    if (!l || l.jeu.deletedAt) throw new NotFoundException('Activité introuvable');
    return l;
  }

  /** Envoie le lien par e-mail à chaque élève actif de la classe (un message par élève). */
  async envoyer(user: AuthUser, id: string, dto: EnvoyerLien) {
    const l = await this.mien(user, id);
    await this.verifierClasse(user, l.classeId);
    const db = this.db(user);
    const eleves = await db.inscription.findMany({
      where: { classeId: l.classeId, active: true, eleve: { deletedAt: null, actif: true } },
      select: { eleve: { select: { email: true, prenom: true } } },
    });
    const adresse = `${env().WEB_ORIGIN}/fr/a/${l.code}`;
    let envoyes = 0;
    for (const { eleve } of eleves) {
      const corps = [
        `Bonjour ${eleve.prenom},`,
        '',
        `Une activité t'attend : « ${l.jeu.titre} ».`,
        ...(l.consigne ? [l.consigne] : []),
        ...(dto.message ? ['', dto.message] : []),
        '',
        `Pour l'ouvrir, clique sur ce lien puis connecte-toi : ${adresse}`,
      ].join('\n');
      if (await this.mail.envoyer(eleve.email, `Nouvelle activité : ${l.jeu.titre}`, corps))
        envoyes++;
    }
    if (envoyes > 0)
      await db.lienActivite.update({
        where: { id },
        data: { envoyeLe: new Date(), version: { increment: 1 } },
      });
    await this.log(user, 'LIEN_ACTIVITE_ENVOYE', id, { envoyes, destinataires: eleves.length });
    return { envoyes, echecs: eleves.length - envoyes };
  }

  /** Désactive le lien : les élèves n'ont plus accès par ce lien (réponses conservées). */
  async desactiver(user: AuthUser, id: string): Promise<void> {
    await this.mien(user, id);
    await this.db(user).lienActivite.update({
      where: { id },
      data: { deletedAt: new Date(), version: { increment: 1 } },
    });
    await this.log(user, 'LIEN_ACTIVITE_DESACTIVE', id, {});
  }

  private log(user: AuthUser, action: string, id: string, details: Record<string, unknown>) {
    return this.audit.log({
      etablissementId: user.etablissementId,
      acteurId: user.id,
      action,
      cibleType: 'LienActivite',
      cibleId: id,
      details: details as Record<string, string | number>,
    });
  }
}
