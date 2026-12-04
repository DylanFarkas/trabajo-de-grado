import type { AssistantIntentResponse } from "@rutas/contracts";

import { api, ApiError } from "@/api";
import type { CampusDestination } from "@/destinations";
import type { SpaceKind } from "@/types/campus";
import type { StreetProfile } from "./openRouteService";

export type PlaceCatalogEntry = {
  id: string;
  code: string | null;
  title: string;
  kind: "building" | "space";
  spaceKind: SpaceKind | null;
};

export type RouteIntent = {
  originPlaceId: string | null;
  destinationPlaceId: string | null;
  /** Tipo de espacio cuando piden el más cercano y no un sitio concreto. */
  destinationSpaceKind: SpaceKind | null;
  profile: StreetProfile | null;
  confidence: number;
  clarification: string | null;
};

export class RouteIntentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RouteIntentError";
  }
}

export function buildPlaceCatalog(destinations: CampusDestination[]): PlaceCatalogEntry[] {
  return destinations.map((item) => ({
    id: item.catalogId ?? item.key,
    code: item.badge,
    title: item.title,
    kind: item.kind,
    spaceKind: item.spaceKind,
  }));
}

function parseJsonContent(raw: string): unknown {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new RouteIntentError("El asistente no devolvió JSON válido");
  }
}

function asNullableString(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.toLowerCase() === "null") return null;
  return trimmed;
}

function asProfile(value: unknown): StreetProfile | null {
  if (
    value === "foot-walking" ||
    value === "driving-car" ||
    value === "cycling-regular" ||
    value === "driving-motorcycle"
  ) {
    return value;
  }
  return null;
}

function asSpaceKind(value: unknown): SpaceKind | null {
  if (
    value === "bano" ||
    value === "parqueadero" ||
    value === "parqueadero_bici" ||
    value === "parqueadero_moto" ||
    value === "cancha"
  ) {
    return value;
  }
  return null;
}

function normalizeIntent(data: unknown): RouteIntent {
  if (!data || typeof data !== "object") {
    throw new RouteIntentError("Respuesta del asistente inválida");
  }
  const obj = data as Record<string, unknown>;
  const confidenceRaw = obj.confidence;
  const confidence =
    typeof confidenceRaw === "number" && Number.isFinite(confidenceRaw)
      ? Math.max(0, Math.min(1, confidenceRaw))
      : 0;

  return {
    originPlaceId: asNullableString(obj.originPlaceId),
    destinationPlaceId: asNullableString(obj.destinationPlaceId),
    destinationSpaceKind: asSpaceKind(obj.destinationSpaceKind),
    profile: asProfile(obj.profile),
    confidence,
    clarification: asNullableString(obj.clarification),
  };
}

/**
 * Ask DeepSeek (through the v2 API) to map a natural-language campus route request to catalog place IDs.
 */
export async function parseRouteIntent(
  userText: string,
  catalog: PlaceCatalogEntry[],
): Promise<RouteIntent> {
  const text = userText.trim();
  if (!text) {
    throw new RouteIntentError("Escribe a dónde quieres ir");
  }
  if (catalog.length === 0) {
    throw new RouteIntentError("No hay lugares del campus cargados");
  }

  // El API arma el prompt con el catálogo y llama a DeepSeek con su propia clave.
  let content: string;
  try {
    ({ content } = await api<AssistantIntentResponse>("/assistant/intent", {
      method: "POST",
      body: { text, catalog },
      timeoutMs: 30_000,
    }));
  } catch (error) {
    throw new RouteIntentError(error instanceof ApiError || error instanceof Error ? error.message : "El asistente no respondió");
  }

  return applyNearestSpaceHint(text, normalizeIntent(parseJsonContent(content)));
}

function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** El modelo a veces elige un edificio homónimo. “El más cercano” es un tipo de espacio. */
function applyNearestSpaceHint(userText: string, intent: RouteIntent): RouteIntent {
  const text = normalizeSearchText(userText);
  if (!/mas cercan|mas proxim/.test(text)) return intent;
  if (
    /desde\s+(el|la|un|una)?\s*(parqueadero|cicloparqueadero|bano|cancha)(\s+de\s+(bicicletas?|bicis?|ciclas?|motos?))?\s+mas\s+(cercan|proxim)/.test(
      text,
    )
  ) {
    return intent;
  }

  let spaceKind: SpaceKind | null = null;
  if (/\b(parqueadero|cicloparqueadero)\b.*\b(bicicletas?|bicis?|ciclas?)\b|\bcicloparqueadero\b/.test(text)) {
    spaceKind = "parqueadero_bici";
  } else if (/\bparqueadero\b.*\bmotos?\b|\bparqueadero_moto\b/.test(text)) {
    spaceKind = "parqueadero_moto";
  } else if (/\bparqueadero\b/.test(text) && !/\bparqueadero\s+\d+\b/.test(text) && !/\bp\d+\b/.test(text)) {
    spaceKind = "parqueadero";
  } else if (/\bbano\b/.test(text)) {
    spaceKind = "bano";
  } else if (/\bcancha\b/.test(text)) {
    spaceKind = "cancha";
  }
  if (!spaceKind) return intent;

  return {
    ...intent,
    destinationPlaceId: null,
    destinationSpaceKind: spaceKind,
    clarification: null,
  };
}
