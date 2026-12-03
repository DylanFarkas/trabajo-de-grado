import { parseEnv } from "./env.js";

const BASE = {
  DATABASE_URL: "postgres://rutas:rutas@localhost:5433/rutas",
  JWT_SECRET: "x".repeat(32),
};

describe("parseEnv", () => {
  it("aplica los valores por defecto", () => {
    const env = parseEnv(BASE);
    expect(env.PORT).toBe(4000);
    expect(env.NODE_ENV).toBe("development");
    expect(env.JWT_ACCESS_TTL_SECONDS).toBe(900);
    expect(env.REFRESH_TOKEN_TTL_DAYS).toBe(30);
  });

  it("rechaza una URL de base que no es de Postgres", () => {
    expect(() => parseEnv({ ...BASE, DATABASE_URL: "mysql://localhost/db" })).toThrow(/DATABASE_URL/);
  });

  it("exige un secreto JWT largo", () => {
    expect(() => parseEnv({ ...BASE, JWT_SECRET: "corto" })).toThrow(/JWT_SECRET/);
  });

  it("exige DATABASE_URL", () => {
    expect(() => parseEnv({ JWT_SECRET: BASE.JWT_SECRET })).toThrow(/Configuración inválida/);
  });
});
