import type { AdminStats } from "@rutas/contracts";
import { Controller, Get, Inject, UseGuards } from "@nestjs/common";
import { and, count, eq, gt, sql } from "drizzle-orm";

import type { Database } from "../database/client.js";
import { DB } from "../database/database.module.js";
import { contributions, roadClosures } from "../database/schema/index.js";
import { AdminGuard } from "./admin.guard.js";

@Controller("admin/stats")
@UseGuards(AdminGuard)
export class AdminStatsController {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Contadores de la portada del panel. */
  @Get()
  async stats(): Promise<AdminStats> {
    const [[pending], [disputed]] = await Promise.all([
      this.db.select({ value: count() }).from(contributions).where(eq(contributions.status, "pending")),
      this.db
        .select({ value: count() })
        .from(roadClosures)
        .where(
          and(eq(roadClosures.status, "confirmed"), gt(roadClosures.denyScore, 0), gt(roadClosures.expiresAt, sql`now()`)),
        ),
    ]);
    return { pending_contributions: pending?.value ?? 0, disputed_closures: disputed?.value ?? 0 };
  }
}
