import { Global, Module } from '@nestjs/common';
import { FichiersController } from './fichiers.controller';
import { StockageService } from './stockage.service';

@Global()
@Module({
  controllers: [FichiersController],
  providers: [StockageService],
  exports: [StockageService],
})
export class StockageModule {}
