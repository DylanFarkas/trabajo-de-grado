import { Module } from "@nestjs/common";

import { AdminCategoriesController } from "./admin-categories.controller.js";
import { AdminContributionsController } from "./admin-contributions.controller.js";
import { AdminPlacesController } from "./admin-places.controller.js";
import { AdminRouteImagesController } from "./admin-route-images.controller.js";
import { AdminRoutesController } from "./admin-routes.controller.js";
import { AdminStatsController } from "./admin-stats.controller.js";
import { AdminGuard } from "./admin.guard.js";

/** Rutas /admin/*: solo cuentas con rol admin, que el panel usa desde su servidor. */
@Module({
  controllers: [
    AdminStatsController,
    AdminPlacesController,
    AdminCategoriesController,
    AdminRoutesController,
    AdminRouteImagesController,
    AdminContributionsController,
  ],
  providers: [AdminGuard],
})
export class AdminModule {}
