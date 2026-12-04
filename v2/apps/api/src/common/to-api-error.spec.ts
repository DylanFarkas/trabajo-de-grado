import { NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { z } from "zod";

import { ApiException } from "./api-exception.js";
import { pgErrorCode, toApiError } from "./to-api-error.js";

describe("toApiError", () => {
  it("respeta el código y los detalles de un error de dominio", () => {
    const error = toApiError(new ApiException(409, "closure_overlap", "Ese tramo ya tiene un reporte.", { closure_id: 7 }));
    expect(error).toEqual({
      statusCode: 409,
      code: "closure_overlap",
      message: "Ese tramo ya tiene un reporte.",
      details: { closure_id: 7 },
    });
  });

  it("convierte un fallo de Zod en validation con la ruta de cada campo", () => {
    const result = z.object({ body: z.string().min(10) }).safeParse({ body: "corto" });
    const error = toApiError(result.error);
    expect(error.statusCode).toBe(400);
    expect(error.code).toBe("validation");
    expect(error.details?.issues).toEqual([expect.objectContaining({ path: "body" })]);
  });

  it("traduce excepciones HTTP de Nest", () => {
    expect(toApiError(new NotFoundException()).code).toBe("not_found");
    expect(toApiError(new ServiceUnavailableException()).code).toBe("unavailable");
  });

  it("lee el código de Postgres aunque Drizzle lo envuelva", () => {
    const wrapped = Object.assign(new Error("Failed query"), { cause: Object.assign(new Error("dup"), { code: "23505" }) });
    expect(pgErrorCode(wrapped)).toBe("23505");
    expect(toApiError(wrapped)).toMatchObject({ statusCode: 409, code: "conflict" });
    expect(toApiError(Object.assign(new Error("check"), { code: "23514" }))).toMatchObject({ statusCode: 400 });
  });

  it("oculta errores desconocidos", () => {
    expect(toApiError(new Error("boom"))).toEqual({
      statusCode: 500,
      code: "internal",
      message: "Algo salió mal. Intenta de nuevo.",
    });
  });
});
