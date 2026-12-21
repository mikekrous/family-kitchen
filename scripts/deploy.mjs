// Pushes the built server and updates the EXISTING deployment, so the web app URL
// never changes. Usage: node scripts/deploy.mjs dev|prod
//        Roll back:     node scripts/deploy.mjs prod --rollback <version number>
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";

// VS Code may start us in "c:\" rather than "C:\". clasp compares paths letter by letter
// and would refuse to push, so switch to the exact spelling Windows uses.
process.chdir(realpathSync.native(process.cwd()));

const [env, flag, version] = process.argv.slice(2);
const fail = (message) => {
  console.error(message);
  process.exit(1);
};

if (env !== "dev" && env !== "prod") fail("Say which one: dev or prod.");
const projectFile = `.clasp.${env}.json`;
if (!existsSync(projectFile)) fail(`${projectFile} is missing. See docs/setup.md, step 4.`);
if (!existsSync("deploy.local.json")) fail("deploy.local.json is missing. See docs/setup.md, step 4.");
const deploymentId = JSON.parse(readFileSync("deploy.local.json", "utf8"))[env];
if (!deploymentId) fail(`deploy.local.json has no deployment ID for ${env}.`);

const clasp = (...args) =>
  execFileSync(
    process.execPath,
    ["node_modules/@google/clasp/build/src/index.js", "-P", projectFile, ...args],
    { stdio: "inherit" },
  );
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();

if (flag === "--rollback") {
  if (!/^\d+$/.test(version ?? "")) {
    clasp("list-versions");
    fail("Pick a version number from the list: npm run rollback:prod -- <number>");
  }
  clasp("update-deployment", deploymentId, "-V", version, "-d", `Rollback to ${version}`);
  console.log(`${env} now runs version ${version}. Sheet columns are unchanged.`);
} else {
  if (env === "prod" && git("status", "--porcelain") !== "") {
    fail("Commit your changes before releasing to the family.");
  }
  clasp("push", "--force");
  clasp("update-deployment", deploymentId, "-d", `${env} ${git("rev-parse", "--short", "HEAD")}`);
}
