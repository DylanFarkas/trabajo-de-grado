import { streetRouteSchema } from "@rutas/contracts";
import { Body, Controller, HttpCode, Inject, Post, UseGuards } from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import type { z } from "zod";

import { ApiException } from "../common/api-exception.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { ENV } from "../config/config.module.js";
import type { Env } from "../config/env.js";
import { fetchStreetRoute, StreetRouteError } from "./street-route.js";

/** Tramos de calle para la ruta híbrida de la app. Sin sesión, como en la v1; con límite por IP. */
@Controller("directions")
@UseGuards(ThrottlerGuard)
@Throttle({ default: { limit: 120, ttl: 60_000 } })
export class DirectionsController {
  constructor(@Inject(ENV) private readonly env: Env) {}

  @Post("street")
  @HttpCode(200)
  async street(@Body(new ZodValidationPipe(streetRouteSchema)) body: z.output<typeof streetRouteSchema>) {
    try {
      return await fetchStreetRoute(body.origin, body.destination, body.profile, this.env.ORS_API_KEY);
    } catch (error) {
      if (error instanceof StreetRouteError) throw new ApiException(502, "street_route_failed", error.message);
      throw error;
    }
  }
}
