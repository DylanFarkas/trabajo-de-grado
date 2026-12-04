import type { ErrorCode } from "@rutas/contracts";
import { HttpException } from "@nestjs/common";

/** Error de dominio con código estable y mensaje en español listo para mostrar. */
export class ApiException extends HttpException {
  constructor(
    status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message, status);
  }
}
