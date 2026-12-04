import { api } from "@/api";

import type { LatLng } from "./graph";

/** Perfiles de la app. `driving-motorcycle` usa `driving-car` en OpenRouteService (no hay perfil moto). */
export type StreetProfile =
  | "foot-walking"
  | "driving-car"
  | "cycling-regular"
  | "driving-motorcycle";

export type StreetSource = "openrouteservice" | "osrm";

export type StreetRouteResult = {
  coordinates: [number, number][];
  distanceM: number;
  durationS: number;
  origin: LatLng;
  destination: LatLng;
  source: StreetSource;
};

/**
 * Tramo de calle: OpenRouteService si responde; si no, OSRM. Lo resuelve el API propio, que guarda la
 * clave de ORS. Coordenadas GeoJSON [lon, lat].
 */
export async function fetchStreetRoute(
  origin: LatLng,
  destination: LatLng,
  profile: StreetProfile = "foot-walking",
): Promise<StreetRouteResult> {
  try {
    return await api<StreetRouteResult>("/directions/street", {
      method: "POST",
      body: { origin, destination, profile },
      timeoutMs: 20_000,
    });
  } catch (error) {
    throw new Error(error instanceof Error && error.message ? error.message : "No se pudo calcular el tramo de calle");
  }
}

export function streetSourceLabel(source: StreetSource | null | undefined): string | null {
  if (source === "openrouteservice") return "calles ORS";
  if (source === "osrm") return "calles OSRM";
  return null;
}

export function haversineM(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
