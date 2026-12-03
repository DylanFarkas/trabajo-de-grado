import { z } from "zod";

import { PLACE_KINDS, type ContributionStatus, type PlaceKind, type Tone } from "./constants";

/** Portada del panel. */
export type AdminStats = {
  /** Aportes esperando revisión. */
  pending_contributions: number;
  /** Cierres confirmados y vigentes con votos de "ya está abierta". */
  disputed_closures: number;
};

// ---------------------------------------------------------------------------
// Lugares (edificios y espacios)
// ---------------------------------------------------------------------------

export type AdminPlaceRow = { id: string; name: string; kind: PlaceKind; official: boolean };

export type AdminPlaceDetail = {
  place: { id: string; name: string; kind: PlaceKind; description: string | null; official: boolean };
  /** Categorías activas, para el selector de la ficha. */
  categories: { id: string; name: string; tone: Tone; active: boolean }[];
  /** Categorías asignadas (activas o no). */
  assigned: { category_id: string }[];
  /** Información del lugar, lo más nuevo primero. */
  info: { id: number; body: string; status: ContributionStatus; active: boolean; created_at: string }[];
};

export const updatePlaceSchema = z.object({
  name: z.string().trim().min(1, "La ficha necesita nombre.").max(200, "El nombre puede tener hasta 200 caracteres."),
  kind: z.enum(PLACE_KINDS),
  description: z
    .string()
    .trim()
    .max(5000, "La descripción puede tener hasta 5000 caracteres.")
    .nullish()
    .transform((value) => value || null),
  official: z.boolean(),
  category_ids: z.array(z.string()).max(200).transform((ids) => [...new Set(ids)]),
});
export type UpdatePlaceInput = z.input<typeof updatePlaceSchema>;
