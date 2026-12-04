import { z } from "zod";

import {
  CLOSURE_ADMIN_MAX_HOURS,
  CLOSURE_CATEGORIES,
  CLOSURE_DESCRIPTION_MAX,
  CLOSURE_DESCRIPTION_MIN,
  CLOSURE_ESTIMATED_HOURS_MAX,
  CLOSURE_MAX_SEGMENTS,
  CLOSURE_NOTE_MAX,
  CLOSURE_RESOLUTIONS,
  CLOSURE_VOTES,
  POSITION_SOURCES,
  SEGMENT_KEY_PATTERN,
  type ClosureCategory,
  type ClosureSource,
  type ClosureStatus,
  type ClosureVote,
  type OpenClosureStatus,
} from "./constants";

export const segmentKeySchema = z.string().regex(SEGMENT_KEY_PATTERN, "Uno de los tramos no es válido.");

/** De 1 a 40 tramos, sin repetidos. */
export const segmentKeysSchema = z
  .array(segmentKeySchema)
  .transform((keys) => [...new Set(keys)])
  .pipe(
    z
      .array(z.string())
      .min(1, "Elige al menos un tramo.")
      .max(CLOSURE_MAX_SEGMENTS, `Un cierre admite hasta ${CLOSURE_MAX_SEGMENTS} tramos.`),
  );

const descriptionMessage = `Revisa la descripción: entre ${CLOSURE_DESCRIPTION_MIN} y ${CLOSURE_DESCRIPTION_MAX} caracteres.`;
export const closureDescriptionSchema = z
  .string()
  .trim()
  .min(CLOSURE_DESCRIPTION_MIN, descriptionMessage)
  .max(CLOSURE_DESCRIPTION_MAX, descriptionMessage);

/** Reporte comunitario desde la app. El estado inicial y el puntaje los decide el API. */
export const reportClosureSchema = z.object({
  segment_keys: segmentKeysSchema,
  category: z.enum(CLOSURE_CATEGORIES),
  description: closureDescriptionSchema,
  on_site: z.boolean().default(false),
  position_source: z.enum(POSITION_SOURCES).default("simulated"),
  estimated_hours: z
    .number()
    .int()
    .min(1)
    .max(CLOSURE_ESTIMATED_HOURS_MAX)
    .nullish()
    .transform((value) => value ?? null),
});
export type ReportClosureInput = z.input<typeof reportClosureSchema>;

export const voteClosureSchema = z.object({
  vote: z.enum(CLOSURE_VOTES),
  on_site: z.boolean().default(false),
  position_source: z.enum(POSITION_SOURCES).default("simulated"),
});
export type VoteClosureInput = z.input<typeof voteClosureSchema>;

export const closureDurationHoursSchema = z
  .number()
  .int("La duración debe ser un número entero de horas.")
  .min(1, "La duración mínima es 1 hora.")
  .max(CLOSURE_ADMIN_MAX_HOURS, "Un cierre dura como máximo 90 días.");

const closureNoteSchema = z
  .string()
  .trim()
  .max(CLOSURE_NOTE_MAX, `La nota puede tener hasta ${CLOSURE_NOTE_MAX} caracteres.`)
  .nullish()
  .transform((value) => value || null);

/** Cierre que crea el admin desde el panel: nace confirmado. */
export const adminCreateClosureSchema = z.object({
  segment_keys: segmentKeysSchema,
  category: z.enum(CLOSURE_CATEGORIES),
  description: closureDescriptionSchema,
  duration_hours: closureDurationHoursSchema,
});
export type AdminCreateClosureInput = z.input<typeof adminCreateClosureSchema>;

export const resolveClosureSchema = z.object({
  decision: z.enum(CLOSURE_RESOLUTIONS),
  review_note: closureNoteSchema,
});
export type ResolveClosureInput = z.input<typeof resolveClosureSchema>;

export const extendClosureSchema = z.object({ duration_hours: closureDurationHoursSchema });
export type ExtendClosureInput = z.input<typeof extendClosureSchema>;

/** Cierre vivo para el mapa. `mine` lo calcula el API; ya no se publica quién reportó. */
export type ActiveClosureRow = {
  id: number;
  source: ClosureSource;
  category: ClosureCategory;
  description: string;
  status: OpenClosureStatus;
  estimated_hours: number | null;
  confirm_score: number;
  deny_score: number;
  last_confirmed_at: string | null;
  expires_at: string;
  created_at: string;
  mine: boolean;
  closure_segments: { segment_key: string }[];
};

/** Reportes propios (comunitarios), en cualquier estado. */
export type MyClosureRow = {
  id: number;
  category: ClosureCategory;
  description: string;
  status: ClosureStatus;
  on_site_report: boolean;
  confirm_score: number;
  deny_score: number;
  review_note: string | null;
  expires_at: string;
  created_at: string;
  closure_segments: { segment_key: string }[];
};

export type MyClosureVoteRow = { closure_id: number; vote: ClosureVote };

export type ClosureVoteResult = { status: ClosureStatus; confirm_score: number; deny_score: number };

// ---------------------------------------------------------------------------
// Panel
// ---------------------------------------------------------------------------

type ClosurePerson = { full_name: string | null; email: string | null } | null;

export type AdminClosureRow = {
  id: number;
  source: ClosureSource;
  category: ClosureCategory;
  description: string;
  status: ClosureStatus;
  confirm_score: number;
  deny_score: number;
  created_at: string;
  expires_at: string;
  closure_segments: { segment_key: string }[];
  reporter: (NonNullable<ClosurePerson> & { reputation: number }) | null;
};

export type AdminClosureDetail = {
  closure: Omit<AdminClosureRow, "reporter"> & {
    on_site_report: boolean;
    position_source: string;
    estimated_hours: number | null;
    review_note: string | null;
    resolved_at: string | null;
    confirmed_at: string | null;
    last_confirmed_at: string | null;
    reporter: AdminClosureRow["reporter"];
    resolver: ClosurePerson;
  };
  votes: {
    vote: ClosureVote;
    on_site: boolean;
    position_source: string;
    updated_at: string;
    voter: ClosurePerson;
  }[];
};

/** Tramos ocupados por cierres vivos, para el mapa de "Cerrar tramos". */
export type BusyClosureRow = { id: number; status: ClosureStatus; closure_segments: { segment_key: string }[] };
