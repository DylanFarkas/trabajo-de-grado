import { apiUrl } from "@/lib/session-cookies";

/**
 * Tramos del campus para el mapa de cierres. Antes era un archivo estático en public/; ahora los
 * sirve el API desde campus_segments y esta ruta los reenvía con la misma URL.
 */
export async function GET(request: Request) {
  const ifNoneMatch = request.headers.get("if-none-match");
  const upstream = await fetch(`${apiUrl()}/campus/segments`, {
    headers: ifNoneMatch ? { "if-none-match": ifNoneMatch } : {},
    cache: "no-store",
  });
  const headers = new Headers({ "content-type": "application/geo+json; charset=utf-8" });
  for (const name of ["etag", "cache-control"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (upstream.status === 304) return new Response(null, { status: 304, headers });
  if (!upstream.ok) return new Response("No se pudieron leer los tramos.", { status: 502 });
  return new Response(upstream.body, { status: 200, headers });
}
