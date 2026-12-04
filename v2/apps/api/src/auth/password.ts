import { hash, verify } from "@node-rs/argon2";

/**
 * Contraseñas con argon2id (el algoritmo por defecto de @node-rs/argon2) y los parámetros
 * recomendados por OWASP: 19 MiB de memoria, 2 iteraciones, 1 hilo.
 */
const OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

/** Nunca lanza: un hash corrupto cuenta como contraseña incorrecta. */
export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}

/**
 * Hash fijo para comparar cuando el correo no existe, así responder "correo o contraseña incorrectos"
 * tarda lo mismo con o sin cuenta.
 */
let dummyHash: Promise<string> | null = null;
export function dummyPasswordHash(): Promise<string> {
  dummyHash ??= hashPassword("rutas-univalle-dummy-password");
  return dummyHash;
}
