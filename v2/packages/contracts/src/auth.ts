import { z } from "zod";

import { AUTH_CLIENTS, FULL_NAME_MAX, PASSWORD_MAX, PASSWORD_MIN, type UserRole } from "./constants";

/** Correo normalizado: sin espacios y en minúsculas. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Revisa que el correo esté bien escrito."));

export const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN, `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres.`)
  .max(PASSWORD_MAX, `La contraseña puede tener hasta ${PASSWORD_MAX} caracteres.`);

const authClientSchema = z.enum(AUTH_CLIENTS).default("mobile");

export const registerSchema = z.object({
  email: emailSchema,
  password: newPasswordSchema,
  full_name: z
    .string()
    .trim()
    .max(FULL_NAME_MAX, `El nombre puede tener hasta ${FULL_NAME_MAX} caracteres.`)
    .nullish()
    .transform((value) => value || null),
  client: authClientSchema,
});
export type RegisterInput = z.input<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Escribe tu contraseña.").max(PASSWORD_MAX),
  client: authClientSchema,
});
export type LoginInput = z.input<typeof loginSchema>;

export const refreshTokenSchema = z.object({
  refresh_token: z.string().min(1).max(512),
});
export type RefreshTokenInput = z.input<typeof refreshTokenSchema>;

/** Perfil que ve la propia persona. Misma forma que la fila de `profiles` en la v1. */
export type AuthUser = {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  role: UserRole;
};

export type AuthTokens = {
  access_token: string;
  refresh_token: string;
  /** Segundos de vida del access token. */
  expires_in: number;
  user: AuthUser;
};
