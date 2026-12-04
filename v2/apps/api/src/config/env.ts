import { z } from "zod";

/** Variables de entorno del API. Se validan al arrancar: si falta algo, el proceso no levanta. */
export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),

  /** Secreto HS256 de los access tokens. Genera uno con `openssl rand -base64 48`. */
  JWT_SECRET: z.string().min(32, "JWT_SECRET debe tener al menos 32 caracteres."),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().min(60).default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).default(30),
  /** Un refresh token rotado hace menos de esto se puede volver a usar (peticiones en paralelo). */
  REFRESH_REUSE_GRACE_SECONDS: z.coerce.number().int().min(0).default(30),

  /** Peticiones de auth por IP y minuto. */
  AUTH_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(30),
  /** Intentos de login o registro por correo e IP cada 15 minutos. */
  AUTH_ACCOUNT_LIMIT_PER_15_MINUTES: z.coerce.number().int().min(1).default(10),
  /** Confiar en X-Forwarded-For (API detrás de un proxy inverso o del admin). */
  TRUST_PROXY: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),

  /** Miniaturas de los recorridos. Sin estas tres, el API funciona pero no sube imágenes. */
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  CLOUDINARY_FOLDER: z.string().default("campus/v2/routes"),

  /** Calles fuera del campus. Sin clave se usa solo el respaldo público de OSRM. */
  ORS_API_KEY: z.string().optional(),
  /** Asistente de rutas en lenguaje natural. Sin clave el endpoint responde 503. */
  DEEPSEEK_API_KEY: z.string().optional(),
  DEEPSEEK_MODEL: z.string().default("deepseek-chat"),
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
