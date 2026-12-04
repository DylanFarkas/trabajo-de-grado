import {
  CLOSURE_OPEN_STATUSES,
  CLOSURE_PUBLIC_STATUSES,
  type ActiveClosureRow,
  type ClosureCategory,
  type MyClosureRow,
  type MyClosureVoteRow,
  type ClosureResolution,
  type ClosureVote,
  type ClosureVoteResult,
  type PositionSource,
} from "@rutas/contracts";
import { Inject, Injectable } from "@nestjs/common";
import { and, desc, eq, gt, inArray, sql } from "drizzle-orm";

import type { RequestUser } from "../auth/current-user.js";
import { ApiException } from "../common/api-exception.js";
import type { Database } from "../database/client.js";
import { DB } from "../database/database.module.js";
import { closureSegments, closureVotes, roadClosures, users } from "../database/schema/index.js";
import { advisoryXactLock, transactionNow, type Executor } from "../database/transaction.js";
import { ClosureEvents } from "../realtime/closure-events.js";
import {
  applyAdminExtension,
  applyAdminResolution,
  checkCanVote,
  checkReportLimits,
  closureNotFound,
  initialAdminState,
  initialCommunityState,
  recalc,
  reputationDeltas,
  type ClosureState,
} from "./domain/rules.js";

type ClosureRow = typeof roadClosures.$inferSelect;

export function toClosureState(row: ClosureRow): ClosureState {
  return {
    reportedBy: row.reportedBy,
    source: row.source,
    status: row.status,
    onSiteReport: row.onSiteReport,
    confirmScore: row.confirmScore,
    denyScore: row.denyScore,
    confirmedAt: row.confirmedAt,
    lastConfirmedAt: row.lastConfirmedAt,
    resolvedBy: row.resolvedBy,
    resolvedAt: row.resolvedAt,
    expiresAt: row.expiresAt,
  };
}

/** Lee el cierre y lo bloquea hasta el fin de la transacción. */
export async function lockClosure(tx: Executor, id: number): Promise<ClosureRow> {
  const [row] = await tx.select().from(roadClosures).where(eq(roadClosures.id, id)).for("update").limit(1);
  if (!row) throw closureNotFound();
  return row;
}

export async function votesOf(tx: Executor, closureId: number) {
  return tx
    .select({ voterId: closureVotes.voterId, vote: closureVotes.vote, onSite: closureVotes.onSite })
    .from(closureVotes)
    .where(eq(closureVotes.closureId, closureId));
}

/** Suma los ajustes de reputación (los escribe solo el API, nunca un cliente). */
export async function applyReputation(tx: Executor, deltas: Map<string, number>) {
  for (const [userId, delta] of deltas) {
    if (delta !== 0) {
      await tx.update(users).set({ reputation: sql`${users.reputation} + ${delta}` }).where(eq(users.id, userId));
    }
  }
}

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
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly events: ClosureEvents,
  ) {}

  /**
   * Crea un cierre y sus tramos en una transacción (lo que hacía report_closure en la v1).
   * Un tramo no puede estar en dos cierres abiertos: los tramos se bloquean en orden y luego se
   * busca un cierre vivo que ya los cubra; el segundo reporte recibe el id del existente.
   */
  async create(actor: RequestUser, input: NewClosure): Promise<{ id: number }> {
    const result = await this.db.transaction(async (tx) => {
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
    this.events.changed();
    return result;
  }

  /**
   * Vota (o cambia el voto) y recalcula el cierre en la misma transacción, con el cierre bloqueado:
   * dos votos simultáneos se aplican uno detrás del otro.
   */
  async vote(
    actor: RequestUser,
    closureId: number,
    input: { vote: ClosureVote; onSite: boolean; positionSource: PositionSource },
  ): Promise<ClosureVoteResult> {
    const result = await this.db.transaction(async (tx) => {
      const now = await transactionNow(tx);
      const row = await lockClosure(tx, closureId);
      const closure = toClosureState(row);
      checkCanVote(closure, actor.id, now);

      await tx
        .insert(closureVotes)
        .values({
          closureId,
          voterId: actor.id,
          vote: input.vote,
          onSite: input.onSite,
          positionSource: input.positionSource,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [closureVotes.closureId, closureVotes.voterId],
          set: { vote: input.vote, onSite: input.onSite, positionSource: input.positionSource, updatedAt: now },
        });

      const votes = await votesOf(tx, closureId);
      const patch = recalc(closure, votes, input.vote === "still_closed", now)!;
      const updated: ClosureState = { ...closure, ...patch };
      await tx.update(roadClosures).set({ ...patch, updatedAt: now }).where(eq(roadClosures.id, closureId));
      await applyReputation(tx, reputationDeltas(closure, updated, votes));

      return { status: updated.status, confirm_score: updated.confirmScore, deny_score: updated.denyScore };
    });
    this.events.changed();
    return result;
  }

  /**
   * Cierres vivos para el mapa. Sin sesión: reportados en el sitio y confirmados. Con sesión,
   * también los candidatos. `mine` marca los de la persona sin publicar quién reportó cada uno.
   */
  async active(viewer: RequestUser | null): Promise<ActiveClosureRow[]> {
    const statuses = viewer ? [...CLOSURE_OPEN_STATUSES] : [...CLOSURE_PUBLIC_STATUSES];
    const rows = await this.db
      .select()
      .from(roadClosures)
      .where(and(inArray(roadClosures.status, statuses), gt(roadClosures.expiresAt, sql`now()`)))
      .orderBy(desc(roadClosures.createdAt));
    const segments = await this.segmentsOf(rows.map((row) => row.id));
    return rows.map((row) => ({
      id: row.id,
      source: row.source,
      category: row.category,
      description: row.description,
      status: row.status as ActiveClosureRow["status"],
      estimated_hours: row.estimatedHours,
      confirm_score: row.confirmScore,
      deny_score: row.denyScore,
      last_confirmed_at: row.lastConfirmedAt?.toISOString() ?? null,
      expires_at: row.expiresAt.toISOString(),
      created_at: row.createdAt.toISOString(),
      mine: viewer !== null && row.reportedBy === viewer.id,
      closure_segments: segments.get(row.id) ?? [],
    }));
  }

  /** Voto propio por cierre. */
  async myVotes(userId: string): Promise<MyClosureVoteRow[]> {
    return this.db
      .select({ closure_id: closureVotes.closureId, vote: closureVotes.vote })
      .from(closureVotes)
      .where(eq(closureVotes.voterId, userId));
  }

  /** Reportes comunitarios de la persona, en cualquier estado (los 50 más recientes). */
  async myReports(userId: string): Promise<MyClosureRow[]> {
    const rows = await this.db
      .select()
      .from(roadClosures)
      .where(and(eq(roadClosures.reportedBy, userId), eq(roadClosures.source, "community")))
      .orderBy(desc(roadClosures.createdAt))
      .limit(50);
    const segments = await this.segmentsOf(rows.map((row) => row.id));
    return rows.map((row) => ({
      id: row.id,
      category: row.category,
      description: row.description,
      status: row.status,
      on_site_report: row.onSiteReport,
      confirm_score: row.confirmScore,
      deny_score: row.denyScore,
      review_note: row.reviewNote,
      expires_at: row.expiresAt.toISOString(),
      created_at: row.createdAt.toISOString(),
      closure_segments: segments.get(row.id) ?? [],
    }));
  }

  /** Tramos de varios cierres, agrupados por cierre y en orden de clave. */
  async segmentsOf(ids: number[]): Promise<Map<number, { segment_key: string }[]>> {
    const grouped = new Map<number, { segment_key: string }[]>();
    if (ids.length === 0) return grouped;
    const rows = await this.db
      .select()
      .from(closureSegments)
      .where(inArray(closureSegments.closureId, ids))
      .orderBy(closureSegments.closureId, closureSegments.segmentKey);
    for (const row of rows) {
      const list = grouped.get(row.closureId) ?? [];
      list.push({ segment_key: row.segmentKey });
      grouped.set(row.closureId, list);
    }
    return grouped;
  }

  /**
   * Un admin confirma, rechaza o reabre (termina) un cierre. La nota siempre se guarda; un cierre
   * que ya terminó solo admite cambiar la nota. Si cambia el estado se liquida la reputación.
   */
  async resolve(admin: RequestUser, closureId: number, decision: ClosureResolution, note: string | null) {
    await this.db.transaction(async (tx) => {
      const now = await transactionNow(tx);
      const closure = toClosureState(await lockClosure(tx, closureId));
      const patch = applyAdminResolution(closure, decision, note, admin.id, now);
      await tx.update(roadClosures).set({ ...patch, updatedAt: now }).where(eq(roadClosures.id, closureId));
      if (patch.status) {
        const updated: ClosureState = { ...closure, ...patch };
        await applyReputation(tx, reputationDeltas(closure, updated, await votesOf(tx, closureId)));
      }
    });
    this.events.changed();
    return { id: closureId };
  }

  /** Nueva fecha de fin desde ahora, con el tope de 90 días. */
  async extend(closureId: number, hours: number) {
    await this.db.transaction(async (tx) => {
      const now = await transactionNow(tx);
      const closure = toClosureState(await lockClosure(tx, closureId));
      const patch = applyAdminExtension(closure, hours, now);
      await tx.update(roadClosures).set({ ...patch, updatedAt: now }).where(eq(roadClosures.id, closureId));
    });
    this.events.changed();
    return { id: closureId };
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
