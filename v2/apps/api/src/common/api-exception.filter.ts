import { type ArgumentsHost, Catch, type ExceptionFilter, Logger } from "@nestjs/common";
import type { FastifyReply } from "fastify";

import { toApiError } from "./to-api-error.js";

/** Toda respuesta de error sale con el mismo sobre: `{ statusCode, code, message, details? }`. */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger("ApiExceptionFilter");

  catch(exception: unknown, host: ArgumentsHost) {
    if (host.getType() !== "http") return;
    const error = toApiError(exception);
    if (error.statusCode >= 500 && error.code === "internal") {
      this.logger.error(exception instanceof Error ? (exception.stack ?? exception.message) : String(exception));
    }
    void host.switchToHttp().getResponse<FastifyReply>().status(error.statusCode).send(error);
  }
}
