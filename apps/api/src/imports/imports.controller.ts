import {
  BadRequestException,
  Controller,
  Param,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { csvImportKindSchema } from '@lms/shared';
import { AuthUser } from '../common/auth-user';
import { ClientIp, CurrentUser, Roles } from '../common/decorators';
import { ImportsService } from './imports.service';

const MAX_BYTES = 2 * 1024 * 1024;

@ApiTags('imports')
@ApiBearerAuth()
@Controller('imports')
export class ImportsController {
  constructor(private readonly svc: ImportsService) {}

  @Post('competences')
  @Roles('ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: { type: 'object', properties: { fichier: { type: 'string', format: 'binary' } } },
  })
  @UseInterceptors(FileInterceptor('fichier', { limits: { fileSize: MAX_BYTES, files: 1 } }))
  competences(
    @CurrentUser() u: AuthUser,
    @ClientIp() ip: string | null,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Fichier manquant');
    return this.svc.importCompetences(u, file.buffer, ip);
  }

  @Post(':kind')
  @Roles('ADMINISTRATEUR')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: { type: 'object', properties: { fichier: { type: 'string', format: 'binary' } } },
  })
  @UseInterceptors(FileInterceptor('fichier', { limits: { fileSize: MAX_BYTES, files: 1 } }))
  users(
    @CurrentUser() u: AuthUser,
    @ClientIp() ip: string | null,
    @Param('kind') kind: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const parsed = csvImportKindSchema.safeParse(kind);
    if (!parsed.success) throw new BadRequestException('Type d import inconnu');
    if (!file) throw new BadRequestException('Fichier manquant');
    return this.svc.importUsers(u, parsed.data, file.buffer, ip);
  }
}
