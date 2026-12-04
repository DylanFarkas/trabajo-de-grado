import type { Tone } from "./constants";

/**
 * Catálogo público que la app junta con el GeoJSON por código. Mismas filas que leía la v1
 * de places, categories, place_categories, routes y route_stops, en una sola respuesta.
 */
export type CampusCatalogResponse = {
  places: { id: string; name: string; description: string | null; official: boolean }[];
  /** Solo categorías activas. */
  categories: { id: string; name: string; tone: Tone; sort_order: number }[];
  /** Solo asignaciones a categorías activas. */
  assignments: { place_id: string; category_id: string }[];
  /** Solo recorridos publicados, por nombre. */
  routes: { id: number; name: string; description: string | null; image_url: string | null }[];
  /** Paradas de los recorridos publicados, por posición. */
  stops: { route_id: number; place_id: string; position: number }[];
};
