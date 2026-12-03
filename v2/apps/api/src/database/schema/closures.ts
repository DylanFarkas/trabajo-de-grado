import type {
  ClosureCategory,
  ClosureSource,
  ClosureStatus,
  ClosureVote,
  PositionSource,
} from "@rutas/contracts";
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { timestamps } from "./columns.js";
import { users } from "./users.js";

/**
 * Cierre temporal de uno o más tramos del campus. Lo valida la comunidad (puntaje de votos) o lo crea
 * un admin, que nace confirmado. El estado, el puntaje y las fechas los decide el API.
 */
export const roadClosures = pgTable(
  "road_closures",
  {
    id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    reportedBy: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    source: text().$type<ClosureSource>().notNull().default("community"),
    category: text().$type<ClosureCategory>().notNull(),
    description: text().notNull(),
    status: text().$type<ClosureStatus>().notNull().default("candidate"),
    onSiteReport: boolean().notNull().default(false),
    positionSource: text().$type<PositionSource>().notNull().default("simulated"),
    estimatedHours: integer(),
    confirmScore: integer().notNull().default(0),
    denyScore: integer().notNull().default(0),
    reviewNote: text(),
    resolvedBy: uuid().references(() => users.id, { onDelete: "set null" }),
    resolvedAt: timestamp({ withTimezone: true }),
    confirmedAt: timestamp({ withTimezone: true }),
    lastConfirmedAt: timestamp({ withTimezone: true }),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    ...timestamps,
  },
  (t) => [
    check("road_closures_source_check", sql`${t.source} in ('community', 'admin')`),
    check(
      "road_closures_category_check",
      sql`${t.category} in ('obra', 'evento', 'inundacion', 'dano', 'otro')`,
    ),
    check(
      "road_closures_description_check",
      sql`char_length(btrim(${t.description})) between 10 and 500`,
    ),
    check(
      "road_closures_status_check",
      sql`${t.status} in ('candidate', 'provisional', 'confirmed', 'expired', 'reopened', 'rejected')`,
    ),
    check("road_closures_position_source_check", sql`${t.positionSource} in ('simulated', 'gps')`),
    check(
      "road_closures_estimated_hours_check",
      sql`${t.estimatedHours} is null or ${t.estimatedHours} between 1 and 720`,
    ),
    check("road_closures_scores_check", sql`${t.confirmScore} >= 0 and ${t.denyScore} >= 0`),
    check(
      "road_closures_review_note_check",
      sql`${t.reviewNote} is null or char_length(${t.reviewNote}) <= 500`,
    ),
    check("road_closures_expires_check", sql`${t.expiresAt} > ${t.createdAt}`),
    index("road_closures_reported_by_idx").on(t.reportedBy),
    index("road_closures_resolved_by_idx").on(t.resolvedBy),
    index("road_closures_open_idx")
      .on(t.expiresAt)
      .where(sql`${t.status} in ('candidate', 'provisional', 'confirmed')`),
  ],
);

/** Tramos de un cierre. La geometría vive en el GeoJSON; aquí solo la clave osm:<id> o pasillo:<id>. */
export const closureSegments = pgTable(
  "closure_segments",
  {
    closureId: bigint({ mode: "number" })
      .notNull()
      .references(() => roadClosures.id, { onDelete: "cascade" }),
    segmentKey: text().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.closureId, t.segmentKey] }),
    check("closure_segments_key_check", sql`${t.segmentKey} ~ '^(osm|pasillo):[0-9]+$'`),
    index("closure_segments_segment_key_idx").on(t.segmentKey),
  ],
);

/** Un voto por persona y cierre; se puede cambiar. */
export const closureVotes = pgTable(
  "closure_votes",
  {
    closureId: bigint({ mode: "number" })
      .notNull()
      .references(() => roadClosures.id, { onDelete: "cascade" }),
    voterId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    vote: text().$type<ClosureVote>().notNull(),
    onSite: boolean().notNull().default(false),
    positionSource: text().$type<PositionSource>().notNull().default("simulated"),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.closureId, t.voterId] }),
    check("closure_votes_vote_check", sql`${t.vote} in ('still_closed', 'now_open')`),
    check("closure_votes_position_source_check", sql`${t.positionSource} in ('simulated', 'gps')`),
    index("closure_votes_voter_id_idx").on(t.voterId),
  ],
);

export type LineStringGeometry = { type: "LineString"; coordinates: [number, number][] };

/**
 * Tramos reportables del campus, sembrados desde el GeoJSON de la app (aristas_red + pasillos).
 * Los usa el mapa del panel; los cierres siguen validando solo el formato de la clave, como en la v1.
 */
export const campusSegments = pgTable(
  "campus_segments",
  {
    key: text().primaryKey(),
    kind: text().$type<"osm" | "pasillo">().notNull(),
    name: text(),
    highway: text(),
    vehicle: boolean().notNull().default(false),
    lengthM: doublePrecision(),
    geometry: jsonb().$type<LineStringGeometry>().notNull(),
  },
  (t) => [
    check("campus_segments_key_check", sql`${t.key} ~ '^(osm|pasillo):[0-9]+$'`),
    check("campus_segments_kind_check", sql`${t.kind} in ('osm', 'pasillo')`),
  ],
);
