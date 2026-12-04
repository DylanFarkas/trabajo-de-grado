/**
 * CLI de cuentas. El rol admin no se asigna desde ninguna app: solo desde aquí.
 *
 *   pnpm user:create --email admin@correo.com --name "Nombre" --role admin
 *   pnpm user:role --email persona@correo.com --role admin
 *   pnpm user:reset-password --email persona@correo.com
 *
 * La contraseña se pide sin mostrarla en pantalla, o se lee de stdin si no hay terminal
 * (por ejemplo: echo "secreta" | pnpm user:create ...).
 */
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";

import { emailSchema, newPasswordSchema, USER_ROLES, type UserRole } from "@rutas/contracts";
import { eq, sql } from "drizzle-orm";

import { hashPassword } from "../src/auth/password.js";
import { loadDotEnv, parseEnv } from "../src/config/env.js";
import { createDatabase, createPool, type Database } from "../src/database/client.js";
import { refreshTokens, users } from "../src/database/schema/index.js";

function fail(message: string): never {
  console.error(`✗ ${message}`);
  process.exit(1);
}

async function readPassword(label: string): Promise<string> {
  if (!process.stdin.isTTY) {
    const rl = createInterface({ input: process.stdin });
    for await (const line of rl) {
      rl.close();
      return line;
    }
    fail("No llegó la contraseña por stdin.");
  }
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const muted = rl as unknown as { _writeToOutput: (text: string) => void };
    rl.question(`${label}: `, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
    // readline no tiene opción para ocultar lo escrito: se reemplaza su escritura interna.
    // oxlint-disable-next-line no-underscore-dangle
    muted._writeToOutput = (text: string) => {
      if (text.startsWith(`${label}: `)) process.stdout.write(text);
    };
  });
}

async function askNewPassword(): Promise<string> {
  const password = await readPassword("Contraseña");
  const parsed = newPasswordSchema.safeParse(password);
  if (!parsed.success) fail(parsed.error.issues[0]?.message ?? "Contraseña inválida.");
  if (process.stdin.isTTY && (await readPassword("Repite la contraseña")) !== password) {
    fail("Las contraseñas no coinciden.");
  }
  return parsed.data;
}

function parseEmail(value: string | undefined): string {
  const parsed = emailSchema.safeParse(value ?? "");
  if (!parsed.success) fail("Falta --email o no es un correo válido.");
  return parsed.data;
}

function parseRole(value: string | undefined, fallback?: UserRole): UserRole {
  const role = value ?? fallback;
  if (!role || !(USER_ROLES as readonly string[]).includes(role)) fail("--role debe ser user o admin.");
  return role as UserRole;
}

async function findUser(db: Database, email: string) {
  const [user] = await db.select().from(users).where(sql`lower(${users.email}) = ${email}`).limit(1);
  return user ?? null;
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const { values } = parseArgs({
    args: rest,
    options: { email: { type: "string" }, name: { type: "string" }, role: { type: "string" } },
  });

  loadDotEnv();
  const pool = createPool(parseEnv().DATABASE_URL);
  const db = createDatabase(pool);
  try {
    const email = parseEmail(values.email);
    switch (command) {
      case "create": {
        const role = parseRole(values.role, "user");
        if (await findUser(db, email)) fail(`Ya existe una cuenta con ${email}.`);
        const passwordHash = await hashPassword(await askNewPassword());
        await db.insert(users).values({ email, passwordHash, fullName: values.name?.trim() || null, role });
        console.log(`✓ Cuenta ${email} creada con rol ${role}.`);
        break;
      }
      case "role": {
        const role = parseRole(values.role);
        const user = (await findUser(db, email)) ?? fail(`No hay ninguna cuenta con ${email}.`);
        await db.update(users).set({ role }).where(eq(users.id, user.id));
        console.log(`✓ ${email} ahora tiene rol ${role}.`);
        break;
      }
      case "reset-password": {
        const user = (await findUser(db, email)) ?? fail(`No hay ninguna cuenta con ${email}.`);
        const passwordHash = await hashPassword(await askNewPassword());
        await db.transaction(async (tx) => {
          await tx.update(users).set({ passwordHash }).where(eq(users.id, user.id));
          // Cierra todas las sesiones abiertas con la contraseña anterior.
          await tx.delete(refreshTokens).where(eq(refreshTokens.userId, user.id));
        });
        console.log(`✓ Contraseña de ${email} cambiada. Sus sesiones se cerraron.`);
        break;
      }
      default:
        fail("Comando desconocido. Usa create, role o reset-password.");
    }
  } finally {
    await pool.end();
  }
}

await main();
