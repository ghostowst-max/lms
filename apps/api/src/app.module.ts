import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { CsrfMiddleware } from './common/csrf.middleware';
import { JwtAuthGuard } from './common/jwt-auth.guard';
import { LoggingInterceptor } from './common/logging.interceptor';
import { RolesGuard } from './common/roles.guard';
import { CoursController } from './cours/cours.controller';
import { UnitesARevoirController } from './cours/unites-a-revoir.controller';
import { UnitesARevoirService } from './cours/unites-a-revoir.service';
import { CoursService } from './cours/cours.service';
import { JeuxController } from './cours/jeux.controller';
import { JeuxService } from './cours/jeux.service';
import { LiensActivitesController } from './activites/liens.controller';
import { LiensActivitesService } from './activites/liens.service';
import { LeconsService } from './cours/lecons.service';
import { DevoirsService } from './exercices/devoirs.service';
import { EcoleController } from './ecole/ecole.controller';
import { EcoleService } from './ecole/ecole.service';
import { ExercicesController } from './exercices/exercices.controller';
import { ExercicesService } from './exercices/exercices.service';
import { TracesService } from './exercices/traces.service';
import { ImportsController } from './imports/imports.controller';
import { ImportsService } from './imports/imports.service';
import { MailModule } from './mail/mail.module';
import { MediasController } from './medias/medias.controller';
import { MediasService } from './medias/medias.service';
import { StockageModule } from './stockage/stockage.module';
import { ParcoursController } from './parcours/parcours.controller';
import { ParcoursIaController } from './parcours/parcours-ia.controller';
import { ParcoursIaService } from './parcours/parcours-ia.service';
import { ParcoursStaffService } from './parcours/parcours-staff.service';
import { LiensAutoService } from './parcours/liens-auto.service';
import { ParcoursService } from './parcours/parcours.service';
import { PrismaModule } from './prisma/prisma.module';
import { IaController } from './ia/ia.controller';
import { AdaptationController } from './adaptation/adaptation.controller';
import { AdaptationService } from './adaptation/adaptation.service';
import { IaActivitesController } from './ia/ia-activites.controller';
import { IaActivitesService } from './ia/ia-activites.service';
import { IaCoursController } from './ia/ia-cours.controller';
import { IaCoursService } from './ia/ia-cours.service';
import { IaPedagogieService } from './ia/ia-pedagogie.service';
import { IaService } from './ia/ia.service';
import { RapportsController } from './rapports/rapports.controller';
import { RapportsService } from './rapports/rapports.service';
import { RgpdController } from './rgpd/rgpd.controller';
import { RgpdService } from './rgpd/rgpd.service';
import { SuperAdminController } from './super-admin/super-admin.controller';
import { SuperAdminService } from './super-admin/super-admin.service';
import { StatistiquesController } from './statistiques/statistiques.controller';
import { StatistiquesService } from './statistiques/statistiques.service';
import { StructureController } from './structure/structure.controller';
import { StructureService } from './structure/structure.service';

@Module({
  imports: [
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 300 }],
      skipIf: () => process.env['THROTTLE_OFF'] === '1',
    }),
    PrismaModule,
    AuditModule,
    MailModule,
    AuthModule,
    StockageModule,
  ],
  controllers: [
    StructureController,
    ImportsController,
    RgpdController,
    ExercicesController,
    CoursController,
    UnitesARevoirController,
    JeuxController,
    LiensActivitesController,
    SuperAdminController,
    EcoleController,
    StatistiquesController,
    RapportsController,
    IaController,
    AdaptationController,
    IaActivitesController,
    IaCoursController,
    MediasController,
    ParcoursController,
    ParcoursIaController,
  ],
  providers: [
    StructureService,
    SuperAdminService,
    EcoleService,
    ImportsService,
    RgpdService,
    CoursService,
    LeconsService,
    UnitesARevoirService,
    JeuxService,
    LiensActivitesService,
    ExercicesService,
    DevoirsService,
    TracesService,
    LiensAutoService,
    ParcoursService,
    ParcoursStaffService,
    ParcoursIaService,
    StatistiquesService,
    RapportsService,
    IaService,
    IaPedagogieService,
    AdaptationService,
    IaActivitesService,
    IaCoursService,
    MediasService,
    // Ordre : limitation de debit -> authentification -> roles.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CsrfMiddleware).forRoutes('*');
  }
}
