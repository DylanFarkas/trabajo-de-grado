import {
  CATEGORY_ID_PATTERN,
  createCategorySchema,
  moveCategorySchema,
  updateCategorySchema,
  type AdminCategoryDetail,
  type AdminCategoryRow,
} from "@rutas/contracts";
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Put, UseGuards } from "@nestjs/common";
import { asc, eq, max, sql } from "drizzle-orm";
import { z } from "zod";

import { ApiException } from "../common/api-exception.js";
import { pgErrorCode } from "../common/to-api-error.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import type { Database } from "../database/client.js";
import { DB } from "../database/database.module.js";
import { categories, placeCategories, places } from "../database/schema/index.js";
import { advisoryXactLock, transactionNow } from "../database/transaction.js";
import { AdminGuard } from "./admin.guard.js";

const categoryIdParam = new ZodValidationPipe(z.string().regex(CATEGORY_ID_PATTERN));
const categoryNotFound = () => new ApiException(404, "category_not_found", "Esa categoría ya no existe.");
/** Crear y mover categorías tocan el orden de todas: una operación a la vez. */
const ORDER_LOCK = "categories-order";

const columns = {
  id: categories.id,
  name: categories.name,
  tone: categories.tone,
  sort_order: categories.sortOrder,
  active: categories.active,
};

@Controller("admin/categories")
@UseGuards(AdminGuard)
export class AdminCategoriesController {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Todas, en el orden que ve la app. */
  @Get()
  list(): Promise<AdminCategoryRow[]> {
    return this.db.select(columns).from(categories).orderBy(asc(categories.sortOrder), asc(categories.name));
  }

  @Get(":id")
  async detail(@Param("id", categoryIdParam) id: string): Promise<AdminCategoryDetail> {
    const [[category], assigned] = await Promise.all([
      this.db.select({ ...columns, description: categories.description }).from(categories).where(eq(categories.id, id)),
      this.db
        .select({ id: places.id, name: places.name, kind: places.kind })
        .from(placeCategories)
        .innerJoin(places, eq(places.id, placeCategories.placeId))
        .where(eq(placeCategories.categoryId, id))
        .orderBy(asc(places.name)),
    ]);
    if (!category) throw categoryNotFound();
    return { category, places: assigned };
  }

  /** Una categoría nueva va al final del orden. */
  @Post()
  @HttpCode(201)
  async create(@Body(new ZodValidationPipe(createCategorySchema)) body: z.output<typeof createCategorySchema>) {
    try {
      await this.db.transaction(async (tx) => {
        await advisoryXactLock(tx, ORDER_LOCK);
        const now = await transactionNow(tx);
        const [last] = await tx.select({ value: max(categories.sortOrder) }).from(categories);
        await tx.insert(categories).values({
          id: body.id,
          name: body.name,
          description: body.description,
          tone: body.tone,
          active: body.active,
          sortOrder: (last?.value ?? -1) + 1,
          createdAt: now,
          updatedAt: now,
        });
      });
    } catch (error) {
      if (pgErrorCode(error) === "23505") {
        throw new ApiException(409, "category_exists", `Ya existe una categoría con el id ${body.id}.`);
      }
      throw error;
    }
    return { id: body.id };
  }

  @Put(":id")
  async update(
    @Param("id", categoryIdParam) id: string,
    @Body(new ZodValidationPipe(updateCategorySchema)) body: z.output<typeof updateCategorySchema>,
  ) {
    const [updated] = await this.db
      .update(categories)
      .set({ ...body, updatedAt: sql`now()` })
      .where(eq(categories.id, id))
      .returning({ id: categories.id });
    if (!updated) throw categoryNotFound();
    return updated;
  }

  /** Intercambia con la vecina y renumera 0..n solo las filas que cambiaron. */
  @Post(":id/move")
  async move(
    @Param("id", categoryIdParam) id: string,
    @Body(new ZodValidationPipe(moveCategorySchema)) body: z.output<typeof moveCategorySchema>,
  ) {
    await this.db.transaction(async (tx) => {
      await advisoryXactLock(tx, ORDER_LOCK);
      const list = await tx
        .select({ id: categories.id, sortOrder: categories.sortOrder })
        .from(categories)
        .orderBy(asc(categories.sortOrder), asc(categories.name));
      const index = list.findIndex((row) => row.id === id);
      if (index < 0) throw categoryNotFound();
      const target = body.direction === "up" ? index - 1 : index + 1;
      if (target < 0 || target >= list.length) return;

      [list[index], list[target]] = [list[target]!, list[index]!];
      for (const [position, row] of list.entries()) {
        if (row.sortOrder !== position) {
          await tx.update(categories).set({ sortOrder: position }).where(eq(categories.id, row.id));
        }
      }
    });
    return { id };
  }

  /** Borra la categoría y, en cascada, sus asignaciones. */
  @Delete(":id")
  async remove(@Param("id", categoryIdParam) id: string) {
    const [deleted] = await this.db.delete(categories).where(eq(categories.id, id)).returning({ id: categories.id });
    if (!deleted) throw categoryNotFound();
    return deleted;
  }
}
