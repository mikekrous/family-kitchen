// After Claude edits anything in a safety folder, run the safety tests.
// Exit code 2 sends the failure back to Claude so it fixes it straight away.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const input = JSON.parse(readFileSync(0, "utf8"));
const file = String(input.tool_input?.file_path ?? "").replaceAll("\\", "/");
if (!/\/(server\/src|tests)\/safety\//.test(file)) process.exit(0);

const run = spawnSync(process.execPath, ["node_modules/vitest/vitest.mjs", "run", "tests/safety"], {
  cwd: process.env.CLAUDE_PROJECT_DIR ?? process.cwd(),
  encoding: "utf8",
});
if (run.status !== 0) {
  console.error("Allergen safety tests are failing. Fix the code, not the tests.");
  console.error(((run.stdout ?? "") + (run.stderr ?? "")).slice(-4000));
  process.exit(2);
}
