import type { AuthTokens } from "@rutas/contracts";
import { NextResponse, type NextRequest } from "next/server";

import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  REFRESH_MAX_AGE_SECONDS,
  apiUrl,
  secondsLeft,
  sessionCookieOptions,
} from "@/lib/session-cookies";

/** Se renueva el access token si le queda menos que esto. */
const REFRESH_MARGIN_SECONDS = 60;

/**
 * Mantiene viva la sesión del panel: si el access token falta o está por vencer, lo renueva con el
 * refresh token. Los Server Components no pueden escribir cookies, por eso se hace aquí: las nuevas
 * van en la petición (para que las lean las páginas) y en la respuesta (para el navegador).
 */
export async function proxy(request: NextRequest) {
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  const accessToken = request.cookies.get(ACCESS_COOKIE)?.value;
  if (!refreshToken) return NextResponse.next();
  if (accessToken && secondsLeft(accessToken) > REFRESH_MARGIN_SECONDS) return NextResponse.next();

  let refreshed: Response;
  try {
    refreshed = await fetch(`${apiUrl()}/auth/refresh`, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
      cache: "no-store",
    });
  } catch {
    // API caído: se sigue con lo que hay; las páginas mostrarán el error.
    return NextResponse.next();
  }

  if (!refreshed.ok) {
    if (refreshed.status !== 401 && refreshed.status !== 400) return NextResponse.next();
    request.cookies.delete(ACCESS_COOKIE);
    request.cookies.delete(REFRESH_COOKIE);
    const response = NextResponse.next({ request });
    response.cookies.delete(ACCESS_COOKIE);
    response.cookies.delete(REFRESH_COOKIE);
    return response;
  }

  const tokens = (await refreshed.json()) as AuthTokens;
  request.cookies.set(ACCESS_COOKIE, tokens.access_token);
  request.cookies.set(REFRESH_COOKIE, tokens.refresh_token);
  const response = NextResponse.next({ request });
  response.cookies.set(ACCESS_COOKIE, tokens.access_token, sessionCookieOptions(tokens.expires_in));
  response.cookies.set(REFRESH_COOKIE, tokens.refresh_token, sessionCookieOptions(REFRESH_MAX_AGE_SECONDS));
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
