import { type CanActivate, type ExecutionContext, Injectable } from "@nestjs/common";

import { ApiException } from "../common/api-exception.js";
import { AccessTokenService } from "./access-token.js";
import type { AuthedRequest } from "./current-user.js";

function bearerToken(request: AuthedRequest): string | null {
  const header = request.headers.authorization;
  if (!header) return null;
  const [scheme, token] = header.split(" ");
  return scheme?.toLowerCase() === "bearer" && token ? token : null;
}

const expired = () => new ApiException(401, "unauthorized", "Tu sesión venció. Vuelve a iniciar sesión.");

/** Exige un access token válido. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly tokens: AccessTokenService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const token = bearerToken(request);
    if (!token) throw new ApiException(401, "unauthorized", "Inicia sesión para continuar.");
    const claims = await this.tokens.verify(token);
    if (!claims) throw expired();
    request.user = { id: claims.sub, role: claims.role };
    return true;
  }
}

/**
 * Sesión opcional: sin token sigue como anónimo, pero un token inválido o vencido responde 401
 * para que el cliente lo renueve en vez de recibir en silencio la vista sin sesión.
 */
@Injectable()
export class OptionalAuthGuard implements CanActivate {
  constructor(private readonly tokens: AccessTokenService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const token = bearerToken(request);
    if (!token) {
      request.user = null;
      return true;
    }
    const claims = await this.tokens.verify(token);
    if (!claims) throw expired();
    request.user = { id: claims.sub, role: claims.role };
    return true;
  }
}
