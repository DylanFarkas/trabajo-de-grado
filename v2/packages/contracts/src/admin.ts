import { z } from "zod";

import { CATEGORY_ID_PATTERN, PLACE_KINDS, TONES, type ContributionStatus, type PlaceKind, type Tone } from "./constants";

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

// ---------------------------------------------------------------------------
// Categorías
// ---------------------------------------------------------------------------

export type AdminCategoryRow = { id: string; name: string; tone: Tone; sort_order: number; active: boolean };

export type AdminCategoryDetail = {
  category: AdminCategoryRow & { description: string | null };
  /** Lugares con esta categoría, por nombre. */
  places: { id: string; name: string; kind: PlaceKind }[];
};

const categoryFields = {
  name: z.string().trim().min(1, "La categoría necesita nombre.").max(120, "El nombre puede tener hasta 120 caracteres."),
  description: z
    .string()
    .trim()
    .max(1000, "La descripción puede tener hasta 1000 caracteres.")
    .nullish()
    .transform((value) => value || null),
  tone: z.enum(TONES, "Elige un tono válido."),
  active: z.boolean(),
};

export const createCategorySchema = z.object({
  id: z.string().trim().regex(CATEGORY_ID_PATTERN, "El id va en minúsculas, números o guion bajo (comida)."),
  ...categoryFields,
});
export type CreateCategoryInput = z.input<typeof createCategorySchema>;

export const updateCategorySchema = z.object(categoryFields);
export type UpdateCategoryInput = z.input<typeof updateCategorySchema>;

export const moveCategorySchema = z.object({ direction: z.enum(["up", "down"]) });
export type MoveCategoryInput = z.input<typeof moveCategorySchema>;
