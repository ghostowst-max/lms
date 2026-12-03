import { BadRequestException, Injectable } from '@nestjs/common';
import { parse } from 'csv-parse/sync';
import { randomBytes } from 'crypto';
import { z } from 'zod';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { AuthUser } from '../common/auth-user';
import { PrismaService } from '../prisma/prisma.service';

export const MAX_IMPORT_ROWS = 5000;

export interface ImportReport {
  total: number;
  crees: number;
  erreurs: { ligne: number; message: string }[];
}

type Row = Record<string, string>;

const GENRE_CSV: Record<string, 'F' | 'M'> = {
  f: 'F',
  fille: 'F',
  feminin: 'F',
  féminin: 'F',
  m: 'M',
  garcon: 'M',
  garçon: 'M',
  masculin: 'M',
};

const userRow = z.object({
  email: z.string().email().max(254),
  prenom: z.string().trim().min(1).max(80),
  nom: z.string().trim().min(1).max(80),
  classe: z.string().trim().max(80).optional(),
  mineur: z.string().trim().toLowerCase().optional(),
  // Facultatif : F / M (ou fille / garcon), pour le personnage de l'avatar.
  genre: z
    .string()
    .trim()
    .toLowerCase()
    .optional()
    .transform((v) => (v ? (GENRE_CSV[v] ?? 'INVALIDE') : null))
    .refine((v) => v !== 'INVALIDE', 'attendu : F ou M'),
});

const competenceRow = z.object({
  matiere: z.string().trim().min(1).max(20),
  niveau: z.string().trim().min(1).max(80),
  code: z.string().trim().min(1).max(40),
  libelle: z.string().trim().min(1).max(300),
  parent: z.string().trim().max(40).optional(),
});

@Injectable()
export class ImportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly audit: AuditService,
  ) {}

  private parseCsv(buffer: Buffer, required: string[]): Row[] {
    let rows: Row[];
    try {
      rows = parse(buffer, {
        columns: (header: string[]) => header.map((h) => h.trim().toLowerCase()),
        skip_empty_lines: true,
        trim: true,
        bom: true,
        delimiter: [',', ';'],
        relax_column_count: true,
      }) as Row[];
    } catch {
      throw new BadRequestException('Fichier CSV illisible');
    }
    if (rows.length > MAX_IMPORT_ROWS)
      throw new BadRequestException(`Maximum ${MAX_IMPORT_ROWS} lignes`);
    const first = rows[0];
    if (first) {
      const missing = required.filter((c) => !(c in first));
      if (missing.length > 0)
        throw new BadRequestException(`Colonnes manquantes : ${missing.join(', ')}`);
    }
    return rows;
  }

  async importUsers(
    user: AuthUser,
    kind: 'eleves' | 'enseignants',
    buffer: Buffer,
    ip: string | null,
  ): Promise<ImportReport> {
    const rows = this.parseCsv(buffer, ['email', 'prenom', 'nom']);
    const db = this.prisma.tenant(user.etablissementId);
    const role = kind === 'eleves' ? 'ELEVE' : 'ENSEIGNANT';
    const report: ImportReport = { total: rows.length, crees: 0, erreurs: [] };

    for (const [index, raw] of rows.entries()) {
      const ligne = index + 2; // ligne 1 = en-tete
      const parsed = userRow.safeParse(raw);
      if (!parsed.success) {
        report.erreurs.push({
          ligne,
          message: parsed.error.issues.map((i) => `${i.path.join('.')} : ${i.message}`).join(' ; '),
        });
        continue;
      }
      const d = parsed.data;
      const email = d.email.toLowerCase();
      try {
        if (await this.prisma.utilisateur.findUnique({ where: { email }, select: { id: true } })) {
          report.erreurs.push({ ligne, message: 'E-mail deja utilise' });
          continue;
        }
        let classeId: string | undefined;
        if (kind === 'eleves' && d.classe) {
          const classe = await db.classe.findFirst({ where: { nom: d.classe, archivee: false } });
          if (!classe) {
            report.erreurs.push({ ligne, message: `Classe inconnue : ${d.classe}` });
            continue;
          }
          classeId = classe.id;
        }
        // Mot de passe aleatoire inutilisable : la personne definit le sien via le lien recu par e-mail.
        const passwordHash = await this.auth.hashPassword(randomBytes(32).toString('base64url'));
        const created = await db.utilisateur.create({
          data: {
            etablissementId: user.etablissementId,
            email,
            prenom: d.prenom,
            nom: d.nom,
            role,
            passwordHash,
            mineur: kind === 'eleves' && ['oui', 'true', '1'].includes(d.mineur ?? ''),
            genre: d.genre as 'F' | 'M' | null,
          },
        });
        if (classeId) {
          await db.inscription.create({
            data: { etablissementId: user.etablissementId, eleveId: created.id, classeId },
          });
        }
        report.crees += 1;
        await this.auth.forgotPassword(email);
      } catch {
        report.erreurs.push({ ligne, message: 'Erreur inattendue sur cette ligne' });
      }
    }
    await this.audit.log({
      etablissementId: user.etablissementId,
      acteurId: user.id,
      action: `IMPORT_${kind.toUpperCase()}`,
      details: { total: report.total, crees: report.crees, erreurs: report.erreurs.length },
      ip,
    });
    return report;
  }

  async importCompetences(
    user: AuthUser,
    buffer: Buffer,
    ip: string | null,
  ): Promise<ImportReport> {
    const rows = this.parseCsv(buffer, ['matiere', 'niveau', 'code', 'libelle']);
    const db = this.prisma.tenant(user.etablissementId);
    const report: ImportReport = { total: rows.length, crees: 0, erreurs: [] };

    for (const [index, raw] of rows.entries()) {
      const ligne = index + 2;
      const parsed = competenceRow.safeParse(raw);
      if (!parsed.success) {
        report.erreurs.push({
          ligne,
          message: parsed.error.issues.map((i) => `${i.path.join('.')} : ${i.message}`).join(' ; '),
        });
        continue;
      }
      const d = parsed.data;
      try {
        const matiere = await db.matiere.findFirst({ where: { code: d.matiere } });
        const niveau = await db.niveau.findFirst({ where: { nom: d.niveau } });
        if (!matiere) {
          report.erreurs.push({ ligne, message: `Matiere inconnue : ${d.matiere}` });
          continue;
        }
        if (!niveau) {
          report.erreurs.push({ ligne, message: `Niveau inconnu : ${d.niveau}` });
          continue;
        }
        let parentId: string | null = null;
        if (d.parent) {
          const parent = await db.competence.findFirst({
            where: { code: d.parent, matiereId: matiere.id, niveauId: niveau.id },
          });
          if (!parent) {
            report.erreurs.push({ ligne, message: `Competence parente inconnue : ${d.parent}` });
            continue;
          }
          parentId = parent.id;
        }
        const exists = await db.competence.findFirst({
          where: { code: d.code, matiereId: matiere.id, niveauId: niveau.id },
        });
        if (exists) {
          report.erreurs.push({ ligne, message: 'Competence deja existante' });
          continue;
        }
        await db.competence.create({
          data: {
            etablissementId: user.etablissementId,
            matiereId: matiere.id,
            niveauId: niveau.id,
            code: d.code,
            libelle: d.libelle,
            parentId,
          },
        });
        report.crees += 1;
      } catch {
        report.erreurs.push({ ligne, message: 'Erreur inattendue sur cette ligne' });
      }
    }
    await this.audit.log({
      etablissementId: user.etablissementId,
      acteurId: user.id,
      action: 'IMPORT_COMPETENCES',
      details: { total: report.total, crees: report.crees, erreurs: report.erreurs.length },
      ip,
    });
    return report;
  }
}
