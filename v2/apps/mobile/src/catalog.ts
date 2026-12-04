import AsyncStorage from "@react-native-async-storage/async-storage";

import type { CampusCatalogResponse } from "@rutas/contracts";

import { apiRequest, isApiConfigured } from "@/api";
import type { CampusCatalog, CatalogTone, CategoryRecord, PlaceRecord, PresetRoute } from "@/places";

const STORAGE_KEY = "campus-catalog-v3";
/** ETag de la última respuesta: si el catálogo no cambió, el API responde 304 y se usa la copia local. */
const ETAG_KEY = "campus-catalog-etag-v3";
const TONES = new Set<CatalogTone>(["food", "sport", "library", "culture", "academic"]);

type PlaceRow = { id: string; name: string; description: string | null; official: boolean };
type CategoryRow = { id: string; name: string; tone: string; sort_order: number };
type AssignmentRow = { place_id: string; category_id: string };
type RouteRow = { id: number; name: string; description: string | null; image_url: string | null };
type StopRow = { route_id: number; place_id: string; position: number };

function asTone(value: string): CatalogTone | null {
  return TONES.has(value as CatalogTone) ? (value as CatalogTone) : null;
}

export async function readCachedCatalog(): Promise<CampusCatalog | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CampusCatalog;
    if (!parsed.places || !parsed.categories || !parsed.assignments) return null;
    return { ...parsed, routes: parsed.routes ?? [] };
  } catch {
    return null;
  }
}

export async function refreshCatalog(): Promise<CampusCatalog | null> {
  if (!isApiConfigured()) return null;

  const [cached, etag] = await Promise.all([readCachedCatalog(), AsyncStorage.getItem(ETAG_KEY)]);
  const response = await apiRequest<CampusCatalogResponse>("/catalog", {
    headers: cached && etag ? { "if-none-match": etag } : {},
  });
  if (response.status === 304 && cached) return cached;

  // Mismos nombres que tenían las cinco consultas de la v1: el mapeo de abajo queda igual.
  const placesResult = { data: response.data.places };
  const categoriesResult = { data: response.data.categories };
  const assignmentsResult = { data: response.data.assignments };
  const routesResult = { data: response.data.routes };
  const stopsResult = { data: response.data.stops };

  const places: Record<string, PlaceRecord> = {};
  for (const row of (placesResult.data ?? []) as PlaceRow[]) {
    places[row.id] = { name: row.name, description: row.description, official: row.official };
  }

  const categories: Record<string, CategoryRecord> = {};
  for (const row of (categoriesResult.data ?? []) as CategoryRow[]) {
    const tone = asTone(row.tone);
    if (!tone) continue;
    categories[row.id] = {
      id: row.id,
      name: row.name,
      tone,
      sortOrder: row.sort_order,
    };
  }

  const assignments: Record<string, string[]> = {};
  for (const row of (assignmentsResult.data ?? []) as AssignmentRow[]) {
    if (!categories[row.category_id]) continue;
    const list = assignments[row.place_id] ?? [];
    list.push(row.category_id);
    assignments[row.place_id] = list;
  }

  const stopsByRoute = new Map<number, StopRow[]>();
  for (const row of (stopsResult.data ?? []) as StopRow[]) {
    const list = stopsByRoute.get(row.route_id) ?? [];
    list.push(row);
    stopsByRoute.set(row.route_id, list);
  }

  const routes: PresetRoute[] = ((routesResult.data ?? []) as RouteRow[]).map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    imageUrl: row.image_url ?? null,
    stops: (stopsByRoute.get(row.id) ?? [])
      .sort((a, b) => a.position - b.position)
      .map((stop) => stop.place_id),
  }));

  const catalog: CampusCatalog = { places, categories, assignments, routes };
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(catalog));
  const nextEtag = response.headers.get("etag");
  if (nextEtag) await AsyncStorage.setItem(ETAG_KEY, nextEtag);
  return catalog;
}
