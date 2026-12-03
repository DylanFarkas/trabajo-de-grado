/** Portada del panel. */
export type AdminStats = {
  /** Aportes esperando revisión. */
  pending_contributions: number;
  /** Cierres confirmados y vigentes con votos de "ya está abierta". */
  disputed_closures: number;
};
