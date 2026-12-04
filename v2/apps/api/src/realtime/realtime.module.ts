import { Global, Module } from "@nestjs/common";

import { ClosureEvents } from "./closure-events.js";
import { ClosuresGateway } from "./closures.gateway.js";

@Global()
@Module({
  providers: [ClosuresGateway, ClosureEvents],
  exports: [ClosureEvents, ClosuresGateway],
})
export class RealtimeModule {}
