import { v2 as cloudinary } from "cloudinary";

import { ApiException } from "../common/api-exception.js";

export const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
export const MAX_BYTES = 4 * 1024 * 1024;

/** Archivo recibido por multipart. */
export type UploadedImage = { mimetype: string; buffer: Buffer };

function configured() {
  const cloud_name = process.env.CLOUDINARY_CLOUD_NAME;
  const api_key = process.env.CLOUDINARY_API_KEY;
  const api_secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloud_name || !api_key || !api_secret) {
    throw new ApiException(503, "image_upload_failed", "Faltan las credenciales de Cloudinary en el entorno del API.");
  }
  cloudinary.config({ cloud_name, api_key, api_secret, secure: true });
  return { client: cloudinary, cloud_name, api_key, api_secret };
}

/**
 * Carpeta propia de la v2: el public_id es el id del recorrido, y en la carpeta de la v1
 * (campus/routes) el recorrido 1 de una versión pisaría la miniatura del recorrido 1 de la otra.
 */
function folder() {
  return process.env.CLOUDINARY_FOLDER?.trim() || "campus/v2/routes";
}

function publicId(routeId: number) {
  return `${folder()}/${routeId}`;
}

function asCloudinaryError(error: unknown) {
  const record = error as {
    http_code?: number;
    message?: string;
    error?: { message?: string };
  };
  return {
    httpCode: record.http_code,
    message: record.error?.message ?? record.message ?? "",
  };
}

function throwUploadError(error: unknown): never {
  const { httpCode, message } = asCloudinaryError(error);
  if (httpCode === 403 || /missing permissions/i.test(message)) {
    throw new ApiException(
      502,
      "image_upload_failed",
      "Cloudinary rechazó la subida: esta API key no tiene permiso de crear archivos. En consola.cloudinary.com → Settings → API Keys, edita la clave y activa Create/Upload, o genera una clave con rol Admin.",
    );
  }
  throw new ApiException(502, "image_upload_failed", message || "No se pudo subir la miniatura a Cloudinary.");
}

export function checkRouteImage(file: UploadedImage) {
  if (!ALLOWED_TYPES.has(file.mimetype)) {
    throw new ApiException(400, "image_invalid", "La miniatura tiene que ser PNG, JPEG, WebP o GIF.");
  }
  if (file.buffer.length > MAX_BYTES) {
    throw new ApiException(400, "image_invalid", "La miniatura no puede pesar más de 4 MB.");
  }
}

export async function uploadRouteImage(routeId: number, file: UploadedImage) {
  checkRouteImage(file);

  const { client } = configured();
  const dataUri = `data:${file.mimetype};base64,${file.buffer.toString("base64")}`;
  try {
    const result = await client.uploader.upload(dataUri, {
      folder: folder(),
      public_id: String(routeId),
      overwrite: true,
      invalidate: true,
      resource_type: "image",
    });
    return result.secure_url;
  } catch (error) {
    throwUploadError(error);
  }
}

export async function deleteRouteImage(routeId: number) {
  try {
    await configured().client.uploader.destroy(publicId(routeId), { invalidate: true });
  } catch {
    // Si Cloudinary no tiene el archivo, igual se puede borrar la fila.
  }
}
