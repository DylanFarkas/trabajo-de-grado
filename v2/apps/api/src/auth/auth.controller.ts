import { loginSchema, refreshTokenSchema, registerSchema } from "@rutas/contracts";
import { Body, Controller, Get, HttpCode, Post, Req, UseGuards } from "@nestjs/common";
import { SkipThrottle, ThrottlerGuard } from "@nestjs/throttler";
import type { FastifyRequest } from "fastify";
import type { z } from "zod";

import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { AuthGuard } from "./auth.guard.js";
import { AuthService } from "./auth.service.js";
import { CurrentUser, type RequestUser } from "./current-user.js";

export function userAgentOf(request: FastifyRequest): string | null {
  const value = request.headers["user-agent"];
  return typeof value === "string" ? value.slice(0, 300) : null;
}

@Controller("auth")
@UseGuards(ThrottlerGuard)
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post("register")
  @HttpCode(201)
  register(
    @Body(new ZodValidationPipe(registerSchema)) body: z.output<typeof registerSchema>,
    @Req() request: FastifyRequest,
  ) {
    return this.auth.register(body, userAgentOf(request));
  }

  @Post("login")
  @HttpCode(200)
  login(@Body(new ZodValidationPipe(loginSchema)) body: z.output<typeof loginSchema>, @Req() request: FastifyRequest) {
    return this.auth.login(body, userAgentOf(request));
  }

  @Post("refresh")
  @HttpCode(200)
  refresh(
    @Body(new ZodValidationPipe(refreshTokenSchema)) body: z.output<typeof refreshTokenSchema>,
    @Req() request: FastifyRequest,
  ) {
    return this.auth.refresh(body.refresh_token, userAgentOf(request));
  }

  @Post("logout")
  @HttpCode(204)
  async logout(@Body(new ZodValidationPipe(refreshTokenSchema)) body: z.output<typeof refreshTokenSchema>) {
    await this.auth.logout(body.refresh_token);
  }

  /** Sin límite: el admin lo consulta en cada página desde su servidor. */
  @Get("me")
  @SkipThrottle({ default: true, account: true })
  @UseGuards(AuthGuard)
  me(@CurrentUser() user: RequestUser) {
    return this.auth.me(user.id);
  }
}
