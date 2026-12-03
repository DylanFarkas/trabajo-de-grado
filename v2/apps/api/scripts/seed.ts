import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadDotEnv, parseEnv } from "../src/config/env.js";
import { createPool } from "../src/database/client.js";

/** Raíz del API, tanto desde `scripts/` (tsx) como desde `dist/scripts/` (build). */
export function apiRoot() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  return path.basename(path.dirname(here)) === "dist" ? path.resolve(here, "../..") : path.resolve(here, "..");
}

/**
 * Corre las semillas SQL en orden de nombre, cada una en su transacción. Todas usan
 * `on conflict do nothing`: no pisan fichas que el admin ya editó y se pueden correr siempre.
 */
export async function runSqlSeeds(databaseUrl: string, log: (line: string) => void = () => {}) {
  const folder = path.join(apiRoot(), "seeds", "sql");
  const files = (await readdir(folder)).filter((name) => name.endsWith(".sql")).toSorted();
  const pool = createPool(databaseUrl);
  const client = await pool.connect();
  try {
    for (const file of files) {
      const sqlText = await readFile(path.join(folder, file), "utf8");
      await client.query("begin");
      try {
        await client.query(sqlText);
        await client.query("commit");
      } catch (error) {
        await client.query("rollback");
        throw new Error(`Falló la semilla ${file}: ${(error as Error).message}`, { cause: error });
      }
      log(`✓ ${file}`);
    }
  } finally {
    client.release();
    await pool.end();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  loadDotEnv();
  const env = parseEnv();
  await runSqlSeeds(env.DATABASE_URL, (line) => console.log(line));
  console.log("Semillas aplicadas.");
}
