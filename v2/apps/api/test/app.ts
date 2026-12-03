import type { INestApplication } from "@nestjs/common";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { Test } from "@nestjs/testing";
import { sql } from "drizzle-orm";

import { runSeeds } from "../scripts/seed.js";
import { AppModule } from "../src/app.module.js";
import { configureApp } from "../src/bootstrap.js";
import type { Database } from "../src/database/client.js";
import { DB } from "../src/database/database.module.js";

export type TestApp = {
  app: NestFastifyApplication;
  db: Database;
  close: () => Promise<void>;
};

/** Levanta el API completo sobre Fastify, como en producción, contra la base de tests. */
export async function createTestApp(): Promise<TestApp> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
  await configureApp(app);
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  const db = (app as INestApplication).get<Database>(DB);
  return { app, db, close: () => app.close() };
}

/** Vacía todas las tablas y vuelve a sembrar el catálogo y los tramos. */
export async function resetDatabase(db: Database) {
  await db.execute(sql`
    truncate table
      closure_votes, closure_segments, road_closures, campus_segments,
      contributions, route_stops, routes, place_categories, categories, places,
      refresh_tokens, users
    restart identity cascade
  `);
  await runSeeds(process.env.DATABASE_URL!);
}
