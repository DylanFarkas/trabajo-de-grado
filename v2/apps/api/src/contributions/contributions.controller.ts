import { createContributionSchema, placeIdSchema, updateContributionSchema } from "@rutas/contracts";
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, UseGuards } from "@nestjs/common";
import type { z } from "zod";

import { AuthGuard } from "../auth/auth.guard.js";
import { CurrentUser, type RequestUser } from "../auth/current-user.js";
import { idParam } from "../common/params.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { ContributionsService } from "./contributions.service.js";

@Controller()
export class ContributionsController {
  constructor(private readonly contributions: ContributionsService) {}

  @Get("places/:placeId/contributions")
  published(@Param("placeId", new ZodValidationPipe(placeIdSchema)) placeId: string) {
    return this.contributions.published(placeId);
  }

  @Post("contributions")
  @HttpCode(201)
  @UseGuards(AuthGuard)
  create(
    @CurrentUser() user: RequestUser,
    @Body(new ZodValidationPipe(createContributionSchema)) body: z.output<typeof createContributionSchema>,
  ) {
    return this.contributions.create(user.id, body);
  }

  @Get("me/contributions")
  @UseGuards(AuthGuard)
  mine(@CurrentUser() user: RequestUser) {
    return this.contributions.mine(user.id);
  }

  @Patch("me/contributions/:id")
  @UseGuards(AuthGuard)
  update(
    @CurrentUser() user: RequestUser,
    @Param("id", idParam) id: number,
    @Body(new ZodValidationPipe(updateContributionSchema)) body: z.output<typeof updateContributionSchema>,
  ) {
    return this.contributions.updateOwn(user.id, id, body.body);
  }

  @Delete("me/contributions/:id")
  @UseGuards(AuthGuard)
  remove(@CurrentUser() user: RequestUser, @Param("id", idParam) id: number) {
    return this.contributions.deleteOwn(user.id, id);
  }
}
