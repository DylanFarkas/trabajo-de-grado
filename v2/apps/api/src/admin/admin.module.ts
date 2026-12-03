import { Module } from "@nestjs/common";

import { AdminStatsController } from "./admin-stats.controller.js";
import { AdminGuard } from "./admin.guard.js";

/** Rutas /admin/*: solo cuentas con rol admin, que el panel usa desde su servidor. */
@Module({
  controllers: [AdminStatsController],
  providers: [AdminGuard],
})
export class AdminModule {}
