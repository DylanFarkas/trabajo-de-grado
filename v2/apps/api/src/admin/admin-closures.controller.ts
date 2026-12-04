import {
  CLOSURE_OPEN_STATUSES,
  adminCreateClosureSchema,
  extendClosureSchema,
  resolveClosureSchema,
  type AdminClosureDetail,
  type AdminClosureRow,
  type BusyClosureRow,
} from "@rutas/contracts";
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Query, UseGuards } from "@nestjs/common";
import { and, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";

import { CurrentUser, type RequestUser } from "../auth/current-user.js";
import { ClosuresService } from "../closures/closures.service.js";
import { closureNotFound } from "../closures/domain/rules.js";
import { idParam } from "../common/params.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import type { Database } from "../database/client.js";
import { DB } from "../database/database.module.js";
import { closureVotes, roadClosures, users } from "../database/schema/index.js";
import { AdminGuard } from "./admin.guard.js";

const reporter = alias(users, "reporter");
const resolver = alias(users, "resolver");
const listQuery = z.object({ limit: z.coerce.number().int().min(1).max(1000).default(300) });

const iso = (value: Date | null) => value?.toISOString() ?? null;

/** Vías cerradas desde el panel. Las reglas viven en ClosuresService, igual que para la app. */
@Controller("admin/closures")
@UseGuards(AdminGuard)
export class AdminClosuresController {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly closures: ClosuresService,
  ) {}

  /** Los más recientes con su autor y reputación; las pestañas y alertas las arma el panel. */
  @Get()
  async list(@Query(new ZodValidationPipe(listQuery)) query: z.output<typeof listQuery>): Promise<AdminClosureRow[]> {
    const rows = await this.db
      .select({
        closure: roadClosures,
        reporter_full_name: reporter.fullName,
        reporter_email: reporter.email,
        reporter_reputation: reporter.reputation,
      })
      .from(roadClosures)
      .leftJoin(reporter, eq(reporter.id, roadClosures.reportedBy))
      .orderBy(desc(roadClosures.createdAt))
      .limit(query.limit);
    const segments = await this.closures.segmentsOf(rows.map((row) => row.closure.id));
    return rows.map(({ closure, ...person }) => ({
      id: closure.id,
      source: closure.source,
      category: closure.category,
      description: closure.description,
      status: closure.status,
      confirm_score: closure.confirmScore,
      deny_score: closure.denyScore,
      created_at: closure.createdAt.toISOString(),
      expires_at: closure.expiresAt.toISOString(),
      closure_segments: segments.get(closure.id) ?? [],
      reporter:
        person.reporter_email === null
          ? null
          : {
              full_name: person.reporter_full_name,
              email: person.reporter_email,
              reputation: person.reporter_reputation ?? 0,
            },
    }));
  }

  /** Cierres vivos con sus tramos (los "ocupados" del mapa). */
  @Get("busy")
  async busy(): Promise<BusyClosureRow[]> {
    const rows = await this.db
      .select({ id: roadClosures.id, status: roadClosures.status })
      .from(roadClosures)
      .where(and(inArray(roadClosures.status, [...CLOSURE_OPEN_STATUSES]), gt(roadClosures.expiresAt, sql`now()`)));
    const segments = await this.closures.segmentsOf(rows.map((row) => row.id));
    return rows.map((row) => ({ ...row, closure_segments: segments.get(row.id) ?? [] }));
  }

  @Get(":id")
  async detail(@Param("id", idParam) id: number): Promise<AdminClosureDetail> {
    const voter = alias(users, "voter");
    const [[row], votes, segments] = await Promise.all([
      this.db
        .select({
          closure: roadClosures,
          reporter_full_name: reporter.fullName,
          reporter_email: reporter.email,
          reporter_reputation: reporter.reputation,
          resolver_full_name: resolver.fullName,
          resolver_email: resolver.email,
        })
        .from(roadClosures)
        .leftJoin(reporter, eq(reporter.id, roadClosures.reportedBy))
        .leftJoin(resolver, eq(resolver.id, roadClosures.resolvedBy))
        .where(eq(roadClosures.id, id)),
      this.db
        .select({
          vote: closureVotes.vote,
          on_site: closureVotes.onSite,
          position_source: closureVotes.positionSource,
          updated_at: closureVotes.updatedAt,
          voter_full_name: voter.fullName,
          voter_email: voter.email,
        })
        .from(closureVotes)
        .leftJoin(voter, eq(voter.id, closureVotes.voterId))
        .where(eq(closureVotes.closureId, id))
        .orderBy(desc(closureVotes.updatedAt)),
      this.closures.segmentsOf([id]),
    ]);
    if (!row) throw closureNotFound();
    const c = row.closure;
    return {
      closure: {
        id: c.id,
        source: c.source,
        category: c.category,
        description: c.description,
        status: c.status,
        on_site_report: c.onSiteReport,
        position_source: c.positionSource,
        estimated_hours: c.estimatedHours,
        confirm_score: c.confirmScore,
        deny_score: c.denyScore,
        review_note: c.reviewNote,
        resolved_at: iso(c.resolvedAt),
        confirmed_at: iso(c.confirmedAt),
        last_confirmed_at: iso(c.lastConfirmedAt),
        expires_at: c.expiresAt.toISOString(),
        created_at: c.createdAt.toISOString(),
        closure_segments: segments.get(c.id) ?? [],
        reporter:
          row.reporter_email === null
            ? null
            : { full_name: row.reporter_full_name, email: row.reporter_email, reputation: row.reporter_reputation ?? 0 },
        resolver: row.resolver_email === null ? null : { full_name: row.resolver_full_name, email: row.resolver_email },
      },
      votes: votes.map((vote) => ({
        vote: vote.vote,
        on_site: vote.on_site,
        position_source: vote.position_source,
        updated_at: vote.updated_at.toISOString(),
        voter: vote.voter_email === null ? null : { full_name: vote.voter_full_name, email: vote.voter_email },
      })),
    };
  }

  /** Cierre de la universidad: nace confirmado y dura lo que elige el admin (hasta 90 días). */
  @Post()
  @HttpCode(201)
  create(
    @CurrentUser() admin: RequestUser,
    @Body(new ZodValidationPipe(adminCreateClosureSchema)) body: z.output<typeof adminCreateClosureSchema>,
  ) {
    return this.closures.create(admin, {
      source: "admin",
      segmentKeys: body.segment_keys,
      category: body.category,
      description: body.description,
      durationHours: body.duration_hours,
    });
  }

  @Post(":id/resolve")
  resolve(
    @CurrentUser() admin: RequestUser,
    @Param("id", idParam) id: number,
    @Body(new ZodValidationPipe(resolveClosureSchema)) body: z.output<typeof resolveClosureSchema>,
  ) {
    return this.closures.resolve(admin, id, body.decision, body.review_note);
  }

  @Post(":id/extend")
  extend(
    @Param("id", idParam) id: number,
    @Body(new ZodValidationPipe(extendClosureSchema)) body: z.output<typeof extendClosureSchema>,
  ) {
    return this.closures.extend(id, body.duration_hours);
  }
}
