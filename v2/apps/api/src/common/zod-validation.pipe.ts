import type { PipeTransform } from "@nestjs/common";
import type { z } from "zod";

/** Valida y normaliza un body, query o parámetro con un esquema de Zod. Un fallo responde 400 `validation`. */
export class ZodValidationPipe<T extends z.ZodType> implements PipeTransform<unknown, z.infer<T>> {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.infer<T> {
    return this.schema.parse(value);
  }
}
