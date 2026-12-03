import { reportClosureSchema } from "@rutas/contracts";
import { Body, Controller, HttpCode, Post, UseGuards } from "@nestjs/common";
import type { z } from "zod";

import { AuthGuard } from "../auth/auth.guard.js";
import { CurrentUser, type RequestUser } from "../auth/current-user.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { ClosuresService } from "./closures.service.js";

@Controller("closures")
export class ClosuresController {
  constructor(private readonly closures: ClosuresService) {}

  /** Reporte comunitario. Nace provisional si se hizo en el sitio, candidato si no. */
  @Post()
  @HttpCode(201)
  @UseGuards(AuthGuard)
  report(
    @CurrentUser() user: RequestUser,
    @Body(new ZodValidationPipe(reportClosureSchema)) body: z.output<typeof reportClosureSchema>,
  ) {
    return this.closures.create(user, {
      source: "community",
      segmentKeys: body.segment_keys,
      category: body.category,
      description: body.description,
      onSite: body.on_site,
      positionSource: body.position_source,
      estimatedHours: body.estimated_hours,
    });
  }
}
