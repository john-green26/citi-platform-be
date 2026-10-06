import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module';
import { RateLimitModule } from './auth/rate-limit.module';
import { DatabaseModule } from './database/database.module';
import { WealthModule } from './wealth/wealth.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    RateLimitModule,
    AuthModule,
    WealthModule,
  ],
})
export class AppModule {}
