import "./common/zod-locale.js";

import { Module } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";
import { ScheduleModule } from "@nestjs/schedule";

import { AdminModule } from "./admin/admin.module.js";
import { AssistantModule } from "./assistant/assistant.module.js";
import { AuthModule } from "./auth/auth.module.js";
import { CampusModule } from "./campus/campus.module.js";
import { CatalogModule } from "./catalog/catalog.module.js";
import { ClosuresModule } from "./closures/closures.module.js";
import { ApiExceptionFilter } from "./common/api-exception.filter.js";
import { ConfigModule } from "./config/config.module.js";
import { ContributionsModule } from "./contributions/contributions.module.js";
import { DatabaseModule } from "./database/database.module.js";
import { DirectionsModule } from "./directions/directions.module.js";
import { HealthModule } from "./health/health.module.js";
import { RealtimeModule } from "./realtime/realtime.module.js";

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    ScheduleModule.forRoot(),
    RealtimeModule,
    AuthModule,
    HealthModule,
    CatalogModule,
    CampusModule,
    ContributionsModule,
    ClosuresModule,
    AdminModule,
    DirectionsModule,
    AssistantModule,
  ],
  providers: [{ provide: APP_FILTER, useClass: ApiExceptionFilter }],
})
export class AppModule {}
