import { Injectable, NotFoundException } from '@nestjs/common';
import { EnvoiRapport } from '@lms/shared';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/auth-user';
import { MailService, PieceJointe } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { StatistiquesService } from '../statistiques/statistiques.service';
import { dateFr, MetaRapport, rendreClasse, rendreEleve } from './rendu-pdf';

export interface FichierPdf {
  pdf: Buffer;
  fichier: string;
  titre: string;
}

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
 * Rapports PDF du personnel (classe, élève), à partir des mêmes données et du même périmètre que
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

  async pdfClasse(user: AuthUser, classeId: string, jours: number, meta?: MetaRapport) {
    const s = await this.stats.classe(user, classeId, jours);
    const pdf = await rendreClasse(s, meta ?? (await this.meta(user)));
    return {
      pdf,
      fichier: `rapport-classe-${slug(s.classe.nom)}-${aujourdhui()}.pdf`,
      titre: `Rapport de la classe ${s.classe.nom}`,
    } satisfies FichierPdf;
  }

  async pdfEleve(
    user: AuthUser,
    classeId: string,
    eleveId: string,
    jours: number,
    meta?: MetaRapport,
  ) {
    const s = await this.stats.eleve(user, classeId, eleveId, jours);
    const pdf = await rendreEleve(s, meta ?? (await this.meta(user)));
    return {
      pdf,
      fichier: `rapport-${slug(`${s.eleve.prenom}-${s.eleve.nom}`)}-${aujourdhui()}.pdf`,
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
    const piece = (f: FichierPdf): PieceJointe[] => [
      { filename: f.fichier, content: f.pdf, contentType: 'application/pdf' },
    ];
    const signature = `${meta.auteur}\n${meta.etablissement} — Education Time`;
    const mot = meta.message ? `Message de l'enseignant :\n${meta.message}\n\n` : '';
    const res = { envoyes: 0, echecs: 0, etablissement: 0, parents: 0, sansParent: [] as string[] };

    if (dto.destinataires.includes('ETABLISSEMENT')) {
      const f = dto.eleveId
        ? await this.pdfEleve(user, dto.classeId, dto.eleveId, dto.jours, meta)
        : await this.pdfClasse(user, dto.classeId, dto.jours, meta);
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
        const f = await this.pdfEleve(user, dto.classeId, eleveId, dto.jours, meta);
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
        envoyes: res.envoyes,
        echecs: res.echecs,
      },
      ip,
    });
    return res;
  }
}
