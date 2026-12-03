import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    root: "./",
    include: ["src/**/*.spec.ts", "test/**/*.e2e-spec.ts"],
    setupFiles: ["./test/setup-env.ts"],
  },
  // SWC emite la metadata de decoradores que usa la inyección de dependencias de Nest.
  plugins: [swc.vite({ module: { type: "es6" } })],
});
