import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { AuthService } from './auth.service';

function redact(error: unknown): string {
  const message = error instanceof Error ? error.message : 'seed failed';
  return message.replace(/mongodb(\+srv)?:\/\/\S+/gi, 'mongodb://[redacted]');
}

async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  try {
    const result = await app.get(AuthService).seedAdmin();
    process.stdout.write(`seed:admin ${result.status} ${result.email}\n`);
  } finally {
    await app.close();
  }
}

void main().catch((error: unknown) => {
  process.stderr.write(`${redact(error)}\n`);
  process.exitCode = 1;
});
