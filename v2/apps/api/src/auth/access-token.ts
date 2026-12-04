import type { UserRole } from "@rutas/contracts";
import { Inject, Injectable } from "@nestjs/common";
import { jwtVerify, SignJWT } from "jose";

import { ENV } from "../config/config.module.js";
import type { Env } from "../config/env.js";

const ISSUER = "rutas-univalle-api";
const AUDIENCE = "rutas-univalle";

export type AccessClaims = { sub: string; role: UserRole };

/** Access tokens JWT (HS256) de vida corta. El rol viaja en el token, pero las rutas admin lo releen de la base. */
@Injectable()
export class AccessTokenService {
  private readonly key: Uint8Array;

  constructor(@Inject(ENV) private readonly env: Env) {
    this.key = new TextEncoder().encode(env.JWT_SECRET);
  }

  get ttlSeconds() {
    return this.env.JWT_ACCESS_TTL_SECONDS;
  }

  sign(claims: AccessClaims): Promise<string> {
    return new SignJWT({ role: claims.role })
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setSubject(claims.sub)
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(`${this.env.JWT_ACCESS_TTL_SECONDS}s`)
      .sign(this.key);
  }

  /** Devuelve los claims o null si el token no es válido o venció. */
  async verify(token: string): Promise<AccessClaims | null> {
    try {
      const { payload } = await jwtVerify(token, this.key, {
        issuer: ISSUER,
        audience: AUDIENCE,
        algorithms: ["HS256"],
      });
      const role = payload.role === "admin" ? "admin" : "user";
      return typeof payload.sub === "string" ? { sub: payload.sub, role } : null;
    } catch {
      return null;
    }
  }
}
