import type { StreetRouteResponse } from "@rutas/contracts";

import { createTestApp, type TestApp } from "./app.js";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const ROUTE = {
  origin: { latitude: 3.37, longitude: -76.535 },
  destination: { latitude: 3.376, longitude: -76.533 },
  profile: "cycling-regular",
};

const CATALOG = [
  { id: "E19", code: "E19", title: "Biblioteca Central", kind: "building", spaceKind: null },
  { id: "bano-e26", code: null, title: "Baños", kind: "space", spaceKind: "bano" },
];

describe("servicios externos detrás del API", () => {
  let t: TestApp;
  const saved = { ors: process.env.ORS_API_KEY, deepseek: process.env.DEEPSEEK_API_KEY };

  beforeAll(async () => {
    process.env.ORS_API_KEY = "ors-test-key";
    process.env.DEEPSEEK_API_KEY = "deepseek-test-key";
    t = await createTestApp();
  });

  afterAll(async () => {
    process.env.ORS_API_KEY = saved.ors;
    process.env.DEEPSEEK_API_KEY = saved.deepseek;
    await t.close();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("POST /directions/street", () => {
    it("usa ORS (nueva URL de HeiGIT) con la clave del servidor y el perfil de ORS", async () => {
      const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        json({
          features: [
            {
              properties: { summary: { distance: 1249, duration: 300 } },
              geometry: { coordinates: [[-76.535, 3.37, 0], [-76.533, 3.376, 0]] },
            },
          ],
        }),
      );
      const response = await t.app.inject({ method: "POST", url: "/directions/street", payload: ROUTE });
      expect(response.statusCode).toBe(200);
      expect(response.json<StreetRouteResponse>()).toEqual({
        coordinates: [[-76.535, 3.37], [-76.533, 3.376]],
        distanceM: 1249,
        durationS: 300,
        origin: ROUTE.origin,
        destination: ROUTE.destination,
        source: "openrouteservice",
      });
      const [url, init = {}] = fetchMock.mock.calls[0]!;
      expect(String(url)).toBe("https://api.heigit.org/openrouteservice/v2/directions/cycling-regular/geojson");
      expect((init.headers as Record<string, string>).Authorization).toBe("ors-test-key");
    });

    it("si ORS falla, cae a OSRM", async () => {
      const fetchMock = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(json({ error: { message: "quota" } }, 429))
        .mockResolvedValueOnce(
          json({ code: "Ok", routes: [{ distance: 900, duration: 200, geometry: { coordinates: [[-76.5, 3.3], [-76.4, 3.4]] } }] }),
        );
      const response = await t.app.inject({ method: "POST", url: "/directions/street", payload: ROUTE });
      expect(response.json()).toMatchObject({ source: "osrm", distanceM: 900 });
      expect(String(fetchMock.mock.calls[1]![0])).toContain("router.project-osrm.org/route/v1/cycling/");
    });

    it("si ninguno responde, devuelve street_route_failed con mensaje para la app", async () => {
      vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("network down"));
      const response = await t.app.inject({ method: "POST", url: "/directions/street", payload: ROUTE });
      expect(response.statusCode).toBe(502);
      expect(response.json()).toMatchObject({
        code: "street_route_failed",
        message: "El servicio de calles no respondió. Inténtalo de nuevo.",
      });
    });
  });

  describe("POST /assistant/intent", () => {
    it("arma el prompt con el catálogo y devuelve el JSON del modelo tal cual", async () => {
      const content = '{"originPlaceId":null,"destinationPlaceId":"E19","destinationSpaceKind":null,"profile":"cycling-regular","confidence":0.9,"clarification":null}';
      const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(json({ choices: [{ message: { content } }] }));

      const response = await t.app.inject({
        method: "POST",
        url: "/assistant/intent",
        payload: { text: "a la biblioteca en bici", catalog: CATALOG },
      });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ content });

      const [url, init = {}] = fetchMock.mock.calls[0]!;
      expect(String(url)).toBe("https://api.deepseek.com/chat/completions");
      expect((init.headers as Record<string, string>).Authorization).toBe("Bearer deepseek-test-key");
      const sent = JSON.parse(String(init.body)) as { model: string; messages: { role: string; content: string }[] };
      expect(sent.model).toBe("deepseek-chat");
      expect(sent.messages[0]!.content).toContain('- id=bano-e26 kind=space tipo=bano title="Baños"');
      expect(sent.messages[1]).toEqual({ role: "user", content: "a la biblioteca en bici" });
    });

    it("traduce los errores de DeepSeek y valida el pedido", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(json({ error: { message: "Insufficient Balance" } }, 402));
      const failed = await t.app.inject({
        method: "POST",
        url: "/assistant/intent",
        payload: { text: "baño", catalog: CATALOG },
      });
      expect(failed.json()).toMatchObject({ statusCode: 502, code: "assistant_failed", message: "Insufficient Balance" });

      const empty = await t.app.inject({ method: "POST", url: "/assistant/intent", payload: { text: "  ", catalog: CATALOG } });
      expect(empty.json()).toMatchObject({ code: "validation", message: "Escribe a dónde quieres ir" });
    });
  });
});

describe("asistente sin clave configurada", () => {
  let t: TestApp;
  const saved = process.env.DEEPSEEK_API_KEY;

  beforeAll(async () => {
    delete process.env.DEEPSEEK_API_KEY;
    t = await createTestApp();
  });

  afterAll(async () => {
    process.env.DEEPSEEK_API_KEY = saved;
    await t.close();
  });

  it("responde 503 assistant_not_configured", async () => {
    const response = await t.app.inject({
      method: "POST",
      url: "/assistant/intent",
      payload: { text: "biblioteca", catalog: CATALOG },
    });
    expect(response.statusCode).toBe(503);
    expect(response.json()).toMatchObject({ code: "assistant_not_configured" });
  });
});
