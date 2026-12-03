import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";

import { AppModule } from "./app.module.js";

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter());
  app.enableShutdownHooks();

  const port = Number(process.env.PORT ?? 4000);
  // 0.0.0.0: el teléfono llega al API por la IP de la red local.
  await app.listen(port, "0.0.0.0");
}

void bootstrap();
