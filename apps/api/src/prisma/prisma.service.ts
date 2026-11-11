import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { forTenant, TenantClient } from './tenant';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  /** Client cloisonné sur l'établissement de l'utilisateur authentifié. */
  tenant(etablissementId: string): TenantClient {
    return forTenant(this, etablissementId);
  }
}
