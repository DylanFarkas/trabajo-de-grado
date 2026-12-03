import { PLACE_KINDS, placeIdSchema, updatePlaceSchema, type AdminPlaceDetail, type AdminPlaceRow } from "@rutas/contracts";
import { Body, Controller, Get, Inject, Param, Put, Query, UseGuards } from "@nestjs/common";
import { and, asc, desc, eq, inArray, notInArray } from "drizzle-orm";
import { z } from "zod";

import { ApiException } from "../common/api-exception.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { placeNotFound } from "../contributions/contributions.service.js";
import type { Database } from "../database/client.js";
import { DB } from "../database/database.module.js";
import { categories, contributions, placeCategories, places } from "../database/schema/index.js";
import { transactionNow } from "../database/transaction.js";
import { AdminGuard } from "./admin.guard.js";

const listQuery = z.object({
  kind: z.enum(PLACE_KINDS).optional(),
  sort: z.enum(["id", "name"]).default("id"),
});

/** Fichas de edificios y espacios. No se crean ni se borran: nacen en el GeoJSON y las semillas. */
@Controller("admin/places")
@UseGuards(AdminGuard)
export class AdminPlacesController {
  constructor(@Inject(DB) private readonly db: Database) {}

  @Get()
  list(@Query(new ZodValidationPipe(listQuery)) query: z.output<typeof listQuery>): Promise<AdminPlaceRow[]> {
    return this.db
      .select({ id: places.id, name: places.name, kind: places.kind, official: places.official })
      .from(places)
      .where(query.kind ? eq(places.kind, query.kind) : undefined)
      .orderBy(query.sort === "name" ? asc(places.name) : asc(places.id));
  }

  @Get(":id")
  async detail(@Param("id", new ZodValidationPipe(placeIdSchema)) id: string): Promise<AdminPlaceDetail> {
    const [[place], activeCategories, assigned, info] = await Promise.all([
      this.db
        .select({
          id: places.id,
          name: places.name,
          kind: places.kind,
          description: places.description,
          official: places.official,
        })
        .from(places)
        .where(eq(places.id, id))
        .limit(1),
      this.db
        .select({ id: categories.id, name: categories.name, tone: categories.tone, active: categories.active })
        .from(categories)
        .where(eq(categories.active, true))
        .orderBy(asc(categories.sortOrder), asc(categories.name)),
      this.db
        .select({ category_id: placeCategories.categoryId })
        .from(placeCategories)
        .where(eq(placeCategories.placeId, id)),
      this.db
        .select({
          id: contributions.id,
          body: contributions.body,
          status: contributions.status,
          active: contributions.active,
          created_at: contributions.createdAt,
        })
        .from(contributions)
        .where(eq(contributions.placeId, id))
        .orderBy(desc(contributions.createdAt)),
    ]);
    if (!place) throw placeNotFound();
    return {
      place,
      categories: activeCategories,
      assigned,
      info: info.map((row) => ({ ...row, created_at: row.created_at.toISOString() })),
    };
  }

  /**
   * Ficha y categorías en una sola transacción. Un espacio no cambia de tipo: su punto vive en el
   * GeoJSON. El selector del panel solo muestra categorías activas, así que las asignaciones a
   * categorías inactivas se conservan.
   */
  @Put(":id")
  async update(
    @Param("id", new ZodValidationPipe(placeIdSchema)) id: string,
    @Body(new ZodValidationPipe(updatePlaceSchema)) body: z.output<typeof updatePlaceSchema>,
  ) {
    await this.db.transaction(async (tx) => {
      const now = await transactionNow(tx);
      const [current] = await tx.select({ kind: places.kind }).from(places).where(eq(places.id, id)).for("update");
      if (!current) throw placeNotFound();
      if (current.kind === "space" && body.kind !== "space") {
        throw new ApiException(409, "place_kind_locked", "Un espacio no puede cambiar de tipo: su punto vive en el mapa.");
      }

      await tx
        .update(places)
        .set({ name: body.name, kind: body.kind, description: body.description, official: body.official, updatedAt: now })
        .where(eq(places.id, id));

      const active = tx.select({ id: categories.id }).from(categories).where(eq(categories.active, true));
      await tx
        .delete(placeCategories)
        .where(
          and(
            eq(placeCategories.placeId, id),
            inArray(placeCategories.categoryId, active),
            body.category_ids.length > 0 ? notInArray(placeCategories.categoryId, body.category_ids) : undefined,
          ),
        );
      if (body.category_ids.length > 0) {
        await tx
          .insert(placeCategories)
          .values(body.category_ids.map((categoryId) => ({ placeId: id, categoryId })))
          .onConflictDoNothing();
      }
    });
    return { id };
  }
}
