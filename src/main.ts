import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { configureApp } from './http-security';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  const config = app.get(ConfigService);
  const port = Number(config.get<string>('PORT') ?? 4318);
  await app.listen(port, '0.0.0.0');
}

bootstrap().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : 'The API failed to start.';
  console.error(message);
  process.exit(1);
});
