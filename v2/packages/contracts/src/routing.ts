import { z } from "zod";

/** Perfiles de calle de la app. `driving-motorcycle` usa el de carro en ORS y OSRM. */
export const STREET_PROFILES = ["foot-walking", "driving-car", "cycling-regular", "driving-motorcycle"] as const;
export type StreetProfile = (typeof STREET_PROFILES)[number];

export type StreetSource = "openrouteservice" | "osrm";

const latLngSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});
export type LatLngInput = z.infer<typeof latLngSchema>;

/** Tramo de calle entre dos puntos (fuera del campus o hasta una portería). */
export const streetRouteSchema = z.object({
  origin: latLngSchema,
  destination: latLngSchema,
  profile: z.enum(STREET_PROFILES).default("foot-walking"),
});
export type StreetRouteInput = z.input<typeof streetRouteSchema>;

/** Misma forma que `StreetRouteResult` de la app: coordenadas GeoJSON [lon, lat]. */
export type StreetRouteResponse = {
  coordinates: [number, number][];
  distanceM: number;
  durationS: number;
  origin: LatLngInput;
  destination: LatLngInput;
  source: StreetSource;
};

/** Lugar del catálogo que la app arma desde el GeoJSON y le pasa al asistente. */
export const assistantPlaceSchema = z.object({
  id: z.string().min(1).max(80),
  code: z.string().max(40).nullable(),
  title: z.string().max(200),
  kind: z.enum(["building", "space"]),
  spaceKind: z.string().max(40).nullable(),
});

export const assistantIntentSchema = z.object({
  text: z.string().trim().min(1, "Escribe a dónde quieres ir").max(500, "El pedido puede tener hasta 500 caracteres."),
  catalog: z.array(assistantPlaceSchema).min(1, "No hay lugares del campus cargados").max(1000),
});
export type AssistantIntentInput = z.input<typeof assistantIntentSchema>;

/** Respuesta cruda del modelo (JSON en texto); la app la normaliza como antes. */
export type AssistantIntentResponse = { content: string };
