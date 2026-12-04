/**
 * Tramos de calle fuera del campus. Es la lógica de apps/mobile/src/routing/openRouteService.ts de la
 * v1, movida al servidor para que la clave de OpenRouteService no viaje en la app:
 * primero ORS; si falla o no responde, el demo público de OSRM.
 */
import type { LatLngInput, StreetProfile, StreetRouteResponse, StreetSource } from "@rutas/contracts";

const ORS_API_PROFILE: Record<StreetProfile, "foot-walking" | "driving-car" | "cycling-regular"> = {
  "foot-walking": "foot-walking",
  "driving-car": "driving-car",
  "cycling-regular": "cycling-regular",
  "driving-motorcycle": "driving-car",
};

const OSRM_PROFILE: Record<StreetProfile, "walking" | "driving" | "cycling"> = {
  "foot-walking": "walking",
  "driving-car": "driving",
  "cycling-regular": "cycling",
  "driving-motorcycle": "driving",
};

/** api.openrouteservice.org dejó de existir el 2026-11-24 (responde 410); HeiGIT unificó sus APIs aquí. */
const ORS_URL = "https://api.heigit.org/openrouteservice/v2/directions";
const OSRM_URL = "https://router.project-osrm.org/route/v1";
const STREET_TIMEOUT_MS = 8_000;
const NO_ANSWER = "El servicio de calles no respondió. Inténtalo de nuevo.";

type OrsGeoJsonResponse = {
  features?: Array<{
    properties?: { summary?: { distance?: number; duration?: number } };
    geometry?: { coordinates?: [number, number][] | [number, number, number][] };
  }>;
  error?: { message?: string; code?: number };
};

type OsrmRouteResponse = {
  code?: string;
  message?: string;
  routes?: Array<{ distance?: number; duration?: number; geometry?: { coordinates?: [number, number][] } }>;
};

export class StreetRouteError extends Error {}

/** fetch con tiempo límite real (se cancela la petición, no solo la espera). */
async function fetchJson<T>(url: string, init: RequestInit = {}): Promise<{ response: Response; data: T }> {
  try {
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(STREET_TIMEOUT_MS) });
    return { response, data: (await response.json()) as T };
  } catch {
    throw new StreetRouteError(NO_ANSWER);
  }
}

function toResult(
  coordinates: [number, number][],
  distanceM: number,
  durationS: number,
  origin: LatLngInput,
  destination: LatLngInput,
  source: StreetSource,
): StreetRouteResponse {
  if (coordinates.length < 2) throw new StreetRouteError("El servicio de calles no devolvió geometría de ruta");
  return { coordinates, distanceM, durationS, origin, destination, source };
}

async function fromOrs(origin: LatLngInput, destination: LatLngInput, profile: StreetProfile, apiKey: string) {
  const { response, data } = await fetchJson<OrsGeoJsonResponse>(`${ORS_URL}/${ORS_API_PROFILE[profile]}/geojson`, {
    method: "POST",
    headers: {
      Authorization: apiKey,
      "Content-Type": "application/json",
      Accept: "application/json, application/geo+json",
    },
    body: JSON.stringify({
      coordinates: [
        [origin.longitude, origin.latitude],
        [destination.longitude, destination.latitude],
      ],
      instructions: false,
      elevation: false,
    }),
  });
  if (!response.ok) throw new StreetRouteError(data.error?.message || `OpenRouteService respondió ${response.status}`);

  const feature = data.features?.[0];
  const coordinates: [number, number][] = (feature?.geometry?.coordinates ?? []).map((c) => [c[0], c[1]]);
  const summary = feature?.properties?.summary;
  const distanceM = typeof summary?.distance === "number" ? summary.distance : estimateDistanceM(coordinates);
  const durationS = typeof summary?.duration === "number" ? summary.duration : distanceM / 1.4;
  return toResult(coordinates, distanceM, durationS, origin, destination, "openrouteservice");
}

async function fromOsrm(origin: LatLngInput, destination: LatLngInput, profile: StreetProfile) {
  const coords = `${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}`;
  const { response, data } = await fetchJson<OsrmRouteResponse>(
    `${OSRM_URL}/${OSRM_PROFILE[profile]}/${coords}?overview=full&geometries=geojson`,
  );
  if (!response.ok || data.code !== "Ok") {
    throw new StreetRouteError(data.message || `El respaldo de calles respondió ${response.status}`);
  }
  const route = data.routes?.[0];
  const coordinates = route?.geometry?.coordinates ?? [];
  const distanceM = typeof route?.distance === "number" ? route.distance : estimateDistanceM(coordinates);
  const durationS = typeof route?.duration === "number" ? route.duration : distanceM / 1.4;
  return toResult(coordinates, distanceM, durationS, origin, destination, "osrm");
}

/** ORS si hay clave y responde; si no, OSRM. Lanza StreetRouteError con un mensaje para la app. */
export async function fetchStreetRoute(
  origin: LatLngInput,
  destination: LatLngInput,
  profile: StreetProfile,
  orsApiKey: string | undefined,
): Promise<StreetRouteResponse> {
  if (orsApiKey) {
    try {
      return await fromOrs(origin, destination, profile, orsApiKey);
    } catch {
      // ORS a veces acepta la conexión y no contesta; el respaldo sigue.
    }
  }
  return fromOsrm(origin, destination, profile);
}

function estimateDistanceM(coordinates: [number, number][]): number {
  let total = 0;
  for (let i = 1; i < coordinates.length; i += 1) {
    const [lon1, lat1] = coordinates[i - 1]!;
    const [lon2, lat2] = coordinates[i]!;
    total += haversineM({ longitude: lon1, latitude: lat1 }, { longitude: lon2, latitude: lat2 });
  }
  return total;
}

const toRad = (degrees: number) => (degrees * Math.PI) / 180;

function haversineM(a: LatLngInput, b: LatLngInput): number {
  const R = 6371000;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
