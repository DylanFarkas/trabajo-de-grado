import type { ApiErrorBody, ErrorCode } from "@rutas/contracts";
import { HttpException, HttpStatus } from "@nestjs/common";
import { ZodError } from "zod";

import { ApiException } from "./api-exception.js";

const GENERIC: Record<number, { code: ErrorCode; message: string }> = {
  400: { code: "validation", message: "Revisa los datos enviados." },
  401: { code: "unauthorized", message: "Inicia sesión para continuar." },
  403: { code: "forbidden", message: "No tienes permiso para hacer esto." },
  404: { code: "not_found", message: "No se encontró lo que buscabas." },
  409: { code: "conflict", message: "Ese cambio choca con datos que ya existen." },
  429: { code: "rate_limited", message: "Demasiados intentos. Espera un momento e intenta de nuevo." },
  503: { code: "unavailable", message: "El servicio no está disponible en este momento." },
};

const INTERNAL = { code: "internal" as const, message: "Algo salió mal. Intenta de nuevo." };

/** Código SQLSTATE de un error de Postgres, venga directo de `pg` o envuelto por Drizzle en `cause`. */
export function pgErrorCode(error: unknown): string | null {
  let current: unknown = error;
  for (let depth = 0; depth < 3 && current && typeof current === "object"; depth++) {
    const code = (current as { code?: unknown }).code;
    if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) return code;
    current = (current as { cause?: unknown }).cause;
  }
  return null;
}

function body(statusCode: number, code: string, message: string, details?: Record<string, unknown>): ApiErrorBody {
  return details ? { statusCode, code, message, details } : { statusCode, code, message };
}

/** Convierte cualquier excepción en el sobre de error del API. */
export function toApiError(exception: unknown): ApiErrorBody {
  if (exception instanceof ApiException) {
    return body(exception.getStatus(), exception.code, exception.message, exception.details);
  }

  if (exception instanceof ZodError) {
    const first = exception.issues[0]?.message;
    return body(HttpStatus.BAD_REQUEST, "validation", first ?? GENERIC[400]!.message, {
      issues: exception.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
    });
  }

  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    const generic = GENERIC[status] ?? (status >= 500 ? INTERNAL : GENERIC[400]!);
    return body(status, generic.code, generic.message);
  }

  switch (pgErrorCode(exception)) {
    case "23505":
      return body(HttpStatus.CONFLICT, "conflict", GENERIC[409]!.message);
    case "23503":
      return body(HttpStatus.CONFLICT, "conflict", "Ese registro está relacionado con datos que no existen o que se usan en otro lado.");
    case "23514":
    case "22P02":
    case "22001":
      return body(HttpStatus.BAD_REQUEST, "validation", GENERIC[400]!.message);
    default:
      return body(HttpStatus.INTERNAL_SERVER_ERROR, INTERNAL.code, INTERNAL.message);
  }
}
