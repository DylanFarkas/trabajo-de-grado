import type { AuthTokens, UserRole } from "@rutas/contracts";
import { eq } from "drizzle-orm";

import { users } from "../src/database/schema/index.js";
import type { TestApp } from "./app.js";

let counter = 0;

/** Registra una cuenta nueva por el API y, si se pide, la vuelve admin y entra otra vez. */
export async function signUp(
  t: TestApp,
  options: { role?: UserRole; fullName?: string; password?: string } = {},
): Promise<AuthTokens> {
  counter += 1;
  const email = `persona${counter}-${Date.now()}@example.com`;
  const password = options.password ?? "secreta123";
  const response = await t.app.inject({
    method: "POST",
    url: "/auth/register",
    payload: { email, password, full_name: options.fullName ?? `Persona ${counter}` },
  });
  if (response.statusCode !== 201) throw new Error(`register falló: ${response.body}`);
  const tokens = response.json<AuthTokens>();
  if (options.role !== "admin") return tokens;

  // El rol viaja en el access token: después de promoverla se entra de nuevo, como haría el admin.
  await t.db.update(users).set({ role: "admin" }).where(eq(users.id, tokens.user.id));
  const login = await t.app.inject({ method: "POST", url: "/auth/login", payload: { email, password, client: "admin" } });
  if (login.statusCode !== 200) throw new Error(`login falló: ${login.body}`);
  return login.json<AuthTokens>();
}

export function bearer(tokens: Pick<AuthTokens, "access_token">) {
  return { authorization: `Bearer ${tokens.access_token}` };
}
