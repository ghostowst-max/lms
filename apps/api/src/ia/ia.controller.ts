import { Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/auth-user';
import { ClientIp, CurrentUser, Roles } from '../common/decorators';
import { IaService, UsageIA } from './ia.service';

@ApiTags('ia')
@Controller('ia')
export class IaController {
  constructor(
    private readonly ia: IaService,
    private readonly audit: AuditService,
  ) {}

  /** État du service IA et consommation du mois de l'établissement. */
  @Get('etat')
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
  etat(@CurrentUser() u: AuthUser) {
    return this.ia.etat(u);
  }

  /** Consommation détaillée du mois (`mois=AAAA-MM`) pour l'établissement. */
  @Get('consommation')
  @Roles('ADMINISTRATEUR')
  consommation(@CurrentUser() u: AuthUser, @Query('mois') mois?: string) {
    return this.ia.rapportEtablissement(u, mois);
  }

  /** Consommation du mois de l'utilisateur connecté seulement (jamais celle des collègues). */
  @Get('ma-consommation')
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
  maConsommation(@CurrentUser() u: AuthUser, @Query('mois') mois?: string) {
    return this.ia.rapportPersonnel(u, mois);
  }

  /** Consommation de toute la plateforme, par établissement (super-administrateur). */
  @Get('plateforme/consommation')
  @Roles('SUPER_ADMIN')
  plateforme(@Query('mois') mois?: string) {
    return this.ia.rapportPlateforme(mois);
  }

  /** Petit appel réel au modèle pour vérifier la configuration (quelques centièmes de centime). */
  @Post('diagnostic')
  @HttpCode(200)
  @Roles('ADMINISTRATEUR')
  async diagnostic(@CurrentUser() u: AuthUser, @ClientIp() ip: string | null) {
    const r = await this.ia.appeler<{
      resultat: { ok: boolean; message: string };
      usage: UsageIA;
    }>(u, 'DIAGNOSTIC', '/v1/diagnostic', {});
    await this.audit.log({
      etablissementId: u.etablissementId,
      acteurId: u.id,
      action: 'IA_DIAGNOSTIC',
      details: { modele: r.usage.modele },
      ip,
    });
    return { message: r.resultat.message, usage: r.usage };
  }
}
