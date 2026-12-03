import { Module } from "@nestjs/common";

import { AdminCategoriesController } from "./admin-categories.controller.js";
import { AdminPlacesController } from "./admin-places.controller.js";
import { AdminStatsController } from "./admin-stats.controller.js";
import { AdminGuard } from "./admin.guard.js";

/** Rutas /admin/*: solo cuentas con rol admin, que el panel usa desde su servidor. */
@Module({
  controllers: [AdminStatsController, AdminPlacesController, AdminCategoriesController],
  providers: [AdminGuard],
})
export class AdminModule {}
