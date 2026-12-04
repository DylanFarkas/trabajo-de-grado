/**
 * Reglas de vías cerradas como funciones puras. Son la traducción de los triggers de la v1
 * (guard_road_closure, recalc_road_closure, settle_closure_reputation y expire_road_closures,
 * migraciones 20261020014700 y 20261020020532). Reciben la hora de la transacción en `now`.
 */
import {
  CLOSURE_ADMIN_MAX_HOURS,
  CLOSURE_CONFIRM_NET,
  CLOSURE_KEEP_CONFIRMED_NET,
  CLOSURE_MAX_DAILY_PER_USER,
  CLOSURE_MAX_OPEN_PER_USER,
  CLOSURE_OPEN_STATUSES,
  CLOSURE_PROVISIONAL_NET,
  CLOSURE_REOPEN_DENY,
  CLOSURE_RESOLUTIONS,
  CLOSURE_WEIGHT_ON_SITE,
  CLOSURE_WEIGHT_REMOTE,
  CLOSURE_WINDOW_HOURS,
  REPUTATION_CONFIRMED_AUTHOR,
  REPUTATION_CONFIRMED_WITNESS,
  REPUTATION_REJECTED_AUTHOR,
  REPUTATION_UNSUPPORTED_AUTHOR,
  type ClosureResolution,
  type ClosureSource,
  type ClosureStatus,
  type ClosureVote,
  type OpenClosureStatus,
} from "@rutas/contracts";

import { ApiException } from "../../common/api-exception.js";

const HOUR_MS = 60 * 60 * 1000;

/** Lo que las reglas necesitan de una fila de road_closures. */
export type ClosureState = {
  reportedBy: string;
  source: ClosureSource;
  status: ClosureStatus;
  onSiteReport: boolean;
  confirmScore: number;
  denyScore: number;
  confirmedAt: Date | null;
  lastConfirmedAt: Date | null;
  resolvedBy: string | null;
  resolvedAt: Date | null;
  expiresAt: Date;
};

export type VoteState = { voterId: string; vote: ClosureVote; onSite: boolean };

export type ClosurePatch = Partial<
  Pick<
    ClosureState,
    "status" | "confirmScore" | "denyScore" | "confirmedAt" | "lastConfirmedAt" | "resolvedBy" | "resolvedAt" | "expiresAt"
  >
> & { reviewNote?: string | null };

export function isOpen(status: ClosureStatus): status is OpenClosureStatus {
  return (CLOSURE_OPEN_STATUSES as readonly string[]).includes(status);
}

/** Abierto y sin vencer a esta hora. */
export function isLive(closure: Pick<ClosureState, "status" | "expiresAt">, now: Date) {
  return isOpen(closure.status) && closure.expiresAt > now;
}

export function closureWindowMs(status: ClosureStatus): number {
  return isOpen(status) ? CLOSURE_WINDOW_HOURS[status] * HOUR_MS : 0;
}

export function weight(onSite: boolean) {
  return onSite ? CLOSURE_WEIGHT_ON_SITE : CLOSURE_WEIGHT_REMOTE;
}

// ---------------------------------------------------------------------------
// Errores (mismos códigos y textos que los triggers de la v1)
// ---------------------------------------------------------------------------

export const closureResolved = () => new ApiException(409, "closure_resolved", "Este cierre ya terminó.");
export const closureNotFound = () => new ApiException(404, "closure_not_found", "Este cierre ya no existe.");

// ---------------------------------------------------------------------------
// Alta
// ---------------------------------------------------------------------------

/** Límites por persona para reportes comunitarios. El admin no tiene límite. */
export function checkReportLimits(openCount: number, dailyCount: number) {
  if (openCount >= CLOSURE_MAX_OPEN_PER_USER) {
    throw new ApiException(
      429,
      "closure_limit",
      `Tienes ${CLOSURE_MAX_OPEN_PER_USER} reportes activos. Espera a que se resuelvan.`,
    );
  }
  if (dailyCount >= CLOSURE_MAX_DAILY_PER_USER) {
    throw new ApiException(429, "closure_limit", `Llegaste al límite de ${CLOSURE_MAX_DAILY_PER_USER} reportes por día.`);
  }
}

/**
 * Estado inicial de un reporte comunitario: en el sitio nace provisional con 2 puntos (ya penaliza
 * rutas); a distancia, candidato con 1 punto (no cambia rutas).
 */
export function initialCommunityState(onSite: boolean, now: Date) {
  const status: OpenClosureStatus = onSite ? "provisional" : "candidate";
  return {
    source: "community" as const,
    status,
    confirmScore: weight(onSite),
    denyScore: 0,
    confirmedAt: null,
    lastConfirmedAt: now,
    expiresAt: new Date(now.getTime() + closureWindowMs(status)),
  };
}

/** Una fecha de fin elegida por el admin: futura y a máximo 90 días. */
export function validateAdminExpiry(expiresAt: Date, now: Date) {
  if (expiresAt <= now) {
    throw new ApiException(400, "closure_expiry", "El cierre necesita una fecha de fin futura.");
  }
  if (expiresAt.getTime() > now.getTime() + CLOSURE_ADMIN_MAX_HOURS * HOUR_MS) {
    throw new ApiException(400, "closure_expiry", "Un cierre dura como máximo 90 días.");
  }
}

/** Un cierre del admin nace confirmado y dura lo que el admin eligió. */
export function initialAdminState(durationHours: number, now: Date) {
  const expiresAt = new Date(now.getTime() + durationHours * HOUR_MS);
  validateAdminExpiry(expiresAt, now);
  return {
    source: "admin" as const,
    status: "confirmed" as const,
    confirmScore: 0,
    denyScore: 0,
    confirmedAt: now,
    lastConfirmedAt: now,
    expiresAt,
  };
}

// ---------------------------------------------------------------------------
// Votos
// ---------------------------------------------------------------------------

/** No se vota el propio reporte ni un cierre que ya terminó. */
export function checkCanVote(closure: ClosureState, voterId: string, now: Date) {
  if (closure.reportedBy === voterId) {
    throw new ApiException(403, "closure_own_vote", "No puedes validar tu propio reporte.");
  }
  if (!isLive(closure, now)) throw closureResolved();
}

/**
 * Puntaje de un cierre. El autor de un reporte comunitario cuenta como un voto de "sigue cerrada".
 * Hay testigo si alguien (o el reporte) lo vio en el sitio.
 */
export function tallyVotes(closure: ClosureState, votes: readonly VoteState[]) {
  let confirm = 0;
  let deny = 0;
  let witness = closure.onSiteReport;
  for (const vote of votes) {
    if (vote.vote === "still_closed") {
      confirm += weight(vote.onSite);
      witness ||= vote.onSite;
    } else {
      deny += weight(vote.onSite);
    }
  }
  if (closure.source === "community") confirm += weight(closure.onSiteReport);
  return { confirm, deny, witness, net: confirm - deny };
}

/** Siguiente estado tras un voto, en el mismo orden de reglas que recalc_road_closure. */
export function nextStatus(closure: ClosureState, tally: ReturnType<typeof tallyVotes>): ClosureStatus {
  if (closure.source === "admin") return closure.status;
  if (tally.deny >= CLOSURE_REOPEN_DENY && tally.deny >= tally.confirm) return "reopened";
  // Un reporte que un admin confirmó a mano no baja por puntaje: solo lo reabren los votos en contra.
  if (closure.status === "confirmed" && closure.resolvedBy !== null) return "confirmed";
  if (tally.net >= CLOSURE_CONFIRM_NET || (closure.status === "confirmed" && tally.net >= CLOSURE_KEEP_CONFIRMED_NET)) {
    return "confirmed";
  }
  if (tally.witness && tally.net >= CLOSURE_PROVISIONAL_NET) return "provisional";
  return "candidate";
}

/**
 * Recalcula puntaje, estado y fechas después de un voto. `extend` es true si el voto fue
 * "sigue cerrada": renueva la última confirmación y la ventana de vida, que nunca retrocede.
 * Devuelve null si el cierre ya no está abierto.
 */
export function recalc(closure: ClosureState, votes: readonly VoteState[], extend: boolean, now: Date): ClosurePatch | null {
  if (!isOpen(closure.status)) return null;
  const tally = tallyVotes(closure, votes);
  const status = nextStatus(closure, tally);

  let expiresAt = closure.expiresAt;
  if (closure.source === "community" && isOpen(status) && (extend || status !== closure.status)) {
    const renewed = now.getTime() + closureWindowMs(status);
    if (renewed > expiresAt.getTime()) expiresAt = new Date(renewed);
  }

  return {
    status,
    confirmScore: tally.confirm,
    denyScore: tally.deny,
    confirmedAt: status === "confirmed" ? (closure.confirmedAt ?? now) : closure.confirmedAt,
    lastConfirmedAt: extend ? now : closure.lastConfirmedAt,
    resolvedAt: status === "reopened" ? now : closure.resolvedAt,
    expiresAt,
  };
}

// ---------------------------------------------------------------------------
// Acciones del admin
// ---------------------------------------------------------------------------

/**
 * Confirmar, rechazar o reabrir (terminar) un cierre. La nota siempre se guarda. Un cierre que ya
 * terminó solo admite cambiar la nota.
 */
export function applyAdminResolution(
  closure: ClosureState,
  decision: ClosureResolution,
  note: string | null,
  adminId: string,
  now: Date,
): ClosurePatch {
  if (!(CLOSURE_RESOLUTIONS as readonly string[]).includes(decision)) {
    throw new ApiException(409, "closure_transition", "Solo se puede confirmar, rechazar o reabrir.");
  }
  const patch: ClosurePatch = { reviewNote: note };
  if (decision === closure.status) return patch;
  if (!isOpen(closure.status)) throw closureResolved();

  patch.status = decision;
  patch.resolvedBy = adminId;
  patch.resolvedAt = now;
  if (decision === "confirmed") {
    patch.confirmedAt = closure.confirmedAt ?? now;
    patch.lastConfirmedAt = now;
    const renewed = now.getTime() + closureWindowMs("confirmed");
    patch.expiresAt = renewed > closure.expiresAt.getTime() ? new Date(renewed) : closure.expiresAt;
  }
  return patch;
}

/** Nueva fecha de fin desde ahora (puede acortar el cierre, como en la v1). */
export function applyAdminExtension(closure: ClosureState, hours: number, now: Date): ClosurePatch {
  if (!isOpen(closure.status)) throw closureResolved();
  const expiresAt = new Date(now.getTime() + hours * HOUR_MS);
  validateAdminExpiry(expiresAt, now);
  return { expiresAt };
}

// ---------------------------------------------------------------------------
// Reputación
// ---------------------------------------------------------------------------

/**
 * Ajustes de reputación cuando un cierre comunitario cambia de estado (settle_closure_reputation):
 *   +2 al autor y +1 a cada testigo en el sitio cuando se confirma por primera vez;
 *   −5 al autor si un admin lo rechaza;
 *   −2 al autor si los votantes lo reabren sin que se haya confirmado nunca;
 *   −2 al autor si vence sin confirmarse y sin que nadie lo viera en el sitio.
 */
export function reputationDeltas(
  before: Pick<ClosureState, "status" | "confirmedAt">,
  after: Pick<ClosureState, "reportedBy" | "source" | "status" | "confirmedAt" | "resolvedBy" | "onSiteReport">,
  votes: readonly VoteState[],
): Map<string, number> {
  const deltas = new Map<string, number>();
  const add = (userId: string, delta: number) => deltas.set(userId, (deltas.get(userId) ?? 0) + delta);
  if (after.source !== "community" || before.status === after.status) return deltas;

  const onSiteWitnesses = votes.filter((vote) => vote.vote === "still_closed" && vote.onSite);

  if (after.status === "confirmed" && before.confirmedAt === null) {
    add(after.reportedBy, REPUTATION_CONFIRMED_AUTHOR);
    for (const vote of onSiteWitnesses) add(vote.voterId, REPUTATION_CONFIRMED_WITNESS);
  } else if (after.status === "rejected") {
    add(after.reportedBy, REPUTATION_REJECTED_AUTHOR);
  } else if (after.status === "reopened" && after.confirmedAt === null && after.resolvedBy === null) {
    add(after.reportedBy, REPUTATION_UNSUPPORTED_AUTHOR);
  } else if (
    after.status === "expired" &&
    after.confirmedAt === null &&
    !after.onSiteReport &&
    onSiteWitnesses.length === 0
  ) {
    add(after.reportedBy, REPUTATION_UNSUPPORTED_AUTHOR);
  }
  return deltas;
}
