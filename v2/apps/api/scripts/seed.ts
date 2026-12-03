import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { notInArray, sql } from "drizzle-orm";

import { loadDotEnv, parseEnv } from "../src/config/env.js";
import { createDatabase, createPool } from "../src/database/client.js";
import { campusSegments, type LineStringGeometry } from "../src/database/schema/index.js";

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

type SegmentFeature = {
  properties: {
    key: string;
    kind: "osm" | "pasillo";
    name: string | null;
    highway: string | null;
    vehicle: boolean;
    lengthM: number | null;
  };
  geometry: LineStringGeometry;
};

/**
 * Carga seeds/segments.geojson (generado por `pnpm segments:sync` desde el GeoJSON de la app) en
 * campus_segments. Son datos derivados: se actualizan y se borran los tramos que ya no existen.
 */
export async function runSegmentSeed(databaseUrl: string, log: (line: string) => void = () => {}) {
  const file = path.join(apiRoot(), "seeds", "segments.geojson");
  const { features } = JSON.parse(await readFile(file, "utf8")) as { features: SegmentFeature[] };
  const rows = features.map(({ properties, geometry }) => ({ ...properties, geometry }));

  const pool = createPool(databaseUrl);
  const db = createDatabase(pool);
  try {
    await db.transaction(async (tx) => {
      for (let start = 0; start < rows.length; start += 200) {
        await tx
          .insert(campusSegments)
          .values(rows.slice(start, start + 200))
          .onConflictDoUpdate({
            target: campusSegments.key,
            set: {
              kind: sql`excluded.kind`,
              name: sql`excluded.name`,
              highway: sql`excluded.highway`,
              vehicle: sql`excluded.vehicle`,
              lengthM: sql`excluded.length_m`,
              geometry: sql`excluded.geometry`,
            },
          });
      }
      await tx.delete(campusSegments).where(
        notInArray(
          campusSegments.key,
          rows.map((row) => row.key),
        ),
      );
    });
    log(`✓ ${rows.length} tramos del campus`);
  } finally {
    await pool.end();
  }
}

/** Todas las semillas: catálogo (SQL) y tramos del campus. */
export async function runSeeds(databaseUrl: string, log: (line: string) => void = () => {}) {
  await runSqlSeeds(databaseUrl, log);
  await runSegmentSeed(databaseUrl, log);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  loadDotEnv();
  const env = parseEnv();
  await runSeeds(env.DATABASE_URL, (line) => console.log(line));
  console.log("Semillas aplicadas.");
}
