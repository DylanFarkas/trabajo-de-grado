import { Global, Inject, Module, type OnApplicationShutdown } from "@nestjs/common";
import type pg from "pg";

import { ENV } from "../config/config.module.js";
import type { Env } from "../config/env.js";
import { createDatabase, createPool } from "./client.js";

/** Pool de conexiones de node-postgres. */
export const PG_POOL = Symbol("PG_POOL");
/** Cliente de Drizzle sobre el pool. */
export const DB = Symbol("DB");

@Global()
@Module({
  providers: [
    { provide: PG_POOL, inject: [ENV], useFactory: (env: Env) => createPool(env.DATABASE_URL) },
    { provide: DB, inject: [PG_POOL], useFactory: (pool: pg.Pool) => createDatabase(pool) },
  ],
  exports: [PG_POOL, DB],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(PG_POOL) private readonly pool: pg.Pool) {}

  async onApplicationShutdown() {
    await this.pool.end();
  }
}
