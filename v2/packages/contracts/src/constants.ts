/**
 * Valores del dominio. Son los mismos que validaban los CHECK, triggers y formularios de la v1;
 * aquí viven una sola vez para el API, el admin y la app.
 */

// ---------------------------------------------------------------------------
// Catálogo
// ---------------------------------------------------------------------------

export const TONES = ["food", "sport", "library", "culture", "academic"] as const;
export type Tone = (typeof TONES)[number];

export const PLACE_KINDS = ["building", "space"] as const;
export type PlaceKind = (typeof PLACE_KINDS)[number];

/** `places.id`: código del GeoJSON (B13, p9, p-b13). */
export const PLACE_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
/** `categories.id`: minúsculas, números y guion bajo. */
export const CATEGORY_ID_PATTERN = /^[a-z0-9_]+$/;

/** Un recorrido publicado necesita al menos dos lugares distintos. */
export const ROUTE_MIN_PUBLISHED_STOPS = 2;

// ---------------------------------------------------------------------------
// Usuarios
// ---------------------------------------------------------------------------

export const USER_ROLES = ["user", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const PASSWORD_MIN = 6;
export const PASSWORD_MAX = 128;
export const FULL_NAME_MAX = 120;

export const AUTH_CLIENTS = ["mobile", "admin"] as const;
export type AuthClient = (typeof AUTH_CLIENTS)[number];

// ---------------------------------------------------------------------------
// Información aportada (contributions)
// ---------------------------------------------------------------------------

export const CONTRIBUTION_STATUSES = ["pending", "approved", "rejected"] as const;
export type ContributionStatus = (typeof CONTRIBUTION_STATUSES)[number];

export const CONTRIBUTION_BODY_MIN = 10;
export const CONTRIBUTION_BODY_MAX = 2000;
export const CONTRIBUTION_TITLE_MAX = 120;
export const CONTRIBUTION_NOTE_MAX = 500;

// ---------------------------------------------------------------------------
// Vías cerradas
// ---------------------------------------------------------------------------

export const CLOSURE_STATUSES = [
  "candidate",
  "provisional",
  "confirmed",
  "expired",
  "reopened",
  "rejected",
] as const;
export type ClosureStatus = (typeof CLOSURE_STATUSES)[number];

export const CLOSURE_OPEN_STATUSES = ["candidate", "provisional", "confirmed"] as const;
export type OpenClosureStatus = (typeof CLOSURE_OPEN_STATUSES)[number];

/** Lo que el público sin sesión puede ver: reportado en el sitio o confirmado. */
export const CLOSURE_PUBLIC_STATUSES = ["provisional", "confirmed"] as const;

/** Decisiones de un admin sobre un cierre abierto. */
export const CLOSURE_RESOLUTIONS = ["confirmed", "rejected", "reopened"] as const;
export type ClosureResolution = (typeof CLOSURE_RESOLUTIONS)[number];

export const CLOSURE_SOURCES = ["community", "admin"] as const;
export type ClosureSource = (typeof CLOSURE_SOURCES)[number];

export const CLOSURE_CATEGORIES = ["obra", "evento", "inundacion", "dano", "otro"] as const;
export type ClosureCategory = (typeof CLOSURE_CATEGORIES)[number];

export const CLOSURE_VOTES = ["still_closed", "now_open"] as const;
export type ClosureVote = (typeof CLOSURE_VOTES)[number];

export const POSITION_SOURCES = ["simulated", "gps"] as const;
export type PositionSource = (typeof POSITION_SOURCES)[number];

/** Clave de tramo: `osm:<id_segmento>` (aristas_red.json) o `pasillo:<id_pasillo>` (pasillos.json). */
export const SEGMENT_KEY_PATTERN = /^(osm|pasillo):[0-9]+$/;

export const CLOSURE_DESCRIPTION_MIN = 10;
export const CLOSURE_DESCRIPTION_MAX = 500;
export const CLOSURE_NOTE_MAX = 500;
export const CLOSURE_MAX_SEGMENTS = 40;
/** Horas estimadas que puede indicar quien reporta. */
export const CLOSURE_ESTIMATED_HOURS_MAX = 720;
/** Un cierre del admin dura como máximo 90 días. */
export const CLOSURE_ADMIN_MAX_HOURS = 90 * 24;

/** Vida de un cierre comunitario según su estado. Cada "sigue cerrada" la renueva desde ahora. */
export const CLOSURE_WINDOW_HOURS: Record<OpenClosureStatus, number> = {
  candidate: 2,
  provisional: 4,
  confirmed: 12,
};

/** Límites por persona para reportes comunitarios. */
export const CLOSURE_MAX_OPEN_PER_USER = 3;
export const CLOSURE_MAX_DAILY_PER_USER = 5;

/** Peso de un reporte o voto: doble si se hizo en el sitio. */
export const CLOSURE_WEIGHT_ON_SITE = 2;
export const CLOSURE_WEIGHT_REMOTE = 1;

/** Umbrales del puntaje neto (a favor − en contra). */
export const CLOSURE_CONFIRM_NET = 6;
export const CLOSURE_KEEP_CONFIRMED_NET = 4;
export const CLOSURE_PROVISIONAL_NET = 2;
/** Votos en contra que reabren un cierre si igualan o superan a los de a favor. */
export const CLOSURE_REOPEN_DENY = 4;

/** Ajustes de reputación al resolverse un cierre comunitario. */
export const REPUTATION_CONFIRMED_AUTHOR = 2;
export const REPUTATION_CONFIRMED_WITNESS = 1;
export const REPUTATION_REJECTED_AUTHOR = -5;
export const REPUTATION_UNSUPPORTED_AUTHOR = -2;
