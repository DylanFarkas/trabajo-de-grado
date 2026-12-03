// Genera src/components/icons/glyphs.ts: los códigos de Material Symbols de
// cada icono Android declarado en src/components/icons/registry.ts.
// Uso: node scripts/build-icon-glyphs.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const symbolsPath = join(dirname(require.resolve("expo-symbols/package.json")), "src/android/symbols.json");
const symbols = JSON.parse(readFileSync(symbolsPath, "utf8"));

const registry = readFileSync(join(root, "src/components/icons/registry.ts"), "utf8");
const names = [...new Set([...registry.matchAll(/android: "([a-z0-9_]+)"/g)].map((m) => m[1]))].sort();

const missing = names.filter((name) => symbols[name] == null);
if (missing.length) {
  console.error(`Sin glifo en Material Symbols: ${missing.join(", ")}`);
  process.exit(1);
}

const body = names.map((name) => `  ${name}: 0x${symbols[name].toString(16)},`).join("\n");
const out = `// Generado por scripts/build-icon-glyphs.mjs. No editar a mano.
// Códigos de Material Symbols (fuente @expo-google-fonts/material-symbols).
export const GLYPHS: Record<string, number> = {
${body}
};
`;
writeFileSync(join(root, "src/components/icons/glyphs.ts"), out);
console.log(`${names.length} glifos escritos.`);
