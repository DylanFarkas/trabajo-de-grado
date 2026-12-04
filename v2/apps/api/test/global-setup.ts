import { runMigrations } from "../scripts/migrate.js";

const TEST_DATABASE_URL = process.env.DATABASE_URL ?? "postgres://rutas:rutas@localhost:5433/rutas_test";

/** Una vez por corrida: deja la base de tests con el esquema al día. */
export default async function setup() {
  if (!/_test(\?|$)/.test(new URL(TEST_DATABASE_URL).pathname + new URL(TEST_DATABASE_URL).search)) {
    throw new Error(`Los tests solo corren contra una base *_test. Recibí: ${TEST_DATABASE_URL}`);
  }
  await runMigrations(TEST_DATABASE_URL);
}
