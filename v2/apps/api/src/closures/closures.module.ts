import { Module } from "@nestjs/common";

import { ClosuresController, MyClosuresController } from "./closures.controller.js";
import { ClosuresService } from "./closures.service.js";

@Module({
  controllers: [ClosuresController, MyClosuresController],
  providers: [ClosuresService],
  exports: [ClosuresService],
})
export class ClosuresModule {}
