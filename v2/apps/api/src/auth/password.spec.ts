import { dummyPasswordHash, hashPassword, verifyPassword } from "./password.js";

describe("contraseñas", () => {
  it("guarda argon2id y verifica la contraseña correcta", async () => {
    const stored = await hashPassword("secreta123");
    expect(stored.startsWith("$argon2id$")).toBe(true);
    await expect(verifyPassword(stored, "secreta123")).resolves.toBe(true);
    await expect(verifyPassword(stored, "otra")).resolves.toBe(false);
  });

  it("dos hashes de la misma contraseña son distintos (sal aleatoria)", async () => {
    const [a, b] = await Promise.all([hashPassword("igual"), hashPassword("igual")]);
    expect(a).not.toBe(b);
  });

  it("un hash corrupto no lanza", async () => {
    await expect(verifyPassword("no-es-un-hash", "x")).resolves.toBe(false);
    await expect(verifyPassword(await dummyPasswordHash(), "x")).resolves.toBe(false);
  });
});
