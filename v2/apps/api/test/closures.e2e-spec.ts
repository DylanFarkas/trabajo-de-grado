import type { ActiveClosureRow, AuthTokens, MyClosureRow } from "@rutas/contracts";
import { eq, sql } from "drizzle-orm";

import { ClosureExpiryService } from "../src/closures/closure-expiry.service.js";
import { roadClosures, users } from "../src/database/schema/index.js";
import { ClosuresGateway } from "../src/realtime/closures.gateway.js";
import { createTestApp, resetDatabase, type TestApp } from "./app.js";
import { bearer, signUp } from "./helpers.js";

describe("vías cerradas", () => {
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

  const report = (tokens: AuthTokens, payload: Record<string, unknown> = {}) =>
    t.app.inject({
      method: "POST",
      url: "/closures",
      headers: bearer(tokens),
      payload: { segment_keys: ["osm:253"], category: "obra", description: "Obra en la vía, no se puede pasar.", ...payload },
    });

  const vote = (tokens: AuthTokens, id: number, choice: "still_closed" | "now_open", onSite = true) =>
    t.app.inject({ method: "PUT", url: `/closures/${id}/vote`, headers: bearer(tokens), payload: { vote: choice, on_site: onSite } });

  const active = (tokens?: AuthTokens) =>
    t.app.inject({ method: "GET", url: "/closures/active", headers: tokens ? bearer(tokens) : {} });

  const reputation = async (tokens: AuthTokens) =>
    (await t.db.select({ value: users.reputation }).from(users).where(eq(users.id, tokens.user.id)))[0]!.value;

  it("un reporte a distancia es candidato: solo lo ven quienes tienen sesión", async () => {
    const ana = await signUp(t);
    const beto = await signUp(t);
    const created = await report(ana, { segment_keys: ["osm:253", "osm:253", "pasillo:3"] });
    expect(created.statusCode).toBe(201);
    const { id } = created.json<{ id: number }>();

    expect((await active()).json()).toEqual([]);

    const forAna = (await active(ana)).json<ActiveClosureRow[]>();
    expect(forAna).toEqual([
      expect.objectContaining({
        id,
        status: "candidate",
        confirm_score: 1,
        mine: true,
        closure_segments: [{ segment_key: "osm:253" }, { segment_key: "pasillo:3" }],
      }),
    ]);
    expect(forAna[0]).not.toHaveProperty("reported_by");
    expect((await active(beto)).json<ActiveClosureRow[]>()[0]!.mine).toBe(false);
  });

  it("un reporte en el sitio es provisional y lo ve todo el mundo", async () => {
    const ana = await signUp(t);
    await report(ana, { on_site: true });
    expect((await active()).json<ActiveClosureRow[]>()).toEqual([
      expect.objectContaining({ status: "provisional", confirm_score: 2, mine: false }),
    ]);
  });

  it("dos reportes simultáneos sobre el mismo tramo: uno entra y el otro recibe el id del primero", async () => {
    const [ana, beto] = await Promise.all([signUp(t), signUp(t)]);
    const responses = await Promise.all([report(ana), report(beto, { segment_keys: ["osm:253", "osm:254"] })]);
    const codes = responses.map((response) => response.statusCode).toSorted();
    expect(codes).toEqual([201, 409]);

    const winner = responses.find((response) => response.statusCode === 201)!.json<{ id: number }>();
    const loser = responses.find((response) => response.statusCode === 409)!.json();
    expect(loser).toMatchObject({ code: "closure_overlap", details: { closure_id: winner.id } });
    expect(await t.db.select().from(roadClosures)).toHaveLength(1);
  });

  it("limita 3 reportes abiertos y 5 por día por persona", async () => {
    const ana = await signUp(t);
    for (const key of ["osm:1", "osm:2", "osm:3"]) expect((await report(ana, { segment_keys: [key] })).statusCode).toBe(201);
    const fourth = await report(ana, { segment_keys: ["osm:4"] });
    expect(fourth.statusCode).toBe(429);
    expect(fourth.json()).toMatchObject({ code: "closure_limit", message: "Tienes 3 reportes activos. Espera a que se resuelvan." });

    await t.db.update(roadClosures).set({ status: "rejected" });
    await report(ana, { segment_keys: ["osm:5"] });
    await report(ana, { segment_keys: ["osm:6"] });
    await t.db.update(roadClosures).set({ status: "rejected" });
    expect((await report(ana, { segment_keys: ["osm:7"] })).json()).toMatchObject({
      message: "Llegaste al límite de 5 reportes por día.",
    });

    const admin = await signUp(t, { role: "admin" });
    for (const key of ["osm:8", "osm:9", "osm:10", "osm:11"]) expect((await report(admin, { segment_keys: [key] })).statusCode).toBe(201);
  });

  it("valida tramos y descripción", async () => {
    const ana = await signUp(t);
    expect((await report(ana, { segment_keys: [] })).json()).toMatchObject({ message: "Elige al menos un tramo." });
    expect((await report(ana, { segment_keys: ["calle:1"] })).json()).toMatchObject({ code: "validation" });
    const many = Array.from({ length: 41 }, (_, i) => `osm:${i + 1}`);
    expect((await report(ana, { segment_keys: many })).json()).toMatchObject({ message: "Un cierre admite hasta 40 tramos." });
    expect((await report(ana, { description: "corta" })).json()).toMatchObject({
      message: "Revisa la descripción: entre 10 y 500 caracteres.",
    });
  });

  it("votos en el sitio: 2 → 4 → 6 confirmado, reputación y reapertura", async () => {
    const [autor, b, c] = await Promise.all([signUp(t), signUp(t), signUp(t)]);
    const { id } = (await report(autor, { on_site: true })).json<{ id: number }>();

    expect((await vote(autor, id, "still_closed")).json()).toMatchObject({ code: "closure_own_vote" });
    expect((await vote(b, id, "still_closed")).json()).toEqual({ status: "provisional", confirm_score: 4, deny_score: 0 });
    expect((await vote(c, id, "still_closed")).json()).toEqual({ status: "confirmed", confirm_score: 6, deny_score: 0 });
    expect([await reputation(autor), await reputation(b), await reputation(c)]).toEqual([2, 1, 1]);

    const votes = await t.app.inject({ method: "GET", url: "/me/closure-votes", headers: bearer(b) });
    expect(votes.json()).toEqual([{ closure_id: id, vote: "still_closed" }]);

    await vote(b, id, "now_open");
    expect((await vote(c, id, "now_open")).json()).toEqual({ status: "reopened", confirm_score: 2, deny_score: 4 });
    expect((await vote(b, id, "still_closed")).json()).toMatchObject({ code: "closure_resolved" });
    expect(await reputation(autor)).toBe(2);
  });

  it("mis reportes trae los comunitarios en cualquier estado, con sus tramos", async () => {
    const ana = await signUp(t);
    const { id } = (await report(ana, { segment_keys: ["osm:9", "osm:8"] })).json<{ id: number }>();
    await t.db.update(roadClosures).set({ status: "rejected", reviewNote: "No era cierto" }).where(eq(roadClosures.id, id));
    const mine = await t.app.inject({ method: "GET", url: "/me/closures", headers: bearer(ana) });
    expect(mine.json<MyClosureRow[]>()).toEqual([
      expect.objectContaining({
        id,
        status: "rejected",
        review_note: "No era cierto",
        on_site_report: false,
        closure_segments: [{ segment_key: "osm:8" }, { segment_key: "osm:9" }],
      }),
    ]);
  });

  it("el job de vencimiento cierra lo vencido, castiga reportes sin evidencia y avisa", async () => {
    const [remoto, enSitio] = await Promise.all([signUp(t), signUp(t)]);
    await report(remoto, { segment_keys: ["osm:20"] });
    await report(enSitio, { segment_keys: ["osm:21"], on_site: true });
    await t.db.update(roadClosures).set({
      createdAt: sql`now() - interval '5 hours'`,
      expiresAt: sql`now() - interval '1 minute'`,
    });

    const gateway = t.app.get(ClosuresGateway);
    const broadcast = vi.spyOn(gateway, "broadcast");
    const expired = await t.app.get(ClosureExpiryService).expireDue();
    expect(expired).toBe(2);
    expect((await t.db.select({ status: roadClosures.status }).from(roadClosures)).map((row) => row.status)).toEqual([
      "expired",
      "expired",
    ]);
    expect(await reputation(remoto)).toBe(-2);
    expect(await reputation(enSitio)).toBe(0);

    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(broadcast).toHaveBeenCalledTimes(1);
    expect(broadcast.mock.calls[0]![0]).toMatchObject({ event: "closures_changed" });
    expect(await t.app.get(ClosureExpiryService).expireDue()).toBe(0);
  });

  it("un token vencido en /closures/active responde 401 para que la app lo renueve", async () => {
    const response = await t.app.inject({ method: "GET", url: "/closures/active", headers: { authorization: "Bearer vencido" } });
    expect(response.statusCode).toBe(401);
  });
});
