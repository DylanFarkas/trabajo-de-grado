import { reportClosureSchema, voteClosureSchema } from "@rutas/contracts";
import { Body, Controller, Get, HttpCode, Param, Post, Put, UseGuards } from "@nestjs/common";
import type { z } from "zod";

import { AuthGuard, OptionalAuthGuard } from "../auth/auth.guard.js";
import { CurrentUser, type RequestUser } from "../auth/current-user.js";
import { idParam } from "../common/params.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { ClosuresService } from "./closures.service.js";

@Controller("closures")
export class ClosuresController {
  constructor(private readonly closures: ClosuresService) {}

  /** Cierres vivos. Con un token vencido responde 401 para que la app lo renueve. */
  @Get("active")
  @UseGuards(OptionalAuthGuard)
  active(@CurrentUser() user: RequestUser | null) {
    return this.closures.active(user);
  }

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

  /** Vota "sigue cerrada" o "ya está abierta"; se puede cambiar el voto. */
  @Put(":id/vote")
  @UseGuards(AuthGuard)
  vote(
    @CurrentUser() user: RequestUser,
    @Param("id", idParam) id: number,
    @Body(new ZodValidationPipe(voteClosureSchema)) body: z.output<typeof voteClosureSchema>,
  ) {
    return this.closures.vote(user, id, {
      vote: body.vote,
      onSite: body.on_site,
      positionSource: body.position_source,
    });
  }
}

@Controller("me")
@UseGuards(AuthGuard)
export class MyClosuresController {
  constructor(private readonly closures: ClosuresService) {}

  @Get("closure-votes")
  votes(@CurrentUser() user: RequestUser) {
    return this.closures.myVotes(user.id);
  }

  @Get("closures")
  reports(@CurrentUser() user: RequestUser) {
    return this.closures.myReports(user.id);
  }
}
