import { createTestApp, resetDatabase, type TestApp } from "./app.js";

describe("límite de intentos de auth", () => {
  let t: TestApp;
  const previous = process.env.AUTH_ACCOUNT_LIMIT_PER_15_MINUTES;

  beforeAll(async () => {
    process.env.AUTH_ACCOUNT_LIMIT_PER_15_MINUTES = "3";
    t = await createTestApp();
    await resetDatabase(t.db);
  });

  afterAll(async () => {
    process.env.AUTH_ACCOUNT_LIMIT_PER_15_MINUTES = previous;
    await t.close();
  });

  const attempt = (email: string) =>
    t.app.inject({ method: "POST", url: "/auth/login", payload: { email, password: "mala" } });

  it("bloquea una cuenta tras varios intentos sin bloquear otras", async () => {
    const codes = [];
    for (let i = 0; i < 4; i++) codes.push((await attempt("victima@example.com")).statusCode);
    expect(codes).toEqual([401, 401, 401, 429]);

    const blocked = await attempt("victima@example.com");
    expect(blocked.json()).toMatchObject({ code: "rate_limited" });
    expect((await attempt("otra@example.com")).statusCode).toBe(401);
  });
});
