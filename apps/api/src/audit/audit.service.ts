import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface AuditEntry {
  etablissementId: string | null;
  acteurId: string | null;
  action: string;
  cibleType?: string;
  cibleId?: string;
  /** Metadonnees non sensibles uniquement (jamais d e-mail, mot de passe ou secret). */
  details?: Prisma.InputJsonValue;
  ip?: string | null;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(entry: AuditEntry): Promise<void> {
    await this.prisma.journalAudit.create({
      data: {
        etablissementId: entry.etablissementId,
        acteurId: entry.acteurId,
        action: entry.action,
        cibleType: entry.cibleType,
        cibleId: entry.cibleId,
        details: entry.details,
        ip: entry.ip ?? undefined,
      },
    });
  }
}
