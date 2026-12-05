import { Injectable, NotFoundException } from '@nestjs/common';
import { EnvoiRapport, FormatRapport } from '@lms/shared';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/auth-user';
import { MailService, PieceJointe } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { StatistiquesService } from '../statistiques/statistiques.service';
import { MetaRapport } from './composition';
import { rendreClasseHtml, rendreEleveHtml, rendreEtablissementHtml } from './rendu-html';
import { dateFr, rendreClasse, rendreEleve, rendreEtablissement } from './rendu-pdf';

export interface FichierRapport {
  contenu: Buffer;
  fichier: string;
  type: string;
}
const TYPES: Record<FormatRapport, string> = {
  PDF: 'application/pdf',
  HTML: 'text/html; charset=utf-8',
};

/** Nom de fichier ASCII sûr (en-tête Content-Disposition, pièces jointes). */
const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()
    .slice(0, 60);
const aujourdhui = () => new Date().toISOString().slice(0, 10);

/**
 * Rapports du personnel (PDF et/ou page HTML autonome) (classe, élève), à partir des mêmes données et du même périmètre que
 * les statistiques (hors périmètre = 404). Envoi par e-mail : « ETABLISSEMENT » = administrateurs
 * et responsables pédagogiques actifs ; « PARENTS » = parents liés à l'élève. Pour un rapport de
 * classe, chaque famille reçoit le rapport de SON enfant, jamais celui de la classe.
 */
@Injectable()
export class RapportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stats: StatistiquesService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
  ) {}

  private async meta(user: AuthUser, message?: string): Promise<MetaRapport> {
    const [moi, etab] = await Promise.all([
      this.prisma.tenant(user.etablissementId).utilisateur.findFirst({
        where: { id: user.id },
        select: { prenom: true, nom: true },
      }),
      this.prisma.etablissement.findUnique({
        where: { id: user.etablissementId },
        select: { nom: true },
      }),
    ]);
    return {
      auteur: moi ? `${moi.prenom} ${moi.nom}` : '',
      etablissement: etab?.nom ?? '',
      message: message || undefined,
    };
  }

  /** Rend un rapport dans chacun des formats demandés (les statistiques ne sont lues qu'une fois). */
  private async rendre<S>(
    s: S,
    meta: MetaRapport,
    base: string,
    formats: readonly FormatRapport[],
    pdf: (s: S, m: MetaRapport) => Promise<Buffer>,
    html: (s: S, m: MetaRapport) => string,
  ): Promise<FichierRapport[]> {
    const out: FichierRapport[] = [];
    for (const f of formats)
      out.push({
        contenu: f === 'PDF' ? await pdf(s, meta) : Buffer.from(html(s, meta), 'utf8'),
        fichier: `${base}.${f.toLowerCase()}`,
        type: TYPES[f],
      });
    return out;
  }

  /** Comparaison des classes du périmètre (établissement entier pour la direction). */
  async etablissement(user: AuthUser, jours: number, formats: readonly FormatRapport[]) {
    const s = await this.stats.etablissement(user, jours);
    return {
      fichiers: await this.rendre(
        s,
        await this.meta(user),
        `rapport-etablissement-${aujourdhui()}`,
        formats,
        rendreEtablissement,
        rendreEtablissementHtml,
      ),
    };
  }

  async classe(
    user: AuthUser,
    classeId: string,
    jours: number,
    formats: readonly FormatRapport[],
    meta?: MetaRapport,
  ) {
    const s = await this.stats.classe(user, classeId, jours);
    return {
      fichiers: await this.rendre(
        s,
        meta ?? (await this.meta(user)),
        `rapport-classe-${slug(s.classe.nom)}-${aujourdhui()}`,
        formats,
        rendreClasse,
        rendreClasseHtml,
      ),
      titre: `Rapport de la classe ${s.classe.nom}`,
    };
  }

  async eleve(
    user: AuthUser,
    classeId: string,
    eleveId: string,
    jours: number,
    formats: readonly FormatRapport[],
    meta?: MetaRapport,
  ) {
    const s = await this.stats.eleve(user, classeId, eleveId, jours);
    return {
      fichiers: await this.rendre(
        s,
        meta ?? (await this.meta(user)),
        `rapport-${slug(`${s.eleve.prenom}-${s.eleve.nom}`)}-${aujourdhui()}`,
        formats,
        rendreEleve,
        rendreEleveHtml,
      ),
      titre: `Rapport de suivi de ${s.eleve.prenom} ${s.eleve.nom}`,
      eleve: s.eleve,
      classe: s.classe,
    };
  }
  async envoyer(user: AuthUser, dto: EnvoiRapport, ip: string | null) {
    const db = this.prisma.tenant(user.etablissementId);
    // Périmètre vérifié d'emblée (404 si la classe n'est pas visible).
    if (!(await this.stats.classes(user)).some((c) => c.id === dto.classeId))
      throw new NotFoundException('Classe introuvable');
    const meta = await this.meta(user, dto.message);
    const piece = (r: { fichiers: FichierRapport[] }): PieceJointe[] =>
      r.fichiers.map((f) => ({ filename: f.fichier, content: f.contenu, contentType: f.type }));
    const signature = `${meta.auteur}\n${meta.etablissement} — Education Time`;
    const mot =
      (meta.message ? `Message de l'enseignant :\n${meta.message}\n\n` : '') +
      (dto.formats.includes('HTML')
        ? "Le fichier .html s'ouvre dans n'importe quel navigateur (double-clic) et peut être imprimé.\n\n"
        : '');
    const res = { envoyes: 0, echecs: 0, etablissement: 0, parents: 0, sansParent: [] as string[] };

    if (dto.destinataires.includes('ETABLISSEMENT')) {
      const f = dto.eleveId
        ? await this.eleve(user, dto.classeId, dto.eleveId, dto.jours, dto.formats, meta)
        : await this.classe(user, dto.classeId, dto.jours, dto.formats, meta);
      const equipe = await db.utilisateur.findMany({
        where: {
          role: { in: ['ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE'] },
          actif: true,
          archive: false,
        },
        select: { email: true },
      });
      for (const u of equipe) {
        const ok = await this.mail.envoyer(
          u.email,
          `Education Time — ${f.titre}`,
          `Bonjour,\n\nVeuillez trouver ci-joint le ${f.titre.charAt(0).toLowerCase()}${f.titre.slice(1)} (${dto.jours} derniers jours, généré le ${dateFr(new Date())}).\n\n${mot}Cordialement,\n${signature}\n`,
          piece(f),
        );
        if (ok) {
          res.envoyes++;
          res.etablissement++;
        } else res.echecs++;
      }
    }

    if (dto.destinataires.includes('PARENTS')) {
      const eleveIds = dto.eleveId
        ? [dto.eleveId]
        : (
            await db.inscription.findMany({
              where: { classeId: dto.classeId, active: true },
              select: { eleveId: true },
            })
          ).map((i) => i.eleveId);
      for (const eleveId of eleveIds) {
        const parents = await db.utilisateur.findMany({
          where: { role: 'PARENT', actif: true, archive: false, enfants: { some: { eleveId } } },
          select: { email: true, prenom: true, nom: true },
        });
        const f = await this.eleve(user, dto.classeId, eleveId, dto.jours, dto.formats, meta);
        if (!parents.length) {
          res.sansParent.push(`${f.eleve.prenom} ${f.eleve.nom}`);
          continue;
        }
        for (const p of parents) {
          const ok = await this.mail.envoyer(
            p.email,
            `Education Time — Suivi de ${f.eleve.prenom} (${f.classe.nom})`,
            `Bonjour ${p.prenom} ${p.nom},\n\nVous trouverez ci-joint le rapport de suivi de ${f.eleve.prenom} ${f.eleve.nom} (classe ${f.classe.nom}) pour les ${dto.jours} derniers jours : temps de travail, leçons, exercices, devoirs et vidéos.\n\n${mot}Bonne lecture,\n${signature}\n`,
            piece(f),
          );
          if (ok) {
            res.envoyes++;
            res.parents++;
          } else res.echecs++;
        }
      }
    }

    await this.audit.log({
      etablissementId: user.etablissementId,
      acteurId: user.id,
      action: 'RAPPORT_ENVOYE',
      cibleType: dto.eleveId ? 'Eleve' : 'Classe',
      cibleId: dto.eleveId ?? dto.classeId,
      details: {
        classeId: dto.classeId,
        jours: dto.jours,
        destinataires: dto.destinataires,
        formats: dto.formats,
        envoyes: res.envoyes,
        echecs: res.echecs,
      },
      ip,
    });
    return res;
  }
}
