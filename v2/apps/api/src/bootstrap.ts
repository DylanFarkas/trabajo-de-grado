import multipart from "@fastify/multipart";
import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import { WsAdapter } from "@nestjs/platform-ws";

import { MAX_BYTES } from "./routes/cloudinary.js";

/** Ajustes del app que comparten main.ts y los tests. */
export async function configureApp(app: NestFastifyApplication) {
  app.useWebSocketAdapter(new WsAdapter(app));
  // Miniaturas de recorridos: un archivo por petición, hasta 4 MB.
  await app.register(multipart, { limits: { fileSize: MAX_BYTES, files: 1, fields: 5 } });
  app.enableShutdownHooks();
}
