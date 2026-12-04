import type { MyContributionRow, PublishedContribution } from "@rutas/contracts";

import { api, ApiError } from "@/api";

export const BODY_MAX = 2000;
export const BODY_MIN = 10;

export type ContributionStatus = "pending" | "approved" | "rejected";

export type PublishedInfo = {
  id: number;
  body: string;
  authorName: string | null;
  createdAt: string;
};

export type MyContribution = {
  id: number;
  placeId: string;
  placeName: string;
  body: string;
  status: ContributionStatus;
  active: boolean;
  reviewNote: string | null;
  createdAt: string;
};

type PublicRow = PublishedContribution;

type OwnRow = MyContributionRow;

export function formatDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });
}

/** Fecha corta de la ficha: 29/09/26, en hora de Colombia. */
export function formatShortDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Bogota",
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
  }).format(date);
}

/** El API ya responde en español; aquí solo se ajustan los casos que la v1 decía distinto. */
function friendlyError(error: unknown): Error {
  if (!(error instanceof ApiError)) return error instanceof Error ? error : new Error(String(error));
  if (error.status === 401) return new Error("No tienes permiso para hacer esto. Vuelve a iniciar sesión.");
  return new Error(error.message);
}

/** Información ya aprobada por un admin. Visible sin sesión. */
export async function fetchPublishedInfo(placeId: string): Promise<PublishedInfo[]> {
  let data: PublicRow[];
  try {
    data = await api<PublicRow[]>(`/places/${encodeURIComponent(placeId)}/contributions`);
  } catch (error) {
    throw friendlyError(error);
  }
  return (data ?? []).map((row) => ({
    id: row.id,
    body: row.body,
    authorName: row.author_name?.trim() || null,
    createdAt: row.created_at,
  }));
}

/** Todos los aportes del usuario, en cualquier estado. `userId` se conserva por compatibilidad: el API usa el token. */
export async function fetchMyContributions(_userId: string): Promise<MyContribution[]> {
  let data: OwnRow[];
  try {
    data = await api<OwnRow[]>("/me/contributions", { auth: "required" });
  } catch (error) {
    throw friendlyError(error);
  }
  return (data ?? []).map((row) => ({
    id: row.id,
    placeId: row.place_id,
    placeName: row.place?.name ?? row.place_id,
    body: row.body,
    status: row.status,
    active: row.active,
    reviewNote: row.review_note,
    createdAt: row.created_at,
  }));
}

export async function submitInfo(placeId: string, _userId: string, body: string) {
  try {
    await api("/contributions", { method: "POST", auth: "required", body: { place_id: placeId, body: body.trim() } });
  } catch (error) {
    throw friendlyError(error);
  }
}

export async function updateMyInfo(id: number, body: string) {
  try {
    await api(`/me/contributions/${id}`, { method: "PATCH", auth: "required", body: { body: body.trim() } });
  } catch (error) {
    throw friendlyError(error);
  }
}

export async function deleteMyInfo(id: number) {
  try {
    await api(`/me/contributions/${id}`, { method: "DELETE", auth: "required" });
  } catch (error) {
    throw friendlyError(error);
  }
}
