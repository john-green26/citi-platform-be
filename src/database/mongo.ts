import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ConfigService } from '@nestjs/config';
import mongoose from 'mongoose';

const DEFAULT_URI = 'mongodb://127.0.0.1:27017/citi-wealth';

export function supportsTransactions(hello: {
  setName?: unknown;
  msg?: unknown;
}): boolean {
  return (
    (typeof hello.setName === 'string' && hello.setName.length > 0) ||
    hello.msg === 'isdbgrid'
  );
}

export async function ensureMongo(config: ConfigService): Promise<string> {
  const uri = config.get<string>('MONGODB_URI')?.trim() || DEFAULT_URI;
  if (await canConnect(uri)) {
    await assertTransactionSupport(uri);
    return uri;
  }

  let parsed: URL;
  try {
    parsed = new URL(uri);
  } catch {
    throw new Error(
      'MongoDB could not be started. MONGODB_URI is not a valid mongodb:// connection string.',
    );
  }

  const local =
    parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost';
  const target = describe(parsed);
  if (!local) {
    throw new Error(
      `MongoDB is not reachable at ${target}. Start that server, or point MONGODB_URI at a running database. The API will not start without it.`,
    );
  }

  const port = Number(parsed.port || 27017);
  const dbpath = resolve(
    process.cwd(),
    config.get<string>('MONGODB_DBPATH')?.trim() || 'data/db',
  );
  const binary = findMongod();
  if (!binary) {
    throw new Error(
      `MongoDB is not reachable at ${target}, and the mongod command was not found. Install MongoDB Community Server so mongod is on PATH (or set MONGOD_BIN), then start the API again. Local data is stored in ${dbpath}.`,
    );
  }

  mkdirSync(dbpath, { recursive: true });
  const logpath = join(resolve(dbpath, '..'), 'mongod.log');
  const code = await forkMongod(binary, dbpath, logpath, port);
  if (!(await canConnect(uri, 10000))) {
    throw new Error(
      `MongoDB could not be started on port ${port} (mongod exit ${code ?? 'unknown'}). Data directory: ${dbpath}. See ${logpath} for the server log. The API will not start until MongoDB is accepting connections.`,
    );
  }
  await ensureReplicaSet(memberHost(parsed.hostname), port);
  await assertTransactionSupport(uri);
  return uri;
}

function memberHost(hostname: string): string {
  return hostname === 'localhost' ? '127.0.0.1' : hostname;
}

function isLocalUri(uri: string): boolean {
  try {
    const parsed = new URL(uri);
    return parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost';
  } catch {
    return false;
  }
}

async function assertTransactionSupport(uri: string): Promise<void> {
  const connection = mongoose.createConnection(uri, {
    serverSelectionTimeoutMS: 8000,
    connectTimeoutMS: 8000,
    ...(isLocalUri(uri) ? { directConnection: true } : {}),
  });
  try {
    await connection.asPromise();
    const admin = connection.db?.admin();
    if (!admin) throw new Error('MongoDB admin database is unavailable.');
    const hello: unknown = await admin.command({ hello: 1 });
    const record =
      hello && typeof hello === 'object'
        ? (hello as { setName?: unknown; msg?: unknown })
        : {};
    if (supportsTransactions(record)) return;
    let target = 'the configured server';
    try {
      target = describe(new URL(uri));
    } catch {
      target = 'the configured server';
    }
    throw new Error(
      `MongoDB at ${target} is a standalone server. Cash movements commit in one transaction, which requires a replica set. A single-node set is enough. Stop the standalone server and start the API again so it can launch one, or point MONGODB_URI at a replica set.`,
    );
  } finally {
    await connection.close().catch(() => undefined);
  }
}

function describe(parsed: URL): string {
  const db = parsed.pathname.replace(/^\//, '') || '(default database)';
  return `${parsed.hostname}:${parsed.port || '27017'}/${db}`;
}

function findMongod(): string | null {
  const candidates = [
    process.env.MONGOD_BIN,
    '/usr/local/bin/mongod',
    '/usr/bin/mongod',
    '/opt/homebrew/bin/mongod',
  ].filter((value): value is string => Boolean(value));
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  const pathEntries = (process.env.PATH ?? '').split(':').filter(Boolean);
  for (const directory of pathEntries) {
    const candidate = join(directory, 'mongod');
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

function forkMongod(
  binary: string,
  dbpath: string,
  logpath: string,
  port: number,
): Promise<number | null> {
  return new Promise((resolveExit) => {
    const child = spawn(
      binary,
      [
        '--dbpath',
        dbpath,
        '--bind_ip',
        '127.0.0.1',
        '--port',
        String(port),
        '--logpath',
        logpath,
        '--fork',
        '--replSet',
        'rs0',
      ],
      { stdio: 'ignore' },
    );
    child.once('error', () => resolveExit(null));
    child.once('exit', (code) => resolveExit(code));
  });
}

async function ensureReplicaSet(hostname: string, port: number): Promise<void> {
  const uri = `mongodb://${hostname}:${port}/admin?directConnection=true`;
  const connection = mongoose.createConnection(uri, {
    serverSelectionTimeoutMS: 8000,
    connectTimeoutMS: 8000,
  });
  try {
    await connection.asPromise();
    const admin = connection.db?.admin();
    if (!admin) throw new Error('MongoDB admin database is unavailable.');
    try {
      await admin.command({
        replSetInitiate: {
          _id: 'rs0',
          members: [{ _id: 0, host: `${hostname}:${port}` }],
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (!/already initialized/i.test(message)) throw error;
    }
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const hello = await admin.command({ hello: 1 });
      if (hello.isWritablePrimary) return;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new Error(
      'MongoDB started, but the local replica set did not become writable.',
    );
  } finally {
    await connection.close().catch(() => undefined);
  }
}

async function canConnect(uri: string, timeoutMs = 2000): Promise<boolean> {
  const connection = mongoose.createConnection(uri, {
    serverSelectionTimeoutMS: timeoutMs,
    connectTimeoutMS: timeoutMs,
    ...(isLocalUri(uri) ? { directConnection: true } : {}),
  });
  try {
    await connection.asPromise();
    await connection.close();
    return true;
  } catch {
    await connection.close().catch(() => undefined);
    return false;
  }
}
