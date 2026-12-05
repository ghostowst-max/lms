import { tmpdir } from 'node:os';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags } from '@nestjs/swagger';
import { adressesMediasSchema } from '@lms/shared';
import { diskStorage } from 'multer';
import type { z } from 'zod';
import { AuthUser } from '../common/auth-user';
import { CurrentUser, Roles } from '../common/decorators';
import { ZodPipe } from '../common/zod.pipe';
import { FichierRecu, MediasService } from './medias.service';
import { TAILLE_MAX } from './signature';

const uuid = new ParseUUIDPipe();
const PERSONNEL = ['ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE'] as const;

@ApiTags('medias')
@Controller()
export class MediasController {
  constructor(private readonly medias: MediasService) {}

  /** Envoi d'un fichier pour un cours (champ multipart `fichier`) : type vérifié par signature. */
  @Post('cours/:coursId/medias')
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR')
  @UseInterceptors(
    FileInterceptor('fichier', {
      // sur disque (pas en mémoire) : une vidéo peut peser plusieurs centaines de Mo
      storage: diskStorage({ destination: tmpdir() }),
      limits: { fileSize: TAILLE_MAX.VIDEO, files: 1, fields: 5 },
    }),
  )
  envoyer(
    @CurrentUser() u: AuthUser,
    @Param('coursId', uuid) coursId: string,
    @UploadedFile() fichier: FichierRecu | undefined,
  ) {
    return this.medias.envoyer(u, coursId, fichier);
  }

  /** Médias déjà envoyés pour un cours (bibliothèque de l'éditeur). */
  @Get('cours/:coursId/medias')
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR')
  duCours(@CurrentUser() u: AuthUser, @Param('coursId', uuid) coursId: string) {
    return this.medias.duCours(u, coursId);
  }

  /** Adresses signées des médias d'une leçon (ceux que l'appelant peut voir). */
  @Post('medias/adresses')
  @HttpCode(200)
  @Roles('ELEVE', ...PERSONNEL)
  adresses(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(adressesMediasSchema)) dto: z.output<typeof adressesMediasSchema>,
  ) {
    return this.medias.adresses(u, dto.ids);
  }

  @Delete('medias/:id')
  @HttpCode(204)
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR')
  supprimer(@CurrentUser() u: AuthUser, @Param('id', uuid) id: string) {
    return this.medias.supprimer(u, id);
  }
}
