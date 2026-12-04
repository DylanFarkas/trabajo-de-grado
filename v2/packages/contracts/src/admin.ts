import { z } from "zod";

import {
  CATEGORY_ID_PATTERN,
  CONTRIBUTION_BODY_MAX,
  CONTRIBUTION_NOTE_MAX,
  CONTRIBUTION_STATUSES,
  PLACE_ID_PATTERN,
  PLACE_KINDS,
  ROUTE_MIN_PUBLISHED_STOPS,
  TONES,
  type ContributionStatus,
  type PlaceKind,
  type Tone,
} from "./constants";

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

// ---------------------------------------------------------------------------
// Recorridos
// ---------------------------------------------------------------------------

export type AdminRouteRow = {
  id: number;
  name: string;
  image_url: string | null;
  published: boolean;
  route_stops: { place_id: string }[];
};

export type AdminRouteDetail = {
  id: number;
  name: string;
  description: string | null;
  image_url: string | null;
  published: boolean;
  route_stops: { place_id: string; position: number }[];
};

/** Recorrido con sus paradas en orden. Publicar exige al menos dos lugares distintos. */
export const saveRouteSchema = z
  .object({
    name: z.string().trim().min(1, "La ruta necesita un nombre.").max(200, "El nombre puede tener hasta 200 caracteres."),
    description: z
      .string()
      .trim()
      .max(2000, "La descripción puede tener hasta 2000 caracteres.")
      .nullish()
      .transform((value) => value || null),
    published: z.boolean(),
    place_ids: z
      .array(z.string().regex(PLACE_ID_PATTERN, "Una de las paradas no es válida."))
      .max(100)
      .transform((ids) => [...new Set(ids)]),
  })
  .refine((route) => !route.published || route.place_ids.length >= ROUTE_MIN_PUBLISHED_STOPS, {
    message: "Para publicar hacen falta al menos dos sitios distintos.",
    path: ["place_ids"],
  });
export type SaveRouteInput = z.input<typeof saveRouteSchema>;

// ---------------------------------------------------------------------------
// Información (contributions) desde el panel
// ---------------------------------------------------------------------------

type Person = { full_name: string | null; email: string | null } | null;

export type AdminContributionRow = {
  id: number;
  place_id: string;
  body: string;
  status: ContributionStatus;
  active: boolean;
  created_at: string;
  place: { name: string } | null;
  author: Person;
};

export type AdminContributionDetail = AdminContributionRow & {
  review_note: string | null;
  reviewed_at: string | null;
  reviewer: Person;
};

/** El admin escribe sin el mínimo de 10 caracteres de la app, como en la v1. */
export const adminContributionBodySchema = z
  .string()
  .trim()
  .min(1, "La información necesita un texto.")
  .max(CONTRIBUTION_BODY_MAX, `El texto admite hasta ${CONTRIBUTION_BODY_MAX} caracteres.`);

export const adminCreateContributionSchema = z.object({
  place_id: z.string().trim().regex(PLACE_ID_PATTERN, "Elige el espacio de esta información."),
  body: adminContributionBodySchema,
});

export const adminUpdateContributionSchema = z.object({ body: adminContributionBodySchema });

export const contributionActiveSchema = z.object({ active: z.boolean() });

export const reviewContributionSchema = z.object({
  status: z.enum(CONTRIBUTION_STATUSES),
  review_note: z
    .string()
    .trim()
    .max(CONTRIBUTION_NOTE_MAX, `La nota admite hasta ${CONTRIBUTION_NOTE_MAX} caracteres.`)
    .nullish()
    .transform((value) => value || null),
});
export type ReviewContributionInput = z.input<typeof reviewContributionSchema>;
