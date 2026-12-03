import { Global, Module } from "@nestjs/common";

import { parseEnv } from "./env.js";

/** Token de inyección de la configuración validada. */
export const ENV = Symbol("ENV");

@Global()
@Module({
  providers: [{ provide: ENV, useFactory: () => parseEnv() }],
  exports: [ENV],
})
export class ConfigModule {}
