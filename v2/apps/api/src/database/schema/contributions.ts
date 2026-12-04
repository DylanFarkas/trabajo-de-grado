import type { ContributionStatus } from "@rutas/contracts";
import { sql } from "drizzle-orm";
import { bigint, boolean, check, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { places } from "./catalog.js";
import { timestamps } from "./columns.js";
import { users } from "./users.js";

/**
 * Información contextual de un lugar. Un usuario propone (nace `pending`) y un admin revisa;
 * lo que escribe un admin nace `approved`. La app solo muestra lo aprobado y activo.
 */
export const contributions = pgTable(
  "contributions",
  {
    id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    placeId: text()
      .notNull()
      .references(() => places.id, { onDelete: "restrict" }),
    authorId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Nombre visible del autor, copiado al crear. No se publica el correo. */
    authorName: text(),
    /** Opcional; por ahora ningún cliente lo usa. */
    title: text(),
    body: text().notNull(),
    status: text().$type<ContributionStatus>().notNull().default("pending"),
    /** Oculta el texto sin cambiar su estado. Solo el admin lo cambia. */
    active: boolean().notNull().default(true),
    reviewerId: uuid().references(() => users.id, { onDelete: "restrict" }),
    reviewedAt: timestamp({ withTimezone: true }),
    reviewNote: text(),
    ...timestamps,
  },
  (t) => [
    check("contributions_title_check", sql`${t.title} is null or char_length(btrim(${t.title})) > 0`),
    check("contributions_title_length_check", sql`char_length(${t.title}) <= 120`),
    check("contributions_body_check", sql`char_length(btrim(${t.body})) > 0`),
    check("contributions_body_length_check", sql`char_length(${t.body}) <= 2000`),
    check("contributions_status_check", sql`${t.status} in ('pending', 'approved', 'rejected')`),
    check(
      "contributions_review_note_length_check",
      sql`${t.reviewNote} is null or char_length(${t.reviewNote}) <= 500`,
    ),
    check(
      "contributions_review_check",
      sql`(${t.status} = 'pending' and ${t.reviewerId} is null) or (${t.status} <> 'pending' and ${t.reviewerId} is not null)`,
    ),
    index("contributions_place_id_idx").on(t.placeId),
    index("contributions_author_id_idx").on(t.authorId),
    index("contributions_reviewer_id_idx").on(t.reviewerId),
    index("contributions_pending_idx").on(t.createdAt).where(sql`${t.status} = 'pending'`),
    index("contributions_place_approved_idx")
      .on(t.placeId, t.createdAt.desc())
      .where(sql`${t.status} = 'approved' and ${t.active}`),
  ],
);
