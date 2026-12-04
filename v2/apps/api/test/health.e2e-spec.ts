import { createTestApp, resetDatabase, type TestApp } from "./app.js";

describe("GET /health", () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
    await resetDatabase(t.db);
  });

  afterAll(async () => {
    await t.close();
  });

  it("responde ok con la base arriba", async () => {
    const response = await t.app.inject({ method: "GET", url: "/health" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: "ok", database: "ok" });
  });

  it("una ruta que no existe responde con el sobre de error", async () => {
    const response = await t.app.inject({ method: "GET", url: "/no-existe" });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ statusCode: 404, code: "not_found" });
  });

  it("la base de tests tiene el catálogo sembrado", async () => {
    const result = await t.db.query.places.findMany({ columns: { id: true } });
    expect(result).toHaveLength(98);
  });
});
