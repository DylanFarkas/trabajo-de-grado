import type { MyContributionRow, PublishedContribution } from "@rutas/contracts";
import { eq } from "drizzle-orm";

import { contributions, users } from "../src/database/schema/index.js";
import { createTestApp, resetDatabase, type TestApp } from "./app.js";
import { bearer, signUp } from "./helpers.js";

describe("aportes desde la app", () => {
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

  const BODY = "Horarios: abre de lunes a viernes de 7 a 7.";

  async function submit(tokens: { access_token: string }, payload: object = { place_id: "B13", body: BODY }) {
    return t.app.inject({ method: "POST", url: "/contributions", headers: bearer(tokens), payload });
  }

  async function approve(id: number, reviewerId: string, active = true) {
    await t.db
      .update(contributions)
      .set({ status: "approved", reviewerId, reviewedAt: new Date(), active, reviewNote: "nota interna" })
      .where(eq(contributions.id, id));
  }

  it("un aporte nace pendiente, con el nombre del autor, y no es público", async () => {
    const ana = await signUp(t, { fullName: "  Ana  " });
    const response = await submit(ana);
    expect(response.statusCode).toBe(201);
    const { id } = response.json<{ id: number }>();

    const [row] = await t.db.select().from(contributions).where(eq(contributions.id, id));
    expect(row).toMatchObject({ status: "pending", authorName: "Ana", reviewerId: null, active: true });

    const published = await t.app.inject({ method: "GET", url: "/places/B13/contributions" });
    expect(published.json()).toEqual([]);

    const mine = await t.app.inject({ method: "GET", url: "/me/contributions", headers: bearer(ana) });
    expect(mine.json<MyContributionRow[]>()).toEqual([
      expect.objectContaining({ id, place_id: "B13", status: "pending", review_note: null, place: { name: expect.any(String) } }),
    ]);
  });

  it("valida el lugar, el largo del texto y la sesión", async () => {
    const ana = await signUp(t);
    const unknownPlace = await submit(ana, { place_id: "NO-EXISTE", body: BODY });
    expect(unknownPlace.statusCode).toBe(404);
    expect(unknownPlace.json()).toMatchObject({
      code: "place_not_found",
      message: "Este espacio todavía no está registrado en el catálogo.",
    });

    const short = await submit(ana, { place_id: "B13", body: "   corto   " });
    expect(short.json()).toMatchObject({ code: "validation", message: "Escribe al menos 10 caracteres." });

    const anonymous = await t.app.inject({ method: "POST", url: "/contributions", payload: { place_id: "B13", body: BODY } });
    expect(anonymous.statusCode).toBe(401);
  });

  it("lo público solo trae aprobado y activo, sin datos internos", async () => {
    const ana = await signUp(t, { fullName: "Ana" });
    const admin = await signUp(t, { role: "admin" });
    const visible = (await submit(ana)).json<{ id: number }>().id;
    const hidden = (await submit(ana, { place_id: "B13", body: "Otro texto que el admin ocultó." })).json<{ id: number }>().id;
    await approve(visible, admin.user.id);
    await approve(hidden, admin.user.id, false);

    const response = await t.app.inject({ method: "GET", url: "/places/B13/contributions" });
    const rows = response.json<PublishedContribution[]>();
    expect(rows).toHaveLength(1);
    expect(Object.keys(rows[0]!).toSorted()).toEqual(["author_name", "body", "created_at", "id"]);
    expect(rows[0]).toMatchObject({ id: visible, author_name: "Ana" });
  });

  it("el autor edita solo mientras está pendiente; otros no pueden tocarlo", async () => {
    const ana = await signUp(t);
    const beto = await signUp(t);
    const admin = await signUp(t, { role: "admin" });
    const { id } = (await submit(ana)).json<{ id: number }>();
    const edit = (tokens: { access_token: string }) =>
      t.app.inject({ method: "PATCH", url: `/me/contributions/${id}`, headers: bearer(tokens), payload: { body: "Texto corregido por su autora." } });

    expect((await edit(beto)).json()).toMatchObject({ code: "contribution_locked" });
    expect((await edit(ana)).statusCode).toBe(200);

    await approve(id, admin.user.id);
    const locked = await edit(ana);
    expect(locked.statusCode).toBe(409);
    expect(locked.json()).toMatchObject({ message: "Este aporte ya fue revisado y no se puede editar." });
  });

  it("el autor borra lo suyo en cualquier estado; otro recibe 404", async () => {
    const ana = await signUp(t);
    const beto = await signUp(t);
    const admin = await signUp(t, { role: "admin" });
    const { id } = (await submit(ana)).json<{ id: number }>();
    await approve(id, admin.user.id);

    const remove = (tokens: { access_token: string }) =>
      t.app.inject({ method: "DELETE", url: `/me/contributions/${id}`, headers: bearer(tokens) });
    expect((await remove(beto)).json()).toMatchObject({ code: "contribution_not_found" });
    expect((await remove(ana)).json()).toEqual({ id });
    expect((await remove(ana)).statusCode).toBe(404);
  });

  it("el nombre del autor se congela al crear el aporte", async () => {
    const ana = await signUp(t, { fullName: "Ana" });
    const { id } = (await submit(ana)).json<{ id: number }>();
    await t.db.update(users).set({ fullName: "Ana María" }).where(eq(users.id, ana.user.id));
    const [row] = await t.db.select().from(contributions).where(eq(contributions.id, id));
    expect(row!.authorName).toBe("Ana");
  });
});
