import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { AuthUser } from '../common/auth-user';
import { env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { agreger, bornesMois, grouper, SELECT_APPEL } from './usage-ia';

/** Fonctions IA journalisées (une valeur par usage, pour le suivi des coûts). */
export type FonctionIA =
  'DIAGNOSTIC' | 'CORRECTION' | 'GENERATION' | 'REMEDIATION' | 'EXPLICATION' | 'ORAL';

export interface UsageIA {
  modele: string;
  tokensEntree: number;
  tokensSortie: number;
  tokensCacheLus: number;
  tokensCacheEcrits: number;
  coutMicroUsd: number;
  dureeMs: number;
  requestId: string | null;
}

interface EtatService {
  active: boolean;
  cle: boolean;
  operationnelle: boolean;
  modele: string;
  effort: string;
}

const debutDuMois = () => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
};

/**
 * Passerelle vers le service IA (apps/ai). Le navigateur ne parle jamais au service IA : l'API
 * vérifie les droits et le budget mensuel de l'établissement, appelle le service avec le secret
 * partagé, puis journalise l'usage (`AppelIA`, sans contenu pédagogique ni donnée d'élève).
 */
@Injectable()
export class IaService {
  private readonly logger = new Logger(IaService.name);

  constructor(private readonly prisma: PrismaService) {}

  private async requete<T>(
    chemin: string,
    methode: 'GET' | 'POST',
    corps?: unknown,
    delaiMs = 130_000,
  ) {
    const secret = env().IA_SECRET_INTERNE;
    if (!secret)
      throw new HttpException(
        { code: 'IA_NON_CONFIGUREE', message: 'Service IA non configuré.' },
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    let res: Response;
    try {
      res = await fetch(`${env().AI_URL}${chemin}`, {
        method: methode,
        headers: { 'X-IA-Secret': secret, 'Content-Type': 'application/json' },
        body: corps === undefined ? undefined : JSON.stringify(corps),
        signal: AbortSignal.timeout(delaiMs),
      });
    } catch {
      throw new HttpException(
        { code: 'IA_INJOIGNABLE', message: 'Service IA injoignable.' },
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    const data = (await res.json().catch(() => ({}))) as T & { code?: string; message?: string };
    if (!res.ok)
      throw new HttpException(
        { code: data.code ?? 'IA_ERREUR', message: data.message ?? 'Erreur du service IA.' },
        res.status === 401 ? HttpStatus.BAD_GATEWAY : res.status,
      );
    return data as T;
  }

  /**
   * Consommation du mois en cours : établissement entier et part de l'utilisateur, budget et date
   * de remise à zéro (1er du mois suivant, UTC) pour les barres « limites d'utilisation ».
   */
  async consommation(user: AuthUser) {
    const db = this.prisma.tenant(user.etablissementId);
    const depuis = debutDuMois();
    const [agg, moi] = await Promise.all([
      db.appelIA.aggregate({
        where: { createdAt: { gte: depuis } },
        _sum: { coutMicroUsd: true },
        _count: { _all: true },
      }),
      db.appelIA.aggregate({
        where: { createdAt: { gte: depuis }, utilisateurId: user.id },
        _sum: { coutMicroUsd: true },
        _count: { _all: true },
      }),
    ]);
    return {
      moisMicroUsd: agg._sum.coutMicroUsd ?? 0,
      appels: agg._count._all,
      moiMicroUsd: moi._sum.coutMicroUsd ?? 0,
      mesAppels: moi._count._all,
      budgetMicroUsd: Math.round(env().IA_BUDGET_MENSUEL_USD * 1_000_000),
      reinitialisation: new Date(
        Date.UTC(depuis.getUTCFullYear(), depuis.getUTCMonth() + 1, 1),
      ).toISOString(),
    };
  }

  /** Consommation détaillée d'un mois pour l'établissement de l'utilisateur (administrateur). */
  async rapportEtablissement(user: AuthUser, mois?: string) {
    const b = bornesMois(mois);
    const db = this.prisma.tenant(user.etablissementId);
    const lignes = await db.appelIA.findMany({
      where: { createdAt: { gte: b.debut, lt: b.fin } },
      select: SELECT_APPEL,
    });
    const a = agreger(lignes, b.debut, b.fin);
    const parUtil = grouper(lignes, (l) => l.utilisateurId ?? '');
    const ids = parUtil.map((u) => u.cle).filter(Boolean);
    const users = await db.utilisateur.findMany({
      where: { id: { in: ids } },
      select: { id: true, prenom: true, nom: true, role: true },
    });
    return {
      mois: b.mois,
      budgetMicroUsd: Math.round(env().IA_BUDGET_MENSUEL_USD * 1_000_000),
      ...a,
      parUtilisateur: parUtil.slice(0, 10).map((u) => {
        const x = users.find((y) => y.id === u.cle);
        return { ...u, nom: x ? `${x.prenom} ${x.nom}` : null, role: x?.role ?? null };
      }),
    };
  }

  /** Consommation d'un mois limitée aux appels de l'utilisateur connecté (enseignant, etc.). */
  async rapportPersonnel(user: AuthUser, mois?: string) {
    const b = bornesMois(mois);
    const lignes = await this.prisma.tenant(user.etablissementId).appelIA.findMany({
      where: { createdAt: { gte: b.debut, lt: b.fin }, utilisateurId: user.id },
      select: SELECT_APPEL,
    });
    return {
      mois: b.mois,
      budgetMicroUsd: Math.round(env().IA_BUDGET_MENSUEL_USD * 1_000_000),
      ...agreger(lignes, b.debut, b.fin),
    };
  }

  /**
   * Consommation de toute la plateforme (super-administrateur) : client Prisma brut, comme le
   * reste du module super-admin, puisqu'il agrège tous les établissements.
   */
  async rapportPlateforme(mois?: string) {
    const b = bornesMois(mois);
    const lignes = await this.prisma.appelIA.findMany({
      where: { createdAt: { gte: b.debut, lt: b.fin } },
      select: SELECT_APPEL,
    });
    const etabs = await this.prisma.etablissement.findMany({
      where: { deletedAt: null, slug: { not: 'plateforme-ikenas' } },
      select: { id: true, nom: true },
      orderBy: { nom: 'asc' },
    });
    const budget = Math.round(env().IA_BUDGET_MENSUEL_USD * 1_000_000);
    const par = grouper(lignes, (l) => l.etablissementId);
    return {
      mois: b.mois,
      budgetMicroUsd: budget,
      ...agreger(lignes, b.debut, b.fin),
      parEtablissement: etabs
        .map((e) => {
          const t = par.find((p) => p.cle === e.id);
          return {
            id: e.id,
            nom: e.nom,
            appels: t?.appels ?? 0,
            erreurs: t?.erreurs ?? 0,
            tokensEntree: t?.tokensEntree ?? 0,
            tokensSortie: t?.tokensSortie ?? 0,
            tokensCacheLus: t?.tokensCacheLus ?? 0,
            coutMicroUsd: t?.coutMicroUsd ?? 0,
            budgetMicroUsd: budget,
          };
        })
        .sort((x, y) => y.coutMicroUsd - x.coutMicroUsd || x.nom.localeCompare(y.nom, 'fr')),
    };
  }

  async etat(user: AuthUser) {
    let service: EtatService | null = null;
    try {
      service = await this.requete<EtatService>('/v1/etat', 'GET', undefined, 5_000);
    } catch {
      service = null;
    }
    return {
      configuree: !!env().IA_SECRET_INTERNE,
      joignable: service !== null,
      active: service?.active ?? false,
      cle: service?.cle ?? false,
      operationnelle: service?.operationnelle ?? false,
      modele: service?.modele ?? null,
      effort: service?.effort ?? null,
      consommation: await this.consommation(user),
    };
  }

  /**
   * Appel facturable : vérifie le budget du mois, appelle le service, journalise l'usage (succès
   * ou échec). La réponse du service doit contenir `usage` quand un appel au modèle a eu lieu.
   */
  async appeler<T extends { usage?: UsageIA }>(
    user: AuthUser,
    fonction: FonctionIA,
    chemin: string,
    corps: unknown,
  ): Promise<T> {
    const c = await this.consommation(user);
    if (c.moisMicroUsd >= c.budgetMicroUsd)
      throw new HttpException(
        { code: 'IA_BUDGET', message: 'Budget IA du mois atteint pour cet établissement.' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    const db = this.prisma.tenant(user.etablissementId);
    const base = { utilisateurId: user.id, fonction } as const;
    try {
      const r = await this.requete<T>(chemin, 'POST', corps);
      const u = r.usage;
      await db.appelIA.create({
        data: {
          etablissementId: user.etablissementId,
          ...base,
          statut: 'OK',
          modele: u?.modele ?? null,
          tokensEntree: u?.tokensEntree ?? 0,
          tokensSortie: u?.tokensSortie ?? 0,
          tokensCacheLus: u?.tokensCacheLus ?? 0,
          tokensCacheEcrits: u?.tokensCacheEcrits ?? 0,
          coutMicroUsd: u?.coutMicroUsd ?? 0,
          dureeMs: u?.dureeMs ?? 0,
        },
      });
      return r;
    } catch (e) {
      const code =
        e instanceof HttpException
          ? ((e.getResponse() as { code?: string }).code ?? 'IA_ERREUR')
          : 'IA_ERREUR';
      await db.appelIA
        .create({
          data: {
            etablissementId: user.etablissementId,
            ...base,
            statut: 'ERREUR',
            codeErreur: code,
          },
        })
        .catch(() => this.logger.error('Journalisation IA impossible'));
      throw e;
    }
  }
}
