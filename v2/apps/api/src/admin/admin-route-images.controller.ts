import { Controller, Delete, Inject, Param, Put, Req, UseGuards } from "@nestjs/common";
import { eq, sql } from "drizzle-orm";
import type { FastifyRequest } from "fastify";

import { ApiException } from "../common/api-exception.js";
import { idParam } from "../common/params.js";
import type { Database } from "../database/client.js";
import { DB } from "../database/database.module.js";
import { routes } from "../database/schema/index.js";
import { checkRouteImage, deleteRouteImage, MAX_BYTES, uploadRouteImage } from "../routes/cloudinary.js";
import { AdminGuard } from "./admin.guard.js";

export const routeNotFound = () => new ApiException(404, "route_not_found", "Ese recorrido ya no existe.");

/** Miniatura de un recorrido. El archivo va a Cloudinary; la base guarda solo la URL. */
@Controller("admin/routes/:id/image")
@UseGuards(AdminGuard)
export class AdminRouteImagesController {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Sube (o reemplaza) la miniatura. Campo multipart `image`: PNG, JPEG, WebP o GIF de hasta 4 MB. */
  @Put()
  async upload(@Param("id", idParam) id: number, @Req() request: FastifyRequest) {
    if (!request.isMultipart()) {
      throw new ApiException(400, "image_invalid", "Envía la miniatura como multipart/form-data en el campo image.");
    }
    const part = await request.file();
    if (!part || part.fieldname !== "image") throw new ApiException(400, "image_invalid", "Elige una imagen.");

    let buffer: Buffer;
    try {
      buffer = await part.toBuffer();
    } catch {
      throw new ApiException(400, "image_invalid", `La miniatura no puede pesar más de ${MAX_BYTES / 1024 / 1024} MB.`);
    }
    const file = { mimetype: part.mimetype, buffer };
    checkRouteImage(file);

    const [route] = await this.db.select({ id: routes.id }).from(routes).where(eq(routes.id, id));
    if (!route) throw routeNotFound();

    const imageUrl = await uploadRouteImage(id, file);
    await this.db.update(routes).set({ imageUrl, updatedAt: sql`now()` }).where(eq(routes.id, id));
    return { image_url: imageUrl };
  }

  /** Quita la miniatura del recorrido y, si se puede, el archivo de Cloudinary. */
  @Delete()
  async remove(@Param("id", idParam) id: number) {
    const [route] = await this.db
      .update(routes)
      .set({ imageUrl: null, updatedAt: sql`now()` })
      .where(eq(routes.id, id))
      .returning({ id: routes.id });
    if (!route) throw routeNotFound();
    await deleteRouteImage(id);
    return { image_url: null };
  }
}
