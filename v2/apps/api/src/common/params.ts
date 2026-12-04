import { z } from "zod";

import { ZodValidationPipe } from "./zod-validation.pipe.js";

/** `:id` numérico (bigint identity de la base). */
export const idParam = new ZodValidationPipe(z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER));
