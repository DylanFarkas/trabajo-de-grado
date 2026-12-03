import { randomUUID } from "node:crypto";

import type { AuthClient, AuthTokens, AuthUser, loginSchema, registerSchema } from "@rutas/contracts";
import { Inject, Injectable } from "@nestjs/common";
import { eq, sql } from "drizzle-orm";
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

  /** Access token nuevo y refresh token nuevo en la familia indicada (o en una familia nueva). */
  async issueSession(
    user: UserRow,
    client: AuthClient,
    userAgent: string | null,
    options: { familyId?: string; executor?: Executor } = {},
  ): Promise<AuthTokens> {
    const refreshToken = generateRefreshToken();
    const expiresAt = new Date(Date.now() + this.env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
    await (options.executor ?? this.db).insert(refreshTokens).values({
      userId: user.id,
      familyId: options.familyId ?? randomUUID(),
      tokenHash: hashRefreshToken(refreshToken),
      client,
      expiresAt,
      userAgent,
    });
    return {
      access_token: await this.accessTokens.sign({ sub: user.id, role: user.role }),
      refresh_token: refreshToken,
      expires_in: this.accessTokens.ttlSeconds,
      user: toAuthUser(user),
    };
  }
}
