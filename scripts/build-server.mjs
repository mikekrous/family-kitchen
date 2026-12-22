// Bundles server/src into one Apps Script file. Apps Script only sees top-level
// functions, so each exported entry point gets a small wrapper at the bottom.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";
import { build } from "esbuild";

const ENTRY_POINTS = ["doGet", "doPost", "setupSheet", "testGeminiText"];

let revision = "uncommitted";
try {
  revision = execFileSync("git", ["rev-parse", "--short", "HEAD"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
} catch {
  // Not a git repo yet, or no commits. The placeholder is fine.
}

mkdirSync("dist/server", { recursive: true });
await build({
  entryPoints: ["server/src/main.ts"],
  outfile: "dist/server/Code.js",
  bundle: true,
  format: "iife",
  globalName: "App",
  target: "es2020",
  charset: "utf8",
  define: { __BUILD__: JSON.stringify(revision) },
  footer: {
    js: ENTRY_POINTS.map((n) => `function ${n}(...args) { return App.${n}(...args); }`).join("\n"),
  },
});
copyFileSync("server/appsscript.json", "dist/server/appsscript.json");
console.log(`Built dist/server/Code.js (${revision})`);
