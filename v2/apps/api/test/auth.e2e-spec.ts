import type { AuthTokens } from "@rutas/contracts";
import { eq, sql } from "drizzle-orm";

import { refreshTokens } from "../src/database/schema/index.js";
import { createTestApp, resetDatabase, type TestApp } from "./app.js";
import { bearer, signUp } from "./helpers.js";

describe("auth", () => {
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

  const post = (url: string, payload: object) => t.app.inject({ method: "POST", url, payload });

  describe("registro", () => {
    it("crea la cuenta con el correo normalizado y deja la sesión iniciada", async () => {
      const response = await post("/auth/register", {
        email: "  Ana@Example.COM ",
        password: "secreta1",
        full_name: "  Ana Pérez ",
      });
      expect(response.statusCode).toBe(201);
      const body = response.json<AuthTokens>();
      expect(body.user).toMatchObject({ email: "ana@example.com", full_name: "Ana Pérez", role: "user" });
      expect(body.expires_in).toBeGreaterThan(0);
      expect(body.refresh_token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    });

    it("no permite dos cuentas con el mismo correo, sin importar mayúsculas", async () => {
      await post("/auth/register", { email: "ana@example.com", password: "secreta1" });
      const response = await post("/auth/register", { email: "ANA@example.com", password: "otra1234" });
      expect(response.statusCode).toBe(409);
      expect(response.json()).toMatchObject({ code: "email_taken" });
    });

    it("valida correo y contraseña con mensajes en español", async () => {
      const response = await post("/auth/register", { email: "no-es-correo", password: "123" });
      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({ code: "validation", message: "Revisa que el correo esté bien escrito." });
    });

    it("un nombre vacío se guarda como null", async () => {
      const response = await post("/auth/register", { email: "sin@nombre.co", password: "secreta1", full_name: "   " });
      expect(response.json<AuthTokens>().user.full_name).toBeNull();
    });
  });

  describe("login", () => {
    it("entra con la contraseña correcta y responde igual a correo inexistente o clave mala", async () => {
      await post("/auth/register", { email: "ana@example.com", password: "secreta1" });

      const ok = await post("/auth/login", { email: "ANA@example.com", password: "secreta1" });
      expect(ok.statusCode).toBe(200);

      const wrong = await post("/auth/login", { email: "ana@example.com", password: "mala" });
      const unknown = await post("/auth/login", { email: "nadie@example.com", password: "mala" });
      expect(wrong.statusCode).toBe(401);
      expect(unknown.statusCode).toBe(401);
      expect(wrong.json()).toEqual(unknown.json());
      expect(wrong.json()).toMatchObject({ code: "invalid_credentials", message: "Correo o contraseña incorrectos." });
    });
  });

  describe("me", () => {
    it("devuelve el perfil con el access token", async () => {
      const tokens = await signUp(t, { fullName: "Beto" });
      const response = await t.app.inject({ method: "GET", url: "/auth/me", headers: bearer(tokens) });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        id: tokens.user.id,
        email: tokens.user.email,
        full_name: "Beto",
        avatar_url: null,
        role: "user",
      });
    });

    it("sin token o con un token inválido responde 401", async () => {
      expect((await t.app.inject({ method: "GET", url: "/auth/me" })).statusCode).toBe(401);
      const forged = await t.app.inject({ method: "GET", url: "/auth/me", headers: { authorization: "Bearer x.y.z" } });
      expect(forged.statusCode).toBe(401);
      expect(forged.json()).toMatchObject({ code: "unauthorized" });
    });
  });

  describe("refresh", () => {
    it("rota el token: el nuevo sirve y el viejo queda revocado apuntando al nuevo", async () => {
      const first = await signUp(t);
      const response = await post("/auth/refresh", { refresh_token: first.refresh_token });
      expect(response.statusCode).toBe(200);
      const second = response.json<AuthTokens>();
      expect(second.refresh_token).not.toBe(first.refresh_token);
      expect(second.user.id).toBe(first.user.id);

      const rows = await t.db.select().from(refreshTokens).where(eq(refreshTokens.userId, first.user.id));
      expect(rows).toHaveLength(2);
      const old = rows.find((row) => row.revokedAt !== null)!;
      const fresh = rows.find((row) => row.revokedAt === null)!;
      expect(old.replacedById).toBe(fresh.id);
      expect(old.familyId).toBe(fresh.familyId);
    });

    it("dentro de la ventana de gracia, reusar el token viejo vuelve a rotar sin cerrar la sesión", async () => {
      const first = await signUp(t);
      const a = await post("/auth/refresh", { refresh_token: first.refresh_token });
      const b = await post("/auth/refresh", { refresh_token: first.refresh_token });
      expect(a.statusCode).toBe(200);
      expect(b.statusCode).toBe(200);
      const again = await post("/auth/refresh", { refresh_token: a.json<AuthTokens>().refresh_token });
      expect(again.statusCode).toBe(200);
    });

    it("reusar un token rotado fuera de la gracia revoca toda la familia", async () => {
      const first = await signUp(t);
      const second = (await post("/auth/refresh", { refresh_token: first.refresh_token })).json<AuthTokens>();
      await t.db
        .update(refreshTokens)
        .set({ revokedAt: sql`now() - interval '10 minutes'` })
        .where(eq(refreshTokens.userId, first.user.id));
      await t.db
        .update(refreshTokens)
        .set({ revokedAt: null })
        .where(sql`${refreshTokens.replacedById} is null and ${refreshTokens.userId} = ${first.user.id}`);

      const reuse = await post("/auth/refresh", { refresh_token: first.refresh_token });
      expect(reuse.statusCode).toBe(401);
      expect(reuse.json()).toMatchObject({ code: "invalid_refresh_token" });

      const stolen = await post("/auth/refresh", { refresh_token: second.refresh_token });
      expect(stolen.statusCode).toBe(401);
    });

    it("un token vencido o desconocido no sirve", async () => {
      const first = await signUp(t);
      await t.db
        .update(refreshTokens)
        .set({ expiresAt: sql`now() - interval '1 minute'` })
        .where(eq(refreshTokens.userId, first.user.id));
      expect((await post("/auth/refresh", { refresh_token: first.refresh_token })).statusCode).toBe(401);
      expect((await post("/auth/refresh", { refresh_token: "desconocido" })).statusCode).toBe(401);
    });
  });

  describe("logout", () => {
    it("revoca la sesión del dispositivo y no falla con un token desconocido", async () => {
      const first = await signUp(t);
      const logout = await post("/auth/logout", { refresh_token: first.refresh_token });
      expect(logout.statusCode).toBe(204);
      expect((await post("/auth/refresh", { refresh_token: first.refresh_token })).statusCode).toBe(401);
      expect((await post("/auth/logout", { refresh_token: "desconocido" })).statusCode).toBe(204);
    });
  });
});
