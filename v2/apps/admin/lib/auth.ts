import "server-only";

import type { AuthUser } from "@rutas/contracts";
import { redirect } from "next/navigation";
import { cache } from "react";

import { api, ApiError } from "@/lib/api";
import { readAccessToken } from "@/lib/session";

export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  role: "user" | "admin";
};

/**
 * Perfil de la sesión según el API. Una sola llamada por request aunque lo pidan el layout,
 * el shell y las acciones (React `cache`).
 */
export const getSessionProfile = cache(async (): Promise<Profile | null> => {
  if (!(await readAccessToken())) return null;
  try {
    const user = await api<AuthUser>("/auth/me");
    return { id: user.id, email: user.email, full_name: user.full_name, role: user.role };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
});

export async function requireAdmin() {
  const profile = await getSessionProfile();
  if (!profile || profile.role !== "admin") redirect("/");
  return profile;
}
