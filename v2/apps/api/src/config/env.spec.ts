import { parseEnv } from "./env.js";

describe("parseEnv", () => {
  it("aplica los valores por defecto", () => {
    const env = parseEnv({ DATABASE_URL: "postgres://rutas:rutas@localhost:5433/rutas" });
    expect(env.PORT).toBe(4000);
    expect(env.NODE_ENV).toBe("development");
  });

  it("rechaza una URL de base que no es de Postgres", () => {
    expect(() => parseEnv({ DATABASE_URL: "mysql://localhost/db" })).toThrow(/DATABASE_URL/);
  });

  it("exige DATABASE_URL", () => {
    expect(() => parseEnv({})).toThrow(/Configuración inválida/);
  });
});
