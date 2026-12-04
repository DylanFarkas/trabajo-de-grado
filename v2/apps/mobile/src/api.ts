import type { ApiErrorBody } from "@rutas/contracts";

import { API_URL } from "@/api-url";
import { currentSession, refreshSession, validAccessToken } from "@/session";

/** Error del API con su código estable (`closure_overlap`, `email_taken`…) y mensaje en español. */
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

type Auth = "none" | "optional" | "required";

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** `required` exige sesión; `optional` manda el token si hay sesión. */
  auth?: Auth;
  headers?: Record<string, string>;
  timeoutMs?: number;
};

export type ApiResponse<T> = { status: number; headers: Headers; data: T };

function missingConfig() {
  return new ApiError(0, "not_configured", "Falta EXPO_PUBLIC_API_URL en la configuración de la app.");
}

async function send(path: string, options: RequestOptions, token: string | null) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 15_000);
  try {
    return await fetch(`${API_URL}${path}`, {
      method: options.method ?? "GET",
      headers: {
        accept: "application/json",
        ...(options.body !== undefined ? { "content-type": "application/json" } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(0, "network", "No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.");
  } finally {
    clearTimeout(timer);
  }
}

async function errorFrom(response: Response): Promise<ApiError> {
  try {
    const body = (await response.json()) as Partial<ApiErrorBody>;
    if (typeof body.code === "string" && typeof body.message === "string") {
      return new ApiError(response.status, body.code, body.message, body.details);
    }
  } catch {
    // Cuerpo que no es el sobre de error del API.
  }
  return new ApiError(response.status, "internal", "Algo salió mal. Intenta de nuevo.");
}

/**
 * Petición al API. Con sesión, manda el access token (renovándolo si está por vencer) y, si el API
 * responde 401, renueva una vez y reintenta. Devuelve estado, cabeceras y cuerpo.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
  if (!API_URL) throw missingConfig();
  const auth = options.auth ?? "none";

  let token = auth === "none" ? null : await validAccessToken();
  if (auth === "required" && !token) {
    throw new ApiError(401, "unauthorized", "Inicia sesión para continuar.");
  }

  let response = await send(path, options, token);
  if (response.status === 401 && token && currentSession()) {
    token = (await refreshSession())?.accessToken ?? null;
    if (!token && auth === "required") throw await errorFrom(response);
    response = await send(path, options, token);
  }

  if (response.status === 304) return { status: 304, headers: response.headers, data: undefined as T };
  if (!response.ok) throw await errorFrom(response);
  const data = response.status === 204 ? undefined : await response.json();
  return { status: response.status, headers: response.headers, data: data as T };
}

/** Atajo: solo el cuerpo. */
export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return (await apiRequest<T>(path, options)).data;
}

export function isApiConfigured() {
  return API_URL !== null;
}
