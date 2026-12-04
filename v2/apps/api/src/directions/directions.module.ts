import { Module } from "@nestjs/common";

import { DirectionsController } from "./directions.controller.js";

@Module({ controllers: [DirectionsController] })
export class DirectionsModule {}
