import "server-only";

import type { ApiErrorBody } from "@rutas/contracts";

import { readAccessToken } from "@/lib/session";
import { apiUrl } from "@/lib/session-cookies";

/** Error del API con su código estable y el mensaje en español listo para mostrar. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Objeto (se manda como JSON) o FormData (multipart, para imágenes). */
  body?: unknown;
  headers?: Record<string, string>;
};

/**
 * Llama al API desde el servidor del panel con el access token de la cookie. `proxy.ts` ya lo
 * renovó si estaba por vencer. Sin caché: el panel siempre muestra lo último.
 */
export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = await readAccessToken();
  const isForm = options.body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(`${apiUrl()}${path}`, {
      method: options.method ?? "GET",
      headers: {
        accept: "application/json",
        ...(options.body !== undefined && !isForm ? { "content-type": "application/json" } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
      body: options.body === undefined ? undefined : isForm ? (options.body as FormData) : JSON.stringify(options.body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(503, "unavailable", "No hay conexión con el API. Revisa que esté corriendo.");
  }

  if (!response.ok) {
    let body: Partial<ApiErrorBody> = {};
    try {
      body = (await response.json()) as Partial<ApiErrorBody>;
    } catch {
      // Respuesta sin el sobre de error.
    }
    throw new ApiError(
      response.status,
      typeof body.code === "string" ? body.code : "internal",
      typeof body.message === "string" ? body.message : "Algo salió mal. Intenta de nuevo.",
      body.details,
    );
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

/** Para páginas: devuelve los datos o el mensaje de error para `QueryError`, como hacía la v1. */
export async function apiOrError<T>(path: string): Promise<{ data: T | null; error: string | null }> {
  try {
    return { data: await api<T>(path), error: null };
  } catch (error) {
    return { data: null, error: error instanceof Error ? error.message : "No se pudo leer el API." };
  }
}

/** Para fichas: null si el API responde 404 (la página llama a `notFound()`). */
export async function apiOrNull<T>(path: string): Promise<T | null> {
  try {
    return await api<T>(path);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}
