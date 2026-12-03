// Los tests e2e corren contra la base rutas_test del docker compose.
process.env.NODE_ENV = "test";
process.env.DATABASE_URL ??= "postgres://rutas:rutas@localhost:5433/rutas_test";
process.env.JWT_SECRET ??= "test-secret-test-secret-test-secret-0123";
