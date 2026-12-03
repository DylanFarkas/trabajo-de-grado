import { Module } from "@nestjs/common";

import { ClosureExpiryService } from "./closure-expiry.service.js";
import { ClosuresController, MyClosuresController } from "./closures.controller.js";
import { ClosuresService } from "./closures.service.js";

@Module({
  controllers: [ClosuresController, MyClosuresController],
  providers: [ClosuresService, ClosureExpiryService],
  exports: [ClosuresService, ClosureExpiryService],
})
export class ClosuresModule {}
