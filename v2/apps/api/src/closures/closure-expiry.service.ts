import { CLOSURE_OPEN_STATUSES } from "@rutas/contracts";
import { Inject, Injectable, Logger, type OnApplicationBootstrap } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { and, inArray, lte, sql } from "drizzle-orm";

import { ENV } from "../config/config.module.js";
import type { Env } from "../config/env.js";
import type { Database } from "../database/client.js";
import { DB } from "../database/database.module.js";
import { refreshTokens, roadClosures } from "../database/schema/index.js";
import { transactionNow } from "../database/transaction.js";
import { ClosureEvents } from "../realtime/closure-events.js";
import { reputationDeltas } from "./domain/rules.js";
import { applyReputation, toClosureState, votesOf } from "./closures.service.js";

/** Id fijo del advisory lock del job: si hay varias instancias del API, solo una lo corre a la vez. */
const EXPIRY_LOCK_ID = 7_301_020;

/**
 * Reemplaza el job `expire-road-closures` de pg_cron. La app ya ignora lo vencido (filtra por
 * expires_at); el job deja el estado al día, liquida la reputación y avisa a las apps abiertas.
 */
@Injectable()
export class ClosureExpiryService implements OnApplicationBootstrap {
  private readonly logger = new Logger("ClosureExpiry");

  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(ENV) private readonly env: Env,
    private readonly events: ClosureEvents,
  ) {}

  onApplicationBootstrap() {
    // Al arrancar se pone al día lo que venció mientras el API estaba apagado.
    if (this.env.NODE_ENV !== "test") void this.expireDue().catch((error) => this.logger.error(error));
  }

  @Cron(CronExpression.EVERY_5_MINUTES, { name: "expire-road-closures" })
  async scheduledExpiry() {
    try {
      const count = await this.expireDue();
      if (count > 0) this.logger.log(`${count} cierre(s) vencido(s).`);
    } catch (error) {
      this.logger.error(error);
    }
  }

  /** Pasa a `expired` todo cierre abierto cuya fecha ya pasó. Devuelve cuántos cambió. */
  async expireDue(): Promise<number> {
    const count = await this.db.transaction(async (tx) => {
      const lock = await tx.execute<{ locked: boolean }>(sql`select pg_try_advisory_xact_lock(${EXPIRY_LOCK_ID}) as locked`);
      if (!lock.rows[0]?.locked) return 0;

      const now = await transactionNow(tx);
      const due = await tx
        .select()
        .from(roadClosures)
        .where(and(inArray(roadClosures.status, [...CLOSURE_OPEN_STATUSES]), lte(roadClosures.expiresAt, now)))
        .for("update");

      const deltas = new Map<string, number>();
      for (const row of due) {
        const before = toClosureState(row);
        const after = { ...before, status: "expired" as const };
        const settled = reputationDeltas(before, after, await votesOf(tx, row.id));
        for (const [userId, delta] of settled) deltas.set(userId, (deltas.get(userId) ?? 0) + delta);
      }

      if (due.length > 0) {
        await tx
          .update(roadClosures)
          .set({ status: "expired", updatedAt: now })
          .where(inArray(roadClosures.id, due.map((row) => row.id)));
        await applyReputation(tx, deltas);
      }
      return due.length;
    });
    if (count > 0) this.events.changed();
    return count;
  }

  /** Limpieza diaria: refresh tokens vencidos hace más de 30 días. */
  @Cron(CronExpression.EVERY_DAY_AT_4AM, { name: "prune-refresh-tokens" })
  async pruneRefreshTokens() {
    await this.db.delete(refreshTokens).where(lte(refreshTokens.expiresAt, sql`now() - interval '30 days'`));
  }
}
