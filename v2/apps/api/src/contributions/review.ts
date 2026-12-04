import type { ContributionStatus } from "@rutas/contracts";

/**
 * Revisión de un aporte (regla del trigger guard_contribution de la v1): al salir de `pending` o
 * cambiar de estado quedan revisor y fecha; si vuelve a `pending` se limpian; si el estado no
 * cambia, se conservan. La nota siempre se reemplaza.
 */
export function reviewPatch(
  current: { status: ContributionStatus; reviewerId: string | null; reviewedAt: Date | null },
  status: ContributionStatus,
  reviewNote: string | null,
  adminId: string,
  now: Date,
) {
  if (status === "pending") return { status, reviewNote, reviewerId: null, reviewedAt: null };
  if (status === current.status) {
    return { status, reviewNote, reviewerId: current.reviewerId ?? adminId, reviewedAt: current.reviewedAt ?? now };
  }
  return { status, reviewNote, reviewerId: adminId, reviewedAt: now };
}
