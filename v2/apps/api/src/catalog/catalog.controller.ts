import { createHash } from "node:crypto";

import { Controller, Get, Headers, Res } from "@nestjs/common";
import type { FastifyReply } from "fastify";

import { CatalogService } from "./catalog.service.js";

@Controller("catalog")
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  /**
   * Catálogo público. Con ETag: si la app ya tiene la misma versión, responde 304 sin cuerpo.
   * `no-cache` obliga a revalidar en cada apertura, que es lo que hacía la v1.
   */
  @Get()
  async get(@Headers("if-none-match") ifNoneMatch: string | undefined, @Res({ passthrough: true }) reply: FastifyReply) {
    const body = await this.catalog.publicCatalog();
    const etag = `"${createHash("sha1").update(JSON.stringify(body)).digest("base64url")}"`;
    void reply.header("ETag", etag).header("Cache-Control", "no-cache");
    if (ifNoneMatch === etag) {
      void reply.status(304);
      return;
    }
    return body;
  }
}
