import { Injectable, Module, OnModuleInit } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { InjectConnection, MongooseModule } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import { backfillLegacyTransactions } from '../wealth/legacy-transactions';
import { migrateStoredMoney } from '../wealth/migrate-money';
import { ensureMongo } from './mongo';

/** Runs before accounts are seeded so new writes are already stored as pence. */
@Injectable()
class StoredRecordMigration implements OnModuleInit {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  async onModuleInit(): Promise<void> {
    await migrateStoredMoney(this.connection);
    await backfillLegacyTransactions(this.connection);
  }
}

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
  providers: [StoredRecordMigration],
})
export class DatabaseModule {}
