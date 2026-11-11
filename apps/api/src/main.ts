import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { env } from './config/env';
import { setupApp, setupSwagger } from './setup-app';

async function bootstrap(): Promise<void> {
  const config = env();
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.set('trust proxy', 1);
  setupApp(app);
  if (config.NODE_ENV !== 'production') setupSwagger(app);
  await app.listen(config.API_PORT);
  new Logger('Bootstrap').log(`API demarree sur le port ${config.API_PORT}`);
}

void bootstrap();
