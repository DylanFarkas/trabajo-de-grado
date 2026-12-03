import { defineConfig } from "drizzle-kit";

import { loadDotEnv } from "./src/config/env.js";

loadDotEnv();

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/database/schema/index.ts",
  out: "./drizzle",
  casing: "snake_case",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
  strict: true,
  verbose: true,
});
