import { createHash, randomBytes } from "node:crypto";

/** Token opaco de 256 bits en base64url. Solo viaja al cliente; en la base se guarda su hash. */
export function generateRefreshToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
