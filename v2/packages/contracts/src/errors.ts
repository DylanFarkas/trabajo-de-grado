import { z } from "zod";

/**
 * Códigos de error del API. Los clientes deciden qué mostrar por `code`, nunca por el status HTTP.
 * Los de cierres son los mismos que lanzaban los triggers de la v1.
 */
export const ERROR_CODES = [
  // Genéricos
  "validation",
  "unauthorized",
  "forbidden",
  "not_found",
  "conflict",
  "rate_limited",
  "unavailable",
  "internal",
  // Auth
  "invalid_credentials",
  "email_taken",
  "invalid_refresh_token",
  // Catálogo
  "place_not_found",
  "place_kind_locked",
  "category_not_found",
  "category_exists",
  "route_not_found",
  "image_invalid",
  "image_upload_failed",
  // Información aportada
  "contribution_not_found",
  "contribution_locked",
  // Vías cerradas
  "closure_not_found",
  "closure_segments",
  "closure_limit",
  "closure_overlap",
  "closure_own_vote",
  "closure_resolved",
  "closure_transition",
  "closure_expiry",
  // Servicios externos detrás del API
  "street_route_failed",
  "assistant_not_configured",
  "assistant_failed",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

/** Cuerpo de toda respuesta de error. `message` va en español y se puede mostrar tal cual. */
export const apiErrorSchema = z.object({
  statusCode: z.number().int(),
  code: z.string(),
  message: z.string(),
  details: z.record(z.string(), z.unknown()).optional(),
});
export type ApiErrorBody = z.infer<typeof apiErrorSchema>;

export function isApiErrorBody(value: unknown): value is ApiErrorBody {
  return apiErrorSchema.safeParse(value).success;
}
