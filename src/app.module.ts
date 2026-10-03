import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module';
import { WealthModule } from './wealth/wealth.module';

@Module({
  imports: [DatabaseModule, WealthModule],
})
export class AppModule {}
