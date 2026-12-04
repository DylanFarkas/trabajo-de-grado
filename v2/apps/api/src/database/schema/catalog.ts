import type { PlaceKind, Tone } from "@rutas/contracts";
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  unique,
} from "drizzle-orm/pg-core";

import { timestamps } from "./columns.js";

/** Ficha editable de un edificio o espacio. La geometría vive en el GeoJSON de la app con el mismo id. */
export const places = pgTable(
  "places",
  {
    id: text().primaryKey(),
    name: text().notNull(),
    kind: text().$type<PlaceKind>().notNull(),
    description: text(),
    /** La universidad reconoce el lugar. */
    official: boolean().notNull().default(true),
    ...timestamps,
  },
  (t) => [
    check("places_id_check", sql`${t.id} ~ '^[A-Za-z0-9][A-Za-z0-9_-]*$'`),
    check("places_kind_check", sql`${t.kind} in ('building', 'space')`),
    check("places_name_check", sql`char_length(btrim(${t.name})) > 0`),
  ],
);

export const categories = pgTable(
  "categories",
  {
    id: text().primaryKey(),
    name: text().notNull(),
    description: text(),
    tone: text().$type<Tone>().notNull(),
    sortOrder: integer().notNull().default(0),
    active: boolean().notNull().default(true),
    ...timestamps,
  },
  (t) => [
    check("categories_id_check", sql`${t.id} ~ '^[a-z0-9_]+$'`),
    check("categories_tone_check", sql`${t.tone} in ('food', 'sport', 'library', 'culture', 'academic')`),
    check("categories_name_check", sql`char_length(btrim(${t.name})) > 0`),
  ],
);

/** N:N lugar–categoría. Asignar es insertar; quitar es borrar la fila. */
export const placeCategories = pgTable(
  "place_categories",
  {
    placeId: text()
      .notNull()
      .references(() => places.id, { onDelete: "cascade" }),
    categoryId: text()
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.placeId, t.categoryId] }),
    index("place_categories_category_id_idx").on(t.categoryId),
  ],
);

/** Recorrido armado por el admin. La app solo lee los publicados. */
export const routes = pgTable(
  "routes",
  {
    id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    name: text().notNull(),
    description: text(),
    published: boolean().notNull().default(false),
    /** Miniatura en Cloudinary. */
    imageUrl: text(),
    ...timestamps,
  },
  (t) => [
    check("routes_name_check", sql`char_length(btrim(${t.name})) > 0`),
    check("routes_image_url_check", sql`${t.imageUrl} is null or char_length(btrim(${t.imageUrl})) > 0`),
    index("routes_published_idx").on(t.id).where(sql`${t.published}`),
  ],
);

export const routeStops = pgTable(
  "route_stops",
  {
    routeId: bigint({ mode: "number" })
      .notNull()
      .references(() => routes.id, { onDelete: "cascade" }),
    placeId: text()
      .notNull()
      .references(() => places.id, { onDelete: "restrict" }),
    position: integer().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.routeId, t.position] }),
    unique("route_stops_place_unique").on(t.routeId, t.placeId),
    check("route_stops_position_check", sql`${t.position} >= 0`),
    index("route_stops_place_id_idx").on(t.placeId),
  ],
);
