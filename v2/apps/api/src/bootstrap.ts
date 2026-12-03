import type { INestApplication } from "@nestjs/common";
import { WsAdapter } from "@nestjs/platform-ws";

/** Ajustes del app que comparten main.ts y los tests. */
export function configureApp(app: INestApplication) {
  app.useWebSocketAdapter(new WsAdapter(app));
  app.enableShutdownHooks();
}
