import type { MyContributionRow, PublishedContribution } from "@rutas/contracts";
import { Inject, Injectable } from "@nestjs/common";
import { and, desc, eq } from "drizzle-orm";

import { ApiException } from "../common/api-exception.js";
import type { Database } from "../database/client.js";
import { DB } from "../database/database.module.js";
import { contributions, places, users } from "../database/schema/index.js";

export const placeNotFound = () =>
  new ApiException(404, "place_not_found", "Este espacio todavía no está registrado en el catálogo.");
export const contributionNotFound = () =>
  new ApiException(404, "contribution_not_found", "Este aporte ya no existe.");

/** Nombre visible del autor, copiado al crear. Vacío cuenta como sin nombre. */
export async function authorNameOf(db: Pick<Database, "select">, userId: string): Promise<string | null> {
  const [author] = await db.select({ fullName: users.fullName }).from(users).where(eq(users.id, userId)).limit(1);
  return author?.fullName?.trim() || null;
}

/** Aportes desde la app. Las reglas son las del trigger guard_contribution de la v1. */
@Injectable()
export class ContributionsService {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Lo aprobado y activo de un lugar, lo más nuevo primero. Visible sin sesión. */
  async published(placeId: string): Promise<PublishedContribution[]> {
    const rows = await this.db
      .select({
        id: contributions.id,
        body: contributions.body,
        author_name: contributions.authorName,
        created_at: contributions.createdAt,
      })
      .from(contributions)
      .where(
        and(
          eq(contributions.placeId, placeId),
          eq(contributions.status, "approved"),
          eq(contributions.active, true),
        ),
      )
      .orderBy(desc(contributions.createdAt));
    return rows.map((row) => ({ ...row, created_at: row.created_at.toISOString() }));
  }

  /** Todos los aportes de la persona, en cualquier estado. */
  async mine(userId: string): Promise<MyContributionRow[]> {
    const rows = await this.db
      .select({
        id: contributions.id,
        place_id: contributions.placeId,
        body: contributions.body,
        status: contributions.status,
        active: contributions.active,
        review_note: contributions.reviewNote,
        created_at: contributions.createdAt,
        place_name: places.name,
      })
      .from(contributions)
      .leftJoin(places, eq(places.id, contributions.placeId))
      .where(eq(contributions.authorId, userId))
      .orderBy(desc(contributions.createdAt));
    return rows.map(({ place_name, created_at, ...row }) => ({
      ...row,
      created_at: created_at.toISOString(),
      place: place_name === null ? null : { name: place_name },
    }));
  }

  /** Una persona propone información: nace pendiente, sin revisor y activa. */
  async create(userId: string, input: { place_id: string; body: string }): Promise<{ id: number }> {
    const [place] = await this.db.select({ id: places.id }).from(places).where(eq(places.id, input.place_id)).limit(1);
    if (!place) throw placeNotFound();

    const [created] = await this.db
      .insert(contributions)
      .values({
        placeId: place.id,
        authorId: userId,
        authorName: await authorNameOf(this.db, userId),
        body: input.body,
        status: "pending",
        active: true,
      })
      .returning({ id: contributions.id });
    return created!;
  }

  /** El autor solo cambia el texto, y solo mientras está pendiente. */
  async updateOwn(userId: string, id: number, body: string): Promise<{ id: number }> {
    const [updated] = await this.db
      .update(contributions)
      .set({ body })
      .where(and(eq(contributions.id, id), eq(contributions.authorId, userId), eq(contributions.status, "pending")))
      .returning({ id: contributions.id });
    if (!updated) {
      throw new ApiException(409, "contribution_locked", "Este aporte ya fue revisado y no se puede editar.");
    }
    return updated;
  }

  /** El autor puede retirar sus aportes en cualquier estado. */
  async deleteOwn(userId: string, id: number): Promise<{ id: number }> {
    const [deleted] = await this.db
      .delete(contributions)
      .where(and(eq(contributions.id, id), eq(contributions.authorId, userId)))
      .returning({ id: contributions.id });
    if (!deleted) throw contributionNotFound();
    return deleted;
  }
}
