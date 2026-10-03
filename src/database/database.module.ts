import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { ensureMongo } from './mongo';

@Module({
  imports: [
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (config: ConfigService) => ({
        uri: await ensureMongo(config),
        serverSelectionTimeoutMS: 8000,
      }),
    }),
  ],
})
export class DatabaseModule {}
