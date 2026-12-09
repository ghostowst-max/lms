import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { z } from 'zod';
import {
  creerActiviteModeleSchema,
  DEFINITIONS_MODELES_JEU,
  genererActiviteModeleSchema,
  groupeNiveau,
  appliquerPaletteHtml,
  injecterDonneesModele,
  type NoeudDoc,
  validerContenu,
  validerDonneesJeu,
} from '@lms/shared';
import { AuthUser } from '../common/auth-user';
import { CoursService } from '../cours/cours.service';
import { JeuxService } from '../cours/jeux.service';
import { ExercicesService } from '../exercices/exercices.service';
import { PrismaService } from '../prisma/prisma.service';
import { IaService, UsageIA } from './ia.service';
import { texteUnite } from './ia-pedagogie.service';

type Generer = z.output<typeof genererActiviteModeleSchema>;
type Creer = z.output<typeof creerActiviteModeleSchema>;

/** Les modèles de jeux sont dans le dossier `jeux/` du dépôt (le HTML n'est jamais modifié). */
const DOSSIER_MODELES = join(process.cwd(), '..', '..', 'jeux');

/**
 * Activités fabriquées à partir des modèles de jeux : l'IA ne remplit que les DONNÉES (JSON), le
 * serveur les revalide puis les injecte dans le modèle HTML d'origine. Le jeu devient un `Jeu` du
 * cours, incrusté dans l'unité choisie (même chemin que les jeux de la création de cours par l'IA).
 */
@Injectable()
export class IaActivitesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ia: IaService,
    private readonly exercices: ExercicesService,
    private readonly cours: CoursService,
    private readonly jeux: JeuxService,
  ) {}

  async generer(user: AuthUser, dto: Generer) {
    const { matiere, niveau } = await this.exercices.contexteCreation(user, {
      matiereId: dto.matiereId,
      niveauId: dto.niveauId,
      competenceIds: [],
    });
    const niveaux = DEFINITIONS_MODELES_JEU[dto.modele].niveaux;
    const groupe = groupeNiveau(niveau);
    if (niveaux && (!groupe || !niveaux.includes(groupe)))
      throw new BadRequestException('Ce jeu n’est pas prévu pour ce niveau');
    const unite = dto.leconId
      ? await this.exercices.unitePourExercice(user, dto.leconId, dto.matiereId, dto.niveauId)
      : null;
    const r = await this.ia.appeler<{
      resultat: { titre: string; donnees: unknown };
      usage: UsageIA;
    }>(user, 'GENERATION', '/v1/activites', {
      modele: dto.modele,
      sujet: dto.sujet,
      difficulte: dto.difficulte,
      langue: dto.langue,
      consignes: dto.consignes,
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
    });
    const v = validerDonneesJeu(dto.modele, r.resultat.donnees);
    if (!v.ok)
      throw new BadRequestException({ code: 'REPONSE_INVALIDE', message: v.problemes.join(' ; ') });
    return { modele: dto.modele, titre: r.resultat.titre.slice(0, 200), donnees: v.donnees };
  }

  async creer(user: AuthUser, dto: Creer) {
    const l = await this.prisma.tenant(user.etablissementId).lecon.findFirst({
      where: { id: dto.leconId, chapitre: { deletedAt: null, module: { deletedAt: null } } },
      select: {
        id: true,
        titre: true,
        coursId: true,
        version: true,
        brouillon: true,
        cours: { select: { niveau: { select: { nom: true } } } },
      },
    });
    if (!l) throw new NotFoundException('Unité introuvable');
    await this.cours.acces(user, l.coursId, 'ajouter');
    const def = DEFINITIONS_MODELES_JEU[dto.modele];
    const groupe = groupeNiveau(l.cours.niveau.nom);
    if (def.niveaux && (!groupe || !def.niveaux.includes(groupe)))
      throw new BadRequestException('Ce jeu n’est pas prévu pour le niveau de ce cours');
    const v = validerDonneesJeu(dto.modele, dto.donnees);
    if (!v.ok) throw new BadRequestException(v.problemes);
    const modele = await readFile(join(DOSSIER_MODELES, def.fichier), 'utf8');
    const html = appliquerPaletteHtml(
      injecterDonneesModele(modele, def.mode, v.donnees),
      dto.palette,
    );
    const titre = (dto.titre ?? this.titreDe(v.donnees, l.titre)).slice(0, 200);
    const jeu = await this.jeux.creer(user, l.coursId, {
      titre,
      description: `Activité créée à partir du modèle « ${dto.modele} ».`,
      html,
    });
    const doc = l.brouillon as unknown as NoeudDoc | null;
    const contenu: NoeudDoc = {
      type: 'doc',
      content: [
        ...(doc?.content ?? []),
        { type: 'activite', attrs: { jeuId: jeu.id, titre: jeu.titre } },
        { type: 'paragraph' },
      ],
    };
    const problemes = validerContenu(contenu);
    if (problemes.length) throw new BadRequestException(problemes);
    // Droit « ajout » : on ajoute un bloc à la fin du brouillon (pas d'édition libre du texte).
    const maj = await this.prisma.tenant(user.etablissementId).lecon.updateMany({
      where: { id: l.id, version: l.version },
      data: { brouillon: contenu as unknown as Prisma.InputJsonValue, version: { increment: 1 } },
    });
    if (maj.count !== 1) throw new ConflictException('L’unité a été modifiée. Réessayez.');
    return { jeuId: jeu.id, coursId: l.coursId, titre: jeu.titre };
  }

  private titreDe(donnees: Record<string, unknown>, repli: string): string {
    const t = donnees['titre'];
    if (typeof t === 'string') return t;
    if (Array.isArray(t)) return t.join(' ');
    return repli;
  }
}
