import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

export type StorageMode = 'memory' | 'uri';

let memoryServer: MongoMemoryServer | null = null;
let storageMode: StorageMode = 'memory';

export function getStorageMode(): StorageMode {
  return storageMode;
}

async function resolveMongoUri(): Promise<string> {
  const configured = process.env.MONGODB_URI?.trim();
  if (configured) {
    storageMode = 'uri';
    return configured;
  }
  storageMode = 'memory';
  memoryServer = await MongoMemoryServer.create();
  return memoryServer.getUri('citi-wealth');
}

@Module({
  imports: [
    MongooseModule.forRootAsync({
      useFactory: async () => ({
        uri: await resolveMongoUri(),
      }),
    }),
  ],
})
export class DatabaseModule {}
