import { Logger, type OnModuleDestroy } from "@nestjs/common";
import { type OnGatewayConnection, WebSocketGateway, WebSocketServer } from "@nestjs/websockets";
import { type Server, type WebSocket, WebSocket as WS } from "ws";

/** Mensaje que reciben las apps. No trae datos del cierre: solo indica que hay que volver a leer. */
export type ClosuresChangedMessage = { event: "closures_changed"; data: { changed_at: string } };

type LiveSocket = WebSocket & { alive?: boolean };

const HEARTBEAT_MS = 30_000;

/**
 * Canal de solo lectura en /ws. Reemplaza el Broadcast privado `campus-closures` de Supabase:
 * los clientes no publican nada; el API avisa cuando cambia un cierre o sus tramos.
 */
@WebSocketGateway({ path: "/ws" })
export class ClosuresGateway implements OnGatewayConnection, OnModuleDestroy {
  @WebSocketServer() private server?: Server;
  private readonly logger = new Logger("ClosuresGateway");
  private heartbeat?: ReturnType<typeof setInterval>;

  handleConnection(socket: LiveSocket) {
    socket.alive = true;
    socket.on("pong", () => {
      socket.alive = true;
    });
    // Los mensajes entrantes se ignoran: el canal es de solo lectura.
    this.heartbeat ??= setInterval(() => this.sweep(), HEARTBEAT_MS);
  }

  broadcast(message: ClosuresChangedMessage) {
    if (!this.server) return;
    const payload = JSON.stringify(message);
    for (const client of this.server.clients) {
      if (client.readyState === WS.OPEN) client.send(payload);
    }
  }

  get connections() {
    return this.server?.clients.size ?? 0;
  }

  /** Cierra conexiones que no respondieron el último ping (teléfonos que perdieron la red). */
  private sweep() {
    for (const client of (this.server?.clients ?? new Set()) as Set<LiveSocket>) {
      if (client.alive === false) {
        client.terminate();
        continue;
      }
      client.alive = false;
      client.ping();
    }
  }

  onModuleDestroy() {
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.logger.debug("Gateway detenido.");
  }
}
