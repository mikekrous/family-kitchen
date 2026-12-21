// Stops family details and keys from reaching the public repo.
// Scans every file git would publish, plus an optional commit message file.
// Personal words live in private/leak-terms.txt, one per line, which is never committed.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const TERMS_FILE = "private/leak-terms.txt";
const args = process.argv.slice(2);
const staged = args.includes("--staged");
const messageFile = args.find((a) => !a.startsWith("--"));

const git = (...a) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

const terms = existsSync(TERMS_FILE)
  ? readFileSync(TERMS_FILE, "utf8").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))
  : [];
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const checks = [
  ["Google API key", /AIza[0-9A-Za-z_-]{30,}/],
  ["OAuth client secret", /GOCSPX-[0-9A-Za-z_-]{20,}/],
  ["private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["email address", /[A-Za-z0-9._%+-]+@(?!example\.(?:com|org)\b)[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/],
  ...terms.map((t) => ["word on your private list", new RegExp(`(?<![\\p{L}])${escape(t)}`, "iu")]),
];

const problems = [];
const scan = (name, text) => {
  text.split("\n").forEach((line, i) => {
    for (const [label, pattern] of checks) {
      if (pattern.test(line)) problems.push(`${name}:${i + 1}  ${label}`);
    }
  });
};

if (messageFile) {
  scan("commit message", readFileSync(messageFile, "utf8").replace(/^#.*$/gm, ""));
} else {
  let files;
  try {
    files = (staged
      ? git("diff", "--cached", "--name-only", "-z", "--diff-filter=ACMR")
      : git("ls-files", "-z", "--cached", "--others", "--exclude-standard")
    ).split("\0").filter(Boolean);
  } catch {
    console.error("Run `git init` first.");
    process.exit(1);
  }
  for (const file of files) {
    if (file === "package-lock.json") continue;
    if (file.startsWith("private/") && file !== "private/README.md") {
      problems.push(`${file}  the private folder must not be committed`);
      continue;
    }
    if (!staged && !existsSync(file)) continue;
    const text = staged ? git("show", `:${file}`) : readFileSync(file, "utf8");
    scan(`${file} (file name)`, file);
    scan(file, text);
  }
}

if (problems.length > 0) {
  console.error("Private details found. Remove them before committing:\n  " + problems.join("\n  "));
  process.exit(1);
}
if (terms.length === 0) console.log(`Note: ${TERMS_FILE} not found, so only keys and emails were checked.`);
console.log("No private details found.");
