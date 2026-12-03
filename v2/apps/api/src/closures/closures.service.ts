import {
  CLOSURE_OPEN_STATUSES,
  type ClosureCategory,
  type PositionSource,
} from "@rutas/contracts";
import { Inject, Injectable } from "@nestjs/common";
import { and, eq, gt, inArray, sql } from "drizzle-orm";

import type { RequestUser } from "../auth/current-user.js";
import { ApiException } from "../common/api-exception.js";
import type { Database } from "../database/client.js";
import { DB } from "../database/database.module.js";
import { closureSegments, roadClosures } from "../database/schema/index.js";
import { advisoryXactLock, transactionNow, type Executor } from "../database/transaction.js";
import { checkReportLimits, initialAdminState, initialCommunityState } from "./domain/rules.js";

export type NewClosure = {
  segmentKeys: string[];
  category: ClosureCategory;
  description: string;
} & (
  | { source: "community"; onSite: boolean; positionSource: PositionSource; estimatedHours: number | null }
  | { source: "admin"; durationHours: number }
);

@Injectable()
export class ClosuresService {
  constructor(@Inject(DB) private readonly db: Database) {}

  /**
   * Crea un cierre y sus tramos en una transacción (lo que hacía report_closure en la v1).
   * Un tramo no puede estar en dos cierres abiertos: los tramos se bloquean en orden y luego se
   * busca un cierre vivo que ya los cubra; el segundo reporte recibe el id del existente.
   */
  async create(actor: RequestUser, input: NewClosure): Promise<{ id: number }> {
    return this.db.transaction(async (tx) => {
      const now = await transactionNow(tx);

      if (input.source === "community" && actor.role !== "admin") {
        await advisoryXactLock(tx, `closure-user:${actor.id}`);
        const { open, daily } = await this.reportCounts(tx, actor.id, now);
        checkReportLimits(open, daily);
      }

      const keys = input.segmentKeys.toSorted();
      for (const key of keys) await advisoryXactLock(tx, `closure-segment:${key}`);
      const [overlap] = await tx
        .select({ closureId: closureSegments.closureId })
        .from(closureSegments)
        .innerJoin(roadClosures, eq(roadClosures.id, closureSegments.closureId))
        .where(
          and(
            inArray(closureSegments.segmentKey, keys),
            inArray(roadClosures.status, [...CLOSURE_OPEN_STATUSES]),
            gt(roadClosures.expiresAt, now),
          ),
        )
        .limit(1);
      if (overlap) {
        throw new ApiException(
          409,
          "closure_overlap",
          "Ese tramo ya tiene un reporte activo. Valídalo en lugar de crear otro.",
          { closure_id: overlap.closureId },
        );
      }

      const state =
        input.source === "admin"
          ? {
              ...initialAdminState(input.durationHours, now),
              onSiteReport: false,
              positionSource: "simulated" as const,
              // Horas estimadas con el tope de la columna (1 a 720), como guardaba la v1.
              estimatedHours: Math.min(720, Math.max(1, Math.round(input.durationHours))),
            }
          : {
              ...initialCommunityState(input.onSite, now),
              onSiteReport: input.onSite,
              positionSource: input.positionSource,
              estimatedHours: input.estimatedHours,
            };

      const [created] = await tx
        .insert(roadClosures)
        .values({
          reportedBy: actor.id,
          category: input.category,
          description: input.description,
          ...state,
          createdAt: now,
          updatedAt: now,
        })
        .returning({ id: roadClosures.id });
      await tx.insert(closureSegments).values(keys.map((segmentKey) => ({ closureId: created!.id, segmentKey })));
      return { id: created!.id };
    });
  }

  /** Reportes abiertos de la persona y reportes de las últimas 24 h. */
  private async reportCounts(tx: Executor, userId: string, now: Date) {
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const [row] = await tx
      .select({
        open: sql<number>`count(*) filter (where ${inArray(roadClosures.status, [...CLOSURE_OPEN_STATUSES])} and ${gt(roadClosures.expiresAt, now)})`.mapWith(Number),
        daily: sql<number>`count(*) filter (where ${gt(roadClosures.createdAt, dayAgo)})`.mapWith(Number),
      })
      .from(roadClosures)
      .where(eq(roadClosures.reportedBy, userId));
    return { open: row?.open ?? 0, daily: row?.daily ?? 0 };
  }
}
