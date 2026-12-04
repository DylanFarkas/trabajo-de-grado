import type { CampusCatalogResponse } from "@rutas/contracts";
import { Inject, Injectable } from "@nestjs/common";
import { asc, eq, inArray } from "drizzle-orm";

import type { Database } from "../database/client.js";
import { DB } from "../database/database.module.js";
import { categories, placeCategories, places, routes, routeStops } from "../database/schema/index.js";

@Injectable()
export class CatalogService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async publicCatalog(): Promise<CampusCatalogResponse> {
    const published = this.db.select({ id: routes.id }).from(routes).where(eq(routes.published, true));
    const active = this.db.select({ id: categories.id }).from(categories).where(eq(categories.active, true));

    const [placeRows, categoryRows, assignmentRows, routeRows, stopRows] = await Promise.all([
      this.db
        .select({ id: places.id, name: places.name, description: places.description, official: places.official })
        .from(places)
        .orderBy(asc(places.id)),
      this.db
        .select({ id: categories.id, name: categories.name, tone: categories.tone, sort_order: categories.sortOrder })
        .from(categories)
        .where(eq(categories.active, true))
        .orderBy(asc(categories.sortOrder), asc(categories.name)),
      this.db
        .select({ place_id: placeCategories.placeId, category_id: placeCategories.categoryId })
        .from(placeCategories)
        .where(inArray(placeCategories.categoryId, active))
        .orderBy(asc(placeCategories.placeId), asc(placeCategories.categoryId)),
      this.db
        .select({ id: routes.id, name: routes.name, description: routes.description, image_url: routes.imageUrl })
        .from(routes)
        .where(eq(routes.published, true))
        .orderBy(asc(routes.name)),
      this.db
        .select({ route_id: routeStops.routeId, place_id: routeStops.placeId, position: routeStops.position })
        .from(routeStops)
        .where(inArray(routeStops.routeId, published))
        .orderBy(asc(routeStops.routeId), asc(routeStops.position)),
    ]);

    return {
      places: placeRows,
      categories: categoryRows,
      assignments: assignmentRows,
      routes: routeRows,
      stops: stopRows,
    };
  }
}
