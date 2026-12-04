import { Global, Module } from "@nestjs/common";
import { ThrottlerModule } from "@nestjs/throttler";

import { ENV } from "../config/config.module.js";
import type { Env } from "../config/env.js";
import { AccessTokenService } from "./access-token.js";
import { authThrottlers } from "./auth-throttle.js";
import { AuthController } from "./auth.controller.js";
import { AuthGuard, OptionalAuthGuard } from "./auth.guard.js";
import { AuthService } from "./auth.service.js";

/** Global: cualquier controlador puede usar AuthGuard / OptionalAuthGuard sin importar el módulo. */
@Global()
@Module({
  imports: [ThrottlerModule.forRootAsync({ inject: [ENV], useFactory: (env: Env) => authThrottlers(env) })],
  controllers: [AuthController],
  providers: [AccessTokenService, AuthService, AuthGuard, OptionalAuthGuard],
  exports: [AccessTokenService, AuthService, AuthGuard, OptionalAuthGuard],
})
export class AuthModule {}
