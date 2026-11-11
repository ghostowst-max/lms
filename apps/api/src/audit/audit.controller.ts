import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { CurrentUser, Roles } from '../common/decorators';
import { AuthUser } from '../common/auth-user';
import { ZodPipe } from '../common/zod.pipe';
import { PrismaService } from '../prisma/prisma.service';

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  action: z.string().max(80).optional(),
});

@ApiTags('audit')
@ApiBearerAuth()
@Controller('audit')
@Roles('ADMINISTRATEUR')
export class AuditController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodPipe(querySchema)) q: z.infer<typeof querySchema>,
  ) {
    const db = this.prisma.tenant(user.etablissementId);
    return db.journalAudit.findMany({
      where: q.action ? { action: q.action } : {},
      orderBy: { createdAt: 'desc' },
      take: 50,
      skip: (q.page - 1) * 50,
    });
  }
}
