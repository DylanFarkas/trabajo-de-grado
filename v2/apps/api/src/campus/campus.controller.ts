import { createHash } from "node:crypto";

import { Controller, Get, Headers, Inject, Res } from "@nestjs/common";
import { asc, sql } from "drizzle-orm";
import type { FastifyReply } from "fastify";

import type { Database } from "../database/client.js";
import { DB } from "../database/database.module.js";
import { campusSegments } from "../database/schema/index.js";

@Controller("campus")
export class CampusController {
  constructor(@Inject(DB) private readonly db: Database) {}

  /**
   * Tramos reportables como FeatureCollection, con las mismas propiedades que el segments.geojson
   * estático que usaba el panel de la v1. Cambia solo al resembrar, así que se cachea una hora.
   */
  @Get("segments")
  async segments(@Headers("if-none-match") ifNoneMatch: string | undefined, @Res({ passthrough: true }) reply: FastifyReply) {
    const rows = await this.db
      .select()
      .from(campusSegments)
      .orderBy(asc(campusSegments.kind), asc(sql`split_part(${campusSegments.key}, ':', 2)::int`));
    const body = {
      type: "FeatureCollection" as const,
      features: rows.map(({ geometry, ...properties }) => ({ type: "Feature" as const, properties, geometry })),
    };
    const etag = `"${createHash("sha1").update(JSON.stringify(body)).digest("base64url")}"`;
    void reply.header("ETag", etag).header("Cache-Control", "public, max-age=3600");
    if (ifNoneMatch === etag) {
      void reply.status(304);
      return;
    }
    return body;
  }
}
