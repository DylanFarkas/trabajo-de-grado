import { migrate } from "drizzle-orm/node-postgres/migrator";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadDotEnv, parseEnv } from "../src/config/env.js";
import { createDatabase, createPool } from "../src/database/client.js";

/** Carpeta `drizzle/` del API, tanto desde `scripts/` (tsx) como desde `dist/scripts/` (build). */
export function migrationsFolder() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const root = path.basename(path.dirname(here)) === "dist" ? path.resolve(here, "../..") : path.resolve(here, "..");
  return path.join(root, "drizzle");
}

export async function runMigrations(databaseUrl: string) {
  const pool = createPool(databaseUrl);
  try {
    await migrate(createDatabase(pool), { migrationsFolder: migrationsFolder() });
  } finally {
    await pool.end();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  loadDotEnv();
  const env = parseEnv();
  await runMigrations(env.DATABASE_URL);
  console.log("Migraciones aplicadas.");
}
