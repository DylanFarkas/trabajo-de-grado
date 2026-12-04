import { sql } from "drizzle-orm";

import type { Database } from "./client.js";

export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
export type Executor = Database | Transaction;

/** Hora de la transacción (`now()` de Postgres). Todas las fechas de una operación salen de aquí. */
export async function transactionNow(tx: Executor): Promise<Date> {
  const result = await tx.execute<{ now: Date | string }>(sql`select now() as now`);
  const value = result.rows[0]!.now;
  return value instanceof Date ? value : new Date(value);
}

/** Lock exclusivo hasta el fin de la transacción, identificado por un texto. */
export async function advisoryXactLock(tx: Executor, key: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`);
}
