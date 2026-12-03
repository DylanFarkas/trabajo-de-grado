import { Global, Module } from "@nestjs/common";

import { AccessTokenService } from "./access-token.js";
import { AuthController } from "./auth.controller.js";
import { AuthGuard, OptionalAuthGuard } from "./auth.guard.js";
import { AuthService } from "./auth.service.js";

/** Global: cualquier controlador puede usar AuthGuard / OptionalAuthGuard sin importar el módulo. */
@Global()
@Module({
  controllers: [AuthController],
  providers: [AccessTokenService, AuthService, AuthGuard, OptionalAuthGuard],
  exports: [AccessTokenService, AuthService, AuthGuard, OptionalAuthGuard],
})
export class AuthModule {}
