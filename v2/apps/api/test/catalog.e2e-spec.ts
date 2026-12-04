import type { CampusCatalogResponse } from "@rutas/contracts";
import { eq } from "drizzle-orm";

import { categories, routes, routeStops } from "../src/database/schema/index.js";
import { createTestApp, resetDatabase, type TestApp } from "./app.js";

describe("GET /catalog", () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase(t.db);
  });

  afterAll(async () => {
    await t.close();
  });

  const get = (headers: Record<string, string> = {}) => t.app.inject({ method: "GET", url: "/catalog", headers });

  it("devuelve el catálogo sembrado sin sesión", async () => {
    const response = await get();
    expect(response.statusCode).toBe(200);
    const body = response.json<CampusCatalogResponse>();
    expect(body.places).toHaveLength(98);
    expect(body.categories).toHaveLength(24);
    expect(body.assignments).toHaveLength(52);
    expect(body.places.find((place) => place.id === "B13")).toMatchObject({ official: true });
    expect(body.categories[0]).toEqual(expect.objectContaining({ id: expect.any(String), sort_order: expect.any(Number) }));
  });

  it("oculta categorías inactivas con sus asignaciones y recorridos sin publicar", async () => {
    const [assigned] = (await get()).json<CampusCatalogResponse>().assignments;
    await t.db.update(categories).set({ active: false }).where(eq(categories.id, assigned!.category_id));

    const [draft] = await t.db.insert(routes).values({ name: "Borrador" }).returning();
    const [live] = await t.db.insert(routes).values({ name: "Deportes", published: true }).returning();
    await t.db.insert(routeStops).values([
      { routeId: draft!.id, placeId: "B13", position: 0 },
      { routeId: live!.id, placeId: "E19", position: 1 },
      { routeId: live!.id, placeId: "B13", position: 0 },
    ]);

    const body = (await get()).json<CampusCatalogResponse>();
    expect(body.categories.some((category) => category.id === assigned!.category_id)).toBe(false);
    expect(body.assignments.some((row) => row.category_id === assigned!.category_id)).toBe(false);
    expect(body.routes).toEqual([{ id: live!.id, name: "Deportes", description: null, image_url: null }]);
    expect(body.stops).toEqual([
      { route_id: live!.id, place_id: "B13", position: 0 },
      { route_id: live!.id, place_id: "E19", position: 1 },
    ]);
  });

  it("responde 304 si la app ya tiene la misma versión", async () => {
    const first = await get();
    const etag = first.headers.etag as string;
    expect(etag).toBeTruthy();
    const second = await get({ "if-none-match": etag });
    expect(second.statusCode).toBe(304);
    expect(second.body).toBe("");
  });
});
