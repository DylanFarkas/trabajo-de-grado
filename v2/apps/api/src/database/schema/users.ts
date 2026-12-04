import type { AuthClient, UserRole } from "@rutas/contracts";
import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { timestamps } from "./columns.js";

/** Cuentas de la app y del panel. Reemplaza a auth.users + profiles de la v1. */
export const users = pgTable(
  "users",
  {
    id: uuid().primaryKey().defaultRandom(),
    /** Se guarda en minúsculas y sin espacios. */
    email: text().notNull(),
    passwordHash: text().notNull(),
    fullName: text(),
    avatarUrl: text(),
    /** El rol admin solo se asigna con el CLI del API. */
    role: text().$type<UserRole>().notNull().default("user"),
    /** La ajusta el API al resolverse un cierre de vía. */
    reputation: integer().notNull().default(0),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("users_email_lower_idx").on(sql`lower(${t.email})`),
    check("users_email_check", sql`char_length(btrim(${t.email})) > 0`),
    check("users_role_check", sql`${t.role} in ('user', 'admin')`),
  ],
);

/**
 * Refresh tokens opacos. Solo se guarda su hash. Cada uso rota el token dentro de la misma familia;
 * reusar uno ya rotado (fuera de la ventana de gracia) revoca la familia completa.
 */
export const refreshTokens = pgTable(
  "refresh_tokens",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    familyId: uuid().notNull(),
    tokenHash: text().notNull().unique("refresh_tokens_token_hash_unique"),
    client: text().$type<AuthClient>().notNull(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    revokedAt: timestamp({ withTimezone: true }),
    replacedById: uuid().references((): AnyPgColumn => refreshTokens.id, { onDelete: "set null" }),
    userAgent: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("refresh_tokens_user_id_idx").on(t.userId),
    index("refresh_tokens_family_id_idx").on(t.familyId),
    check("refresh_tokens_client_check", sql`${t.client} in ('mobile', 'admin')`),
  ],
);
