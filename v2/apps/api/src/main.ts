import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";

import { AppModule } from "./app.module.js";
import { configureApp } from "./bootstrap.js";
import { ENV } from "./config/config.module.js";
import { loadDotEnv, parseEnv, type Env } from "./config/env.js";

async function bootstrap() {
  loadDotEnv();
  const { TRUST_PROXY } = parseEnv();
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ trustProxy: TRUST_PROXY }),
  );
  await configureApp(app);

  const env = app.get<Env>(ENV);
  // 0.0.0.0: el teléfono llega al API por la IP de la red local.
  await app.listen(env.PORT, "0.0.0.0");
}

void bootstrap();
