import type { AdminCategoryRow, AdminClosureDetail, AdminRouteDetail, AuthTokens } from "@rutas/contracts";
import { and, eq } from "drizzle-orm";

import { categories, contributions, placeCategories, roadClosures, users } from "../src/database/schema/index.js";
import { createTestApp, resetDatabase, type TestApp } from "./app.js";
import { bearer, signUp } from "./helpers.js";

describe("rutas /admin", () => {
  let t: TestApp;
  let admin: AuthTokens;

  beforeAll(async () => {
    t = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase(t.db);
    admin = await signUp(t, { role: "admin", fullName: "Admin" });
  });

  afterAll(async () => {
    await t.close();
  });

  const call = (method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", url: string, payload?: object, tokens = admin) =>
    t.app.inject({ method, url, headers: bearer(tokens), ...(payload ? { payload } : {}) });

  describe("autorización", () => {
    const routes = ["/admin/stats", "/admin/places", "/admin/categories", "/admin/routes", "/admin/contributions", "/admin/closures"];

    it("sin token responde 401 y con una cuenta normal 403", async () => {
      const user = await signUp(t);
      for (const url of routes) {
        expect((await t.app.inject({ method: "GET", url })).statusCode, url).toBe(401);
        const forbidden = await call("GET", url, undefined, user);
        expect(forbidden.statusCode, url).toBe(403);
        expect(forbidden.json()).toMatchObject({ code: "forbidden" });
        expect((await call("GET", url)).statusCode, url).toBe(200);
      }
    });

    it("quitar el rol surte efecto de inmediato, aunque el token diga admin", async () => {
      await t.db.update(users).set({ role: "user" }).where(eq(users.id, admin.user.id));
      expect((await call("GET", "/admin/stats")).statusCode).toBe(403);
    });
  });

  describe("lugares", () => {
    it("guarda ficha y categorías sin tocar las asignaciones a categorías inactivas", async () => {
      await t.db.update(categories).set({ active: false }).where(eq(categories.id, "musica"));
      await t.db.insert(placeCategories).values({ placeId: "B13", categoryId: "musica" }).onConflictDoNothing();

      const saved = await call("PUT", "/admin/places/B13", {
        name: "EISC",
        kind: "building",
        description: "Ingeniería de sistemas",
        official: false,
        category_ids: ["biblioteca", "comida"],
      });
      expect(saved.json()).toEqual({ id: "B13" });

      const assigned = await t.db.select().from(placeCategories).where(eq(placeCategories.placeId, "B13"));
      expect(assigned.map((row) => row.categoryId).toSorted()).toEqual(["biblioteca", "comida", "musica"]);

      const detail = (await call("GET", "/admin/places/B13")).json();
      expect(detail.place).toMatchObject({ name: "EISC", official: false, description: "Ingeniería de sistemas" });
    });

    it("un espacio no cambia de tipo", async () => {
      const response = await call("PUT", "/admin/places/p9", {
        name: "Parqueadero 9",
        kind: "building",
        official: true,
        category_ids: [],
      });
      expect(response.statusCode).toBe(409);
      expect(response.json()).toMatchObject({ code: "place_kind_locked" });
    });
  });

  describe("categorías", () => {
    it("crea al final, mueve y borra con sus asignaciones", async () => {
      const created = await call("POST", "/admin/categories", { id: "nueva", name: "Nueva", tone: "food", active: true });
      expect(created.statusCode).toBe(201);
      expect((await call("POST", "/admin/categories", { id: "nueva", name: "Otra", tone: "food", active: true })).json()).toMatchObject({
        code: "category_exists",
      });

      let list = (await call("GET", "/admin/categories")).json<AdminCategoryRow[]>();
      expect(list.at(-1)?.id).toBe("nueva");

      await call("POST", "/admin/categories/nueva/move", { direction: "up" });
      list = (await call("GET", "/admin/categories")).json<AdminCategoryRow[]>();
      expect(list.at(-2)?.id).toBe("nueva");
      expect(list.map((row) => row.sort_order)).toEqual(list.map((_, index) => index));

      await t.db.insert(placeCategories).values({ placeId: "B13", categoryId: "nueva" });
      expect((await call("DELETE", "/admin/categories/nueva")).statusCode).toBe(200);
      expect(await t.db.select().from(placeCategories).where(eq(placeCategories.categoryId, "nueva"))).toEqual([]);
    });
  });

  describe("recorridos", () => {
    it("guarda paradas en orden, sin repetidas, y exige dos lugares para publicar", async () => {
      expect((await call("POST", "/admin/routes", { name: "Uno", published: true, place_ids: ["B13"] })).statusCode).toBe(400);
      expect((await call("POST", "/admin/routes", { name: "Mala", published: false, place_ids: ["NO-EXISTE"] })).json()).toMatchObject({
        code: "place_not_found",
      });

      const { id } = (await call("POST", "/admin/routes", { name: "Deportes", published: true, place_ids: ["c10", "B13", "c10"] })).json();
      await call("PUT", `/admin/routes/${id}`, { name: "Deportes", published: true, place_ids: ["E19", "c10", "B13"] });
      const detail = (await call("GET", `/admin/routes/${id}`)).json<AdminRouteDetail>();
      expect(detail.route_stops).toEqual([
        { place_id: "E19", position: 0 },
        { place_id: "c10", position: 1 },
        { place_id: "B13", position: 2 },
      ]);
      expect((await call("DELETE", `/admin/routes/${id}`)).statusCode).toBe(200);
      expect((await call("GET", `/admin/routes/${id}`)).statusCode).toBe(404);
    });
  });

  describe("información", () => {
    it("lo del admin nace publicado; revisar fija o limpia revisor", async () => {
      const { id } = (await call("POST", "/admin/contributions", { place_id: "E19", body: "Abre 24 h" })).json();
      const [row] = await t.db.select().from(contributions).where(eq(contributions.id, id));
      expect(row).toMatchObject({ status: "approved", authorId: admin.user.id, reviewerId: admin.user.id, authorName: "Admin" });

      const author = await signUp(t);
      const proposal = (
        await t.app.inject({
          method: "POST",
          url: "/contributions",
          headers: bearer(author),
          payload: { place_id: "B13", body: "Horario de lunes a viernes." },
        })
      ).json<{ id: number }>();

      await call("POST", `/admin/contributions/${proposal.id}/review`, { status: "rejected", review_note: "Repetido" });
      let detail = (await call("GET", `/admin/contributions/${proposal.id}`)).json();
      expect(detail).toMatchObject({ status: "rejected", review_note: "Repetido", reviewer: { email: admin.user.email } });

      await call("POST", `/admin/contributions/${proposal.id}/review`, { status: "pending" });
      detail = (await call("GET", `/admin/contributions/${proposal.id}`)).json();
      expect(detail).toMatchObject({ status: "pending", reviewer: null, reviewed_at: null, review_note: null });

      await call("PATCH", `/admin/contributions/${proposal.id}/active`, { active: false });
      const [hidden] = await t.db.select().from(contributions).where(eq(contributions.id, proposal.id));
      expect(hidden!.active).toBe(false);
    });
  });

  describe("vías cerradas", () => {
    it("un cierre del admin nace confirmado; choca con otro abierto y se extiende o termina", async () => {
      const created = await call("POST", "/admin/closures", {
        segment_keys: ["osm:115", "osm:116"],
        category: "obra",
        description: "Obra de la universidad en P9",
        duration_hours: 24,
      });
      expect(created.statusCode).toBe(201);
      const { id } = created.json<{ id: number }>();

      const overlap = await call("POST", "/admin/closures", {
        segment_keys: ["osm:116"],
        category: "evento",
        description: "Evento en el mismo tramo",
        duration_hours: 2,
      });
      expect(overlap.json()).toMatchObject({ code: "closure_overlap", details: { closure_id: id } });

      expect((await call("POST", `/admin/closures/${id}/extend`, { duration_hours: 90 * 24 + 1 })).statusCode).toBe(400);
      await call("POST", `/admin/closures/${id}/extend`, { duration_hours: 48 });
      let detail = (await call("GET", `/admin/closures/${id}`)).json<AdminClosureDetail>();
      expect(detail.closure).toMatchObject({ source: "admin", status: "confirmed", estimated_hours: 24 });

      await call("POST", `/admin/closures/${id}/resolve`, { decision: "reopened", review_note: "Terminó" });
      detail = (await call("GET", `/admin/closures/${id}`)).json<AdminClosureDetail>();
      expect(detail.closure).toMatchObject({ status: "reopened", review_note: "Terminó", resolver: { email: admin.user.email } });
      expect((await call("POST", `/admin/closures/${id}/extend`, { duration_hours: 2 })).json()).toMatchObject({
        code: "closure_resolved",
      });
    });

    it("rechazar un reporte falso resta 5 de reputación al autor", async () => {
      const author = await signUp(t);
      const { id } = (
        await t.app.inject({
          method: "POST",
          url: "/closures",
          headers: bearer(author),
          payload: { segment_keys: ["osm:30"], category: "otro", description: "Dicen que está cerrado." },
        })
      ).json<{ id: number }>();

      await call("POST", `/admin/closures/${id}/resolve`, { decision: "rejected", review_note: "Falso" });
      const [closure] = await t.db.select().from(roadClosures).where(eq(roadClosures.id, id));
      expect(closure).toMatchObject({ status: "rejected", resolvedBy: admin.user.id, reviewNote: "Falso" });
      const [row] = await t.db.select({ reputation: users.reputation }).from(users).where(and(eq(users.id, author.user.id)));
      expect(row!.reputation).toBe(-5);

      const stats = (await call("GET", "/admin/stats")).json();
      expect(stats).toEqual({ pending_contributions: 0, disputed_closures: 0 });
    });
  });
});
