import { Injectable, type OnModuleDestroy } from "@nestjs/common";

import { ClosuresGateway } from "./closures.gateway.js";

const COALESCE_MS = 250;

/**
 * Avisos de cambios en cierres. Se llaman después del commit; varios cambios seguidos
 * (por ejemplo, el job de vencimiento) salen como un solo mensaje.
 */
@Injectable()
export class ClosureEvents implements OnModuleDestroy {
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly gateway: ClosuresGateway) {}

  changed() {
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.gateway.broadcast({ event: "closures_changed", data: { changed_at: new Date().toISOString() } });
    }, COALESCE_MS);
  }

  onModuleDestroy() {
    if (this.timer) clearTimeout(this.timer);
  }
}
