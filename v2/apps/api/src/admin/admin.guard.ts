import { type CanActivate, type ExecutionContext, Inject, Injectable } from "@nestjs/common";
import { eq } from "drizzle-orm";

import { AuthGuard } from "../auth/auth.guard.js";
import type { AuthedRequest } from "../auth/current-user.js";
import { ApiException } from "../common/api-exception.js";
import type { Database } from "../database/client.js";
import { DB } from "../database/database.module.js";
import { users } from "../database/schema/index.js";

/**
 * Exige sesión y rol admin. El rol se relee de la base en cada petición (como is_admin() en la v1):
 * quitarle el rol a alguien surte efecto de inmediato, sin esperar a que venza su token.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(
    private readonly auth: AuthGuard,
    @Inject(DB) private readonly db: Database,
  ) {}

  async canActivate(context: ExecutionContext) {
    await this.auth.canActivate(context);
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const [user] = await this.db
      .select({ role: users.role })
      .from(users)
      .where(eq(users.id, request.user!.id))
      .limit(1);
    if (user?.role !== "admin") {
      throw new ApiException(403, "forbidden", "Solo un admin puede cambiar el catálogo.");
    }
    request.user = { id: request.user!.id, role: "admin" };
    return true;
  }
}
