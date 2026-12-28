import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { recordDbQueryTime } from './prisma-timing.context.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });

function createExtendedClient(pool: pg.Pool) {
  const adapter = new PrismaPg(pool);
  const base = new PrismaClient({ adapter });

  return base.$extends({
    name: 'letgethome-query-timing',
    query: {
      async $allOperations({ args, query }) {
        const t0 = performance.now();
        try {
          return await query(args);
        } finally {
          recordDbQueryTime(performance.now() - t0);
        }
      },
    },
  });
}

export type ExtendedPrismaClient = ReturnType<typeof createExtendedClient>;

@Injectable()
export class PrismaService implements OnModuleDestroy {
  private readonly pool: pg.Pool;
  public readonly client: ExtendedPrismaClient;

  constructor() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL environment variable is required');
    }
    this.pool = new pg.Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 8_000,
    });
    this.client = createExtendedClient(this.pool);
  }

  async ping(): Promise<boolean> {
    const t0 = performance.now();
    try {
      await this.pool.query('SELECT 1');
      return true;
    } finally {
      recordDbQueryTime(performance.now() - t0);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.$disconnect();
    await this.pool.end();
  }
}
