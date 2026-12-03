import { readFile } from "node:fs/promises";
import path from "node:path";

import { createTestApp, resetDatabase, type TestApp } from "./app.js";

type Segments = { features: { properties: { key: string } }[] };
const keysOf = (body: Segments) => body.features.map((feature) => feature.properties.key).toSorted();

describe("GET /campus/segments", () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
    await resetDatabase(t.db);
  });

  afterAll(async () => {
    await t.close();
  });

  it("devuelve los 408 tramos con las propiedades que usa el mapa del panel", async () => {
    const response = await t.app.inject({ method: "GET", url: "/campus/segments" });
    expect(response.statusCode).toBe(200);
    const body = response.json<{ type: string; features: { properties: Record<string, unknown> }[] }>();
    expect(body.type).toBe("FeatureCollection");
    expect(body.features).toHaveLength(408);
    expect(body.features.filter((feature) => feature.properties.kind === "pasillo")).toHaveLength(13);
    expect(Object.keys(body.features[0]!.properties).toSorted()).toEqual(
      ["highway", "key", "kind", "lengthM", "name", "vehicle"],
    );
  });

  it("tiene los mismos tramos que el archivo sembrado", async () => {
    const seeded = JSON.parse(await readFile(path.resolve("seeds/segments.geojson"), "utf8")) as Segments;
    const response = await t.app.inject({ method: "GET", url: "/campus/segments" });
    expect(keysOf(response.json<Segments>())).toEqual(keysOf(seeded));
  });
});
