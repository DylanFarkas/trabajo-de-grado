import type { UserRole } from "@rutas/contracts";
import { createParamDecorator, type ExecutionContext } from "@nestjs/common";
import type { FastifyRequest } from "fastify";

/** Quién hace la petición, según su access token. */
export type RequestUser = { id: string; role: UserRole };

export type AuthedRequest = FastifyRequest & { user?: RequestUser | null };

/** Usuario autenticado del request (o null en rutas con auth opcional). */
export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  return context.switchToHttp().getRequest<AuthedRequest>().user ?? null;
});
