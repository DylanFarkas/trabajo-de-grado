import { randomUUID } from "node:crypto";

import type { AuthClient, AuthTokens, AuthUser, loginSchema, registerSchema } from "@rutas/contracts";
import { Inject, Injectable } from "@nestjs/common";
import { and, eq, isNull, sql } from "drizzle-orm";
import type { z } from "zod";

import { ApiException } from "../common/api-exception.js";
import { pgErrorCode } from "../common/to-api-error.js";
import { ENV } from "../config/config.module.js";
import type { Env } from "../config/env.js";
import type { Database } from "../database/client.js";
import { DB } from "../database/database.module.js";
import { refreshTokens, users } from "../database/schema/index.js";
import { AccessTokenService } from "./access-token.js";
import { dummyPasswordHash, hashPassword, verifyPassword } from "./password.js";
import { generateRefreshToken, hashRefreshToken } from "./refresh-token.js";

type UserRow = typeof users.$inferSelect;
type Executor = Pick<Database, "insert">;
type RefreshRow = typeof refreshTokens.$inferSelect;

export function toAuthUser(user: UserRow): AuthUser {
  return {
    id: user.id,
    email: user.email,
    full_name: user.fullName,
    avatar_url: user.avatarUrl,
    role: user.role === "admin" ? "admin" : "user",
  };
}

const emailTaken = () =>
  new ApiException(409, "email_taken", "Ya existe una cuenta con este correo. Entra con tu contraseña.");
const invalidCredentials = () => new ApiException(401, "invalid_credentials", "Correo o contraseña incorrectos.");
const invalidRefresh = () =>
  new ApiException(401, "invalid_refresh_token", "Tu sesión venció. Vuelve a iniciar sesión.");

@Injectable()
export class AuthService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(ENV) private readonly env: Env,
    private readonly accessTokens: AccessTokenService,
  ) {}

  async findByEmail(email: string): Promise<UserRow | null> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${email.trim().toLowerCase()}`)
      .limit(1);
    return user ?? null;
  }

  /** Crea la cuenta y deja la sesión iniciada (no hay confirmación de correo, como en la v1). */
  async register(input: z.output<typeof registerSchema>, userAgent: string | null): Promise<AuthTokens> {
    if (await this.findByEmail(input.email)) throw emailTaken();
    const passwordHash = await hashPassword(input.password);
    let user: UserRow;
    try {
      [user] = (await this.db
        .insert(users)
        .values({ email: input.email, passwordHash, fullName: input.full_name })
        .returning()) as [UserRow];
    } catch (error) {
      if (pgErrorCode(error) === "23505") throw emailTaken();
      throw error;
    }
    return this.issueSession(user, input.client, userAgent);
  }

  async login(input: z.output<typeof loginSchema>, userAgent: string | null): Promise<AuthTokens> {
    const user = await this.findByEmail(input.email);
    // Sin cuenta igual se verifica contra un hash fijo: la respuesta tarda lo mismo.
    const valid = await verifyPassword(user?.passwordHash ?? (await dummyPasswordHash()), input.password);
    if (!user || !valid) throw invalidCredentials();
    return this.issueSession(user, input.client, userAgent);
  }

  async me(userId: string): Promise<AuthUser> {
    const [user] = await this.db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) throw new ApiException(401, "unauthorized", "Tu cuenta ya no existe. Vuelve a iniciar sesión.");
    return toAuthUser(user);
  }

  /**
   * Rota un refresh token: el usado queda revocado y apunta a su reemplazo, en la misma familia.
   * Reusar un token ya rotado revoca la familia entera (alguien lo copió), salvo dentro de la ventana
   * de gracia, que cubre dos peticiones en paralelo del mismo cliente.
   */
  async refresh(refreshToken: string, userAgent: string | null): Promise<AuthTokens> {
    const tokenHash = hashRefreshToken(refreshToken);
    const outcome = await this.db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(refreshTokens)
        .where(eq(refreshTokens.tokenHash, tokenHash))
        .for("update")
        .limit(1);
      if (!row) return { kind: "invalid" as const };

      const now = new Date();
      if (row.revokedAt) {
        const graceMs = this.env.REFRESH_REUSE_GRACE_SECONDS * 1000;
        const inGrace = row.replacedById !== null && now.getTime() - row.revokedAt.getTime() <= graceMs;
        if (!inGrace) {
          await this.revokeFamily(tx, row.familyId, now);
          return { kind: "reused" as const };
        }
      }
      if (row.expiresAt <= now) return { kind: "invalid" as const };

      const [user] = await tx.select().from(users).where(eq(users.id, row.userId)).limit(1);
      if (!user) return { kind: "invalid" as const };

      const next = await this.createRefreshToken(tx, user.id, row, userAgent);
      if (!row.revokedAt) {
        await tx
          .update(refreshTokens)
          .set({ revokedAt: now, replacedById: next.id })
          .where(eq(refreshTokens.id, row.id));
      }
      return { kind: "ok" as const, user, token: next.token };
    });

    // Los errores salen después del commit: la revocación de la familia tiene que quedar guardada.
    if (outcome.kind !== "ok") throw invalidRefresh();
    return this.tokensFor(outcome.user, outcome.token);
  }

  /** Cierra la sesión de ese dispositivo: revoca la familia del token. No falla si el token no existe. */
  async logout(refreshToken: string): Promise<void> {
    const [row] = await this.db
      .select({ familyId: refreshTokens.familyId })
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, hashRefreshToken(refreshToken)))
      .limit(1);
    if (row) await this.revokeFamily(this.db, row.familyId, new Date());
  }

  /** Access token nuevo y refresh token nuevo en una familia nueva. */
  async issueSession(
    user: UserRow,
    client: AuthClient,
    userAgent: string | null,
    executor: Executor = this.db,
  ): Promise<AuthTokens> {
    const { token } = await this.createRefreshToken(executor, user.id, { familyId: randomUUID(), client }, userAgent);
    return this.tokensFor(user, token);
  }

  private async tokensFor(user: UserRow, refreshToken: string): Promise<AuthTokens> {
    return {
      access_token: await this.accessTokens.sign({ sub: user.id, role: user.role }),
      refresh_token: refreshToken,
      expires_in: this.accessTokens.ttlSeconds,
      user: toAuthUser(user),
    };
  }

  private async createRefreshToken(
    executor: Executor,
    userId: string,
    family: Pick<RefreshRow, "familyId" | "client">,
    userAgent: string | null,
  ) {
    const token = generateRefreshToken();
    const expiresAt = new Date(Date.now() + this.env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
    const [inserted] = await executor
      .insert(refreshTokens)
      .values({
        userId,
        familyId: family.familyId,
        tokenHash: hashRefreshToken(token),
        client: family.client,
        expiresAt,
        userAgent,
      })
      .returning({ id: refreshTokens.id });
    return { token, id: inserted!.id };
  }

  private async revokeFamily(executor: Pick<Database, "update">, familyId: string, now: Date) {
    await executor
      .update(refreshTokens)
      .set({ revokedAt: now })
      .where(and(eq(refreshTokens.familyId, familyId), isNull(refreshTokens.revokedAt)));
  }
}
