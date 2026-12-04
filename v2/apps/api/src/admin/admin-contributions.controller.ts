import {
  adminCreateContributionSchema,
  adminUpdateContributionSchema,
  contributionActiveSchema,
  reviewContributionSchema,
  type AdminContributionDetail,
  type AdminContributionRow,
  type ContributionStatus,
} from "@rutas/contracts";
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { z } from "zod";

import { CurrentUser, type RequestUser } from "../auth/current-user.js";
import { idParam } from "../common/params.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { authorNameOf, contributionNotFound, placeNotFound } from "../contributions/contributions.service.js";
import { reviewPatch } from "../contributions/review.js";
import type { Database } from "../database/client.js";
import { DB } from "../database/database.module.js";
import { contributions, places, users } from "../database/schema/index.js";
import { transactionNow } from "../database/transaction.js";
import { AdminGuard } from "./admin.guard.js";

const author = alias(users, "author");
const reviewer = alias(users, "reviewer");

const rowColumns = {
  id: contributions.id,
  place_id: contributions.placeId,
  body: contributions.body,
  status: contributions.status,
  active: contributions.active,
  created_at: contributions.createdAt,
  place_name: places.name,
  author_full_name: author.fullName,
  author_email: author.email,
};

/** Fila con los left joins de lugar y autor. */
type RawRow = {
  id: number;
  place_id: string;
  body: string;
  status: ContributionStatus;
  active: boolean;
  created_at: Date;
  place_name: string | null;
  author_full_name: string | null;
  author_email: string | null;
};

function toRow(row: RawRow): AdminContributionRow {
  return {
    id: row.id,
    place_id: row.place_id,
    body: row.body,
    status: row.status,
    active: row.active,
    created_at: row.created_at.toISOString(),
    place: row.place_name === null ? null : { name: row.place_name },
    author: row.author_email === null ? null : { full_name: row.author_full_name, email: row.author_email },
  };
}

/** Información de los lugares desde el panel: revisar, escribir, ocultar y borrar. */
@Controller("admin/contributions")
@UseGuards(AdminGuard)
export class AdminContributionsController {
  constructor(@Inject(DB) private readonly db: Database) {}

  @Get()
  async list(): Promise<AdminContributionRow[]> {
    const rows = await this.db
      .select(rowColumns)
      .from(contributions)
      .leftJoin(places, eq(places.id, contributions.placeId))
      .leftJoin(author, eq(author.id, contributions.authorId))
      .orderBy(desc(contributions.createdAt));
    return rows.map(toRow);
  }

  @Get(":id")
  async detail(@Param("id", idParam) id: number): Promise<AdminContributionDetail> {
    const [row] = await this.db
      .select({
        ...rowColumns,
        review_note: contributions.reviewNote,
        reviewed_at: contributions.reviewedAt,
        reviewer_full_name: reviewer.fullName,
        reviewer_email: reviewer.email,
      })
      .from(contributions)
      .leftJoin(places, eq(places.id, contributions.placeId))
      .leftJoin(author, eq(author.id, contributions.authorId))
      .leftJoin(reviewer, eq(reviewer.id, contributions.reviewerId))
      .where(eq(contributions.id, id));
    if (!row) throw contributionNotFound();
    return {
      ...toRow(row),
      review_note: row.review_note,
      reviewed_at: row.reviewed_at?.toISOString() ?? null,
      reviewer: row.reviewer_email === null ? null : { full_name: row.reviewer_full_name, email: row.reviewer_email },
    };
  }

  /** Lo que escribe el admin nace publicado, con él como autor y revisor. */
  @Post()
  @HttpCode(201)
  async create(
    @CurrentUser() admin: RequestUser,
    @Body(new ZodValidationPipe(adminCreateContributionSchema)) body: z.output<typeof adminCreateContributionSchema>,
  ) {
    return this.db.transaction(async (tx) => {
      const now = await transactionNow(tx);
      const [place] = await tx.select({ id: places.id }).from(places).where(eq(places.id, body.place_id));
      if (!place) throw placeNotFound();
      const [created] = await tx
        .insert(contributions)
        .values({
          placeId: place.id,
          authorId: admin.id,
          authorName: await authorNameOf(tx, admin.id),
          body: body.body,
          status: "approved",
          reviewerId: admin.id,
          reviewedAt: now,
          createdAt: now,
          updatedAt: now,
        })
        .returning({ id: contributions.id });
      return { id: created!.id };
    });
  }

  /** Cambia solo el texto; autor y estado no se tocan. */
  @Patch(":id")
  async update(
    @Param("id", idParam) id: number,
    @Body(new ZodValidationPipe(adminUpdateContributionSchema)) body: z.output<typeof adminUpdateContributionSchema>,
  ) {
    return this.patch(id, { body: body.body });
  }

  /** Oculta o muestra el texto en la app sin cambiar su estado. */
  @Patch(":id/active")
  async setActive(
    @Param("id", idParam) id: number,
    @Body(new ZodValidationPipe(contributionActiveSchema)) body: z.output<typeof contributionActiveSchema>,
  ) {
    return this.patch(id, { active: body.active });
  }

  @Post(":id/review")
  async review(
    @CurrentUser() admin: RequestUser,
    @Param("id", idParam) id: number,
    @Body(new ZodValidationPipe(reviewContributionSchema)) body: z.output<typeof reviewContributionSchema>,
  ) {
    return this.db.transaction(async (tx) => {
      const now = await transactionNow(tx);
      const [current] = await tx
        .select({ status: contributions.status, reviewerId: contributions.reviewerId, reviewedAt: contributions.reviewedAt })
        .from(contributions)
        .where(eq(contributions.id, id))
        .for("update");
      if (!current) throw contributionNotFound();
      const [updated] = await tx
        .update(contributions)
        .set({ ...reviewPatch(current, body.status, body.review_note, admin.id, now), updatedAt: now })
        .where(eq(contributions.id, id))
        .returning({ place_id: contributions.placeId });
      return updated!;
    });
  }

  @Delete(":id")
  async remove(@Param("id", idParam) id: number) {
    const [deleted] = await this.db
      .delete(contributions)
      .where(eq(contributions.id, id))
      .returning({ place_id: contributions.placeId });
    if (!deleted) throw contributionNotFound();
    return deleted;
  }

  private async patch(id: number, values: { body?: string; active?: boolean }) {
    const [updated] = await this.db
      .update(contributions)
      .set(values)
      .where(eq(contributions.id, id))
      .returning({ place_id: contributions.placeId });
    if (!updated) throw contributionNotFound();
    return updated;
  }
}
