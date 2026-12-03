import { saveRouteSchema, type AdminRouteDetail, type AdminRouteRow } from "@rutas/contracts";
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Put, UseGuards } from "@nestjs/common";
import { asc, eq, inArray } from "drizzle-orm";
import type { z } from "zod";

import { ApiException } from "../common/api-exception.js";
import { idParam } from "../common/params.js";
import { pgErrorCode } from "../common/to-api-error.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import type { Database } from "../database/client.js";
import { DB } from "../database/database.module.js";
import { routes, routeStops } from "../database/schema/index.js";
import { transactionNow, type Transaction } from "../database/transaction.js";
import { deleteRouteImage } from "../routes/cloudinary.js";
import { routeNotFound } from "./admin-route-images.controller.js";
import { AdminGuard } from "./admin.guard.js";

type SaveRoute = z.output<typeof saveRouteSchema>;

/** Las paradas se reemplazan completas con posiciones 0..n, en la misma transacción que la ruta. */
async function replaceStops(tx: Transaction, routeId: number, placeIds: string[]) {
  await tx.delete(routeStops).where(eq(routeStops.routeId, routeId));
  if (placeIds.length === 0) return;
  await tx.insert(routeStops).values(placeIds.map((placeId, position) => ({ routeId, placeId, position })));
}

function unknownStop(error: unknown): never {
  if (pgErrorCode(error) === "23503") {
    throw new ApiException(404, "place_not_found", "Una de las paradas no está en el catálogo.");
  }
  throw error;
}

@Controller("admin/routes")
@UseGuards(AdminGuard)
export class AdminRoutesController {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Todas las rutas (publicadas y borradores), por nombre, con sus paradas. */
  @Get()
  async list(): Promise<AdminRouteRow[]> {
    const rows = await this.db
      .select({ id: routes.id, name: routes.name, image_url: routes.imageUrl, published: routes.published })
      .from(routes)
      .orderBy(asc(routes.name));
    const stops = rows.length
      ? await this.db
          .select({ routeId: routeStops.routeId, place_id: routeStops.placeId })
          .from(routeStops)
          .where(inArray(routeStops.routeId, rows.map((row) => row.id)))
          .orderBy(asc(routeStops.position))
      : [];
    return rows.map((row) => ({
      ...row,
      route_stops: stops.filter((stop) => stop.routeId === row.id).map(({ place_id }) => ({ place_id })),
    }));
  }

  @Get(":id")
  async detail(@Param("id", idParam) id: number): Promise<AdminRouteDetail> {
    const [[route], stops] = await Promise.all([
      this.db
        .select({
          id: routes.id,
          name: routes.name,
          description: routes.description,
          image_url: routes.imageUrl,
          published: routes.published,
        })
        .from(routes)
        .where(eq(routes.id, id)),
      this.db
        .select({ place_id: routeStops.placeId, position: routeStops.position })
        .from(routeStops)
        .where(eq(routeStops.routeId, id))
        .orderBy(asc(routeStops.position)),
    ]);
    if (!route) throw routeNotFound();
    return { ...route, route_stops: stops };
  }

  @Post()
  @HttpCode(201)
  async create(@Body(new ZodValidationPipe(saveRouteSchema)) body: SaveRoute) {
    return this.db
      .transaction(async (tx) => {
        const now = await transactionNow(tx);
        const [created] = await tx
          .insert(routes)
          .values({ name: body.name, description: body.description, published: body.published, createdAt: now, updatedAt: now })
          .returning({ id: routes.id });
        await replaceStops(tx, created!.id, body.place_ids);
        return { id: created!.id };
      })
      .catch(unknownStop);
  }

  @Put(":id")
  async update(@Param("id", idParam) id: number, @Body(new ZodValidationPipe(saveRouteSchema)) body: SaveRoute) {
    return this.db
      .transaction(async (tx) => {
        const now = await transactionNow(tx);
        const [updated] = await tx
          .update(routes)
          .set({ name: body.name, description: body.description, published: body.published, updatedAt: now })
          .where(eq(routes.id, id))
          .returning({ id: routes.id });
        if (!updated) throw routeNotFound();
        await replaceStops(tx, id, body.place_ids);
        return updated;
      })
      .catch(unknownStop);
  }

  /** Borra la fila (y en cascada sus paradas); después intenta borrar la miniatura. */
  @Delete(":id")
  async remove(@Param("id", idParam) id: number) {
    const [deleted] = await this.db.delete(routes).where(eq(routes.id, id)).returning({ id: routes.id, imageUrl: routes.imageUrl });
    if (!deleted) throw routeNotFound();
    if (deleted.imageUrl) await deleteRouteImage(id);
    return { id: deleted.id };
  }
}
