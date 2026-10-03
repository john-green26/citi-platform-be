import { UnprocessableEntityException, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { SafeExceptionFilter } from './http-exception.filter';

function corsOrigins(raw: string | undefined): string[] {
  const configured =
    raw
      ?.split(',')
      .map((item) => item.trim())
      .filter(Boolean) ?? [];
  if (configured.length > 0) return configured;
  return ['http://127.0.0.1:4317', 'http://localhost:4317'];
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  app.use(cookieParser());
  app.setGlobalPrefix('api');
  app.enableCors({
    origin: corsOrigins(config.get<string>('CORS_ORIGIN')),
    credentials: true,
  });
  app.useGlobalFilters(new SafeExceptionFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
      exceptionFactory: (errors) => {
        const message = errors
          .flatMap((error) => Object.values(error.constraints ?? {}))
          .join(' ');
        return new UnprocessableEntityException(
          message || 'Check the values and try again.',
        );
      },
    }),
  );
  const port = Number(config.get<string>('PORT') ?? 4318);
  await app.listen(port, '0.0.0.0');
}

bootstrap().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : 'The API failed to start.';
  console.error(message);
  process.exit(1);
});
