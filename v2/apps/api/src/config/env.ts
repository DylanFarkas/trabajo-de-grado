import { z } from "zod";

/** Variables de entorno del API. Se validan al arrancar: si falta algo, el proceso no levanta. */
export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Configuración inválida del API:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

/** Carga `.env` del directorio actual si existe. Las variables ya definidas ganan. */
export function loadDotEnv(path = ".env") {
  try {
    process.loadEnvFile(path);
  } catch {
    // Sin archivo .env: se usan solo las variables del entorno.
  }
}
