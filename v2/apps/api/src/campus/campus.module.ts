import { Module } from "@nestjs/common";

import { CampusController } from "./campus.controller.js";

@Module({ controllers: [CampusController] })
export class CampusModule {}
