import { Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser } from '../common/auth-user';
import { ClientIp, CurrentUser } from '../common/decorators';
import { RgpdService } from './rgpd.service';

@ApiTags('rgpd')
@ApiBearerAuth()
@Controller('rgpd')
export class RgpdController {
  constructor(private readonly svc: RgpdService) {}

  @Get('utilisateurs/:id/export')
  export(
    @CurrentUser() u: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @ClientIp() ip: string | null,
  ) {
    return this.svc.export(u, id, ip);
  }

  @Delete('utilisateurs/:id')
  @HttpCode(204)
  erase(
    @CurrentUser() u: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @ClientIp() ip: string | null,
  ) {
    return this.svc.erase(u, id, ip);
  }
}
