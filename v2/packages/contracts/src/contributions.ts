import { z } from "zod";

import {
  CONTRIBUTION_BODY_MAX,
  CONTRIBUTION_BODY_MIN,
  PLACE_ID_PATTERN,
  type ContributionStatus,
} from "./constants";

export const placeIdSchema = z.string().trim().regex(PLACE_ID_PATTERN, "Ese código de lugar no es válido.");

/** Texto de un aporte desde la app: de 10 a 2000 caracteres, como validaba el formulario de la v1. */
export const contributionBodySchema = z
  .string()
  .trim()
  .min(CONTRIBUTION_BODY_MIN, `Escribe al menos ${CONTRIBUTION_BODY_MIN} caracteres.`)
  .max(CONTRIBUTION_BODY_MAX, `El texto puede tener hasta ${CONTRIBUTION_BODY_MAX} caracteres.`);

export const createContributionSchema = z.object({
  place_id: placeIdSchema,
  body: contributionBodySchema,
});
export type CreateContributionInput = z.input<typeof createContributionSchema>;

export const updateContributionSchema = z.object({ body: contributionBodySchema });
export type UpdateContributionInput = z.input<typeof updateContributionSchema>;

/** Lo publicado de un lugar. Sin autor, revisor ni nota interna: solo el nombre visible. */
export type PublishedContribution = {
  id: number;
  body: string;
  author_name: string | null;
  created_at: string;
};

/** Aportes propios, en cualquier estado. */
export type MyContributionRow = {
  id: number;
  place_id: string;
  body: string;
  status: ContributionStatus;
  active: boolean;
  review_note: string | null;
  created_at: string;
  place: { name: string } | null;
};
