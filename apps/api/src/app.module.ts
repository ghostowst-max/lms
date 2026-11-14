import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { CsrfMiddleware } from './common/csrf.middleware';
import { JwtAuthGuard } from './common/jwt-auth.guard';
import { LoggingInterceptor } from './common/logging.interceptor';
import { RolesGuard } from './common/roles.guard';
import { TracesService } from './exercices/traces.service';
import { ImportsController } from './imports/imports.controller';
import { ImportsService } from './imports/imports.service';
import { MailModule } from './mail/mail.module';
import { PrismaModule } from './prisma/prisma.module';
import { RgpdController } from './rgpd/rgpd.controller';
import { RgpdService } from './rgpd/rgpd.service';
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
  ],
  controllers: [StructureController, ImportsController, RgpdController],
  providers: [
    StructureService,
    ImportsService,
    RgpdService,
    TracesService,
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
