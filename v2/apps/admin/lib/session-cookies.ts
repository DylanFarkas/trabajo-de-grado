/**
 * Cookies de sesión del panel v2. Los nombres no pueden chocar con las `sb-*` de la v1:
 * en localhost las cookies se comparten entre puertos.
 */
export const ACCESS_COOKIE = "rutas_v2_access";
export const REFRESH_COOKIE = "rutas_v2_refresh";

/** El refresh token dura 30 días en el API. */
export const REFRESH_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

export function sessionCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

/** Segundos que le quedan a un JWT según su `exp`. No verifica la firma: eso lo hace el API. */
export function secondsLeft(token: string): number {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8")) as { exp?: number };
    return typeof payload.exp === "number" ? payload.exp - Math.floor(Date.now() / 1000) : 0;
  } catch {
    return 0;
  }
}

/** URL del API propio, solo en el servidor (no es NEXT_PUBLIC). */
export function apiUrl(): string {
  const url = process.env.API_URL?.trim().replace(/\/+$/, "");
  if (!url) throw new Error("Falta API_URL en el entorno del panel.");
  return url;
}
