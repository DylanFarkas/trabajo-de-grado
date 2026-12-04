import { minutes, normalizeIp, type ThrottlerModuleOptions } from "@nestjs/throttler";

import type { Env } from "../config/env.js";

type MaybeBody = { body?: unknown; ip?: string };

/** Correo que nombra el body (login y registro), normalizado como lo guarda el API. */
export function accountEmail(request: MaybeBody): string | null {
  const body = request.body;
  if (!body || typeof body !== "object") return null;
  const email = (body as { email?: unknown }).email;
  return typeof email === "string" && email.trim() ? email.trim().toLowerCase() : null;
}

/**
 * Dos límites para las rutas de auth: por IP en cualquier ruta y por correo + IP en login/registro,
 * que frena el adivinar contraseñas de una cuenta sin bloquear a todos detrás de la misma IP.
 */
export function authThrottlers(env: Env): ThrottlerModuleOptions {
  return {
    errorMessage: "Demasiados intentos. Espera un momento e intenta de nuevo.",
    throttlers: [
      { name: "default", ttl: minutes(1), limit: env.AUTH_RATE_LIMIT_PER_MINUTE },
      {
        name: "account",
        ttl: minutes(15),
        limit: env.AUTH_ACCOUNT_LIMIT_PER_15_MINUTES,
        skipIf: (context) => !accountEmail(context.switchToHttp().getRequest<MaybeBody>()),
        getTracker: (request: MaybeBody) => `${accountEmail(request)}|${normalizeIp(request.ip ?? "")}`,
      },
    ],
  };
}
