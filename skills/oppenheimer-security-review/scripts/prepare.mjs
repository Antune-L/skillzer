import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { MASK, maskKnownKeys } from "./secretPatterns.mjs";

const LEAKS_FOUND = 2;
const MIN_SECRET_LENGTH = 8;
const MAX_BUFFER = 256 * 1024 * 1024;
const PRIVATE_FILE_MODE = 0o600;
const GITHUB_SLUG = /^[\w.-]+\/[\w.-]+$/;
const COMMIT_SHA = /^[0-9a-f]{40}$/;
const ENV_FILE = /^\.env(\..+)?$/;
const EXAMPLE_ENV_FILE = /\.(example|sample|template|dist)$/;
const KEY_FILE = /\.(pem|key|p12|pfx|jks)$/;
const ENV_VALUE = /=\s*\S/;
const { values } = parseArgs({ options: { repo: { type: "string" }, work: { type: "string" }, commit: { type: "string" } } });
if (!values.repo || !values.work) {
  console.error("Usage: node prepare.mjs --repo <owner/name or local path> --work <empty directory> [--commit <sha>]");
  process.exit(1);
}

const work = resolve(values.work);
const checkout = join(work, "checkout");
const gaps = [];
const secrets = [];
mkdirSync(work, { recursive: true });

const git = (...args) => execFileSync("git", ["-C", checkout, ...args], { encoding: "utf8", maxBuffer: MAX_BUFFER });

const cloneTarget = () => {
  const isLocal = existsSync(values.repo);
  if (!isLocal && !GITHUB_SLUG.test(values.repo)) throw new Error("--repo must be owner/name or a local path");
  if (isLocal) execFileSync("git", ["clone", "--quiet", "--no-hardlinks", resolve(values.repo), checkout]);
  else execFileSync("gh", ["repo", "clone", values.repo, checkout, "--", "--quiet"], { stdio: ["ignore", "ignore", "inherit"] });
};

const trackedFiles = () => git("ls-files", "-z").split("\0").filter(Boolean);
const isRegularFile = (file) => lstatSync(join(checkout, file), { throwIfNoEntry: false })?.isFile() ?? false;

const scan = (name, source, extraArgs) => {
  const report = join(work, `${name}.json`);
  writeFileSync(report, "[]", { mode: PRIVATE_FILE_MODE });
  const result = spawnSync(
    "gitleaks",
    ["git", "--no-banner", "--no-color", "--ignore-gitleaks-allow", "--gitleaks-ignore-path", work, "--exit-code", String(LEAKS_FOUND), "--report-format", "json", "--report-path", report, ...extraArgs, source],
    { encoding: "utf8", cwd: work, maxBuffer: MAX_BUFFER },
  );
  if (result.error) return { available: false, leaks: [] };
  const log = `${result.stdout}${result.stderr}`;
  const isReadable = (result.status === 0 || result.status === LEAKS_FOUND) && !/\bERR\b/.test(log) && !/\b0 commits scanned/.test(log);
  const leaks = isReadable ? JSON.parse(readFileSync(report, "utf8")) : [];
  rmSync(report, { force: true });
  if (!isReadable) gaps.push(`gitleaks failed on ${name}`);
  return { available: true, leaks };
};

const scanWithGitleaks = () => {
  const allCommits = join(work, "all.git");
  const headOnly = join(work, "head.git");
  execFileSync("git", ["clone", "--quiet", "--mirror", checkout, allCommits]);
  execFileSync("git", ["clone", "--quiet", "--bare", "--depth", "1", `file://${checkout}`, headOnly]);
  const history = scan("history", allCommits, ["--log-opts=--full-history --all --diff-merges=first-parent"]);
  const head = scan("head", headOnly, []);
  rmSync(allCommits, { recursive: true, force: true });
  rmSync(headOnly, { recursive: true, force: true });
  if (!history.available) gaps.push("gitleaks is not installed: Git history not searched for secrets, current files searched for known key formats only");
  const headSecrets = new Set(head.leaks.map((leak) => leak.Secret));
  for (const leak of history.leaks) secrets.push({ rule: leak.RuleID, file: leak.File, line: leak.StartLine, commit: leak.Commit, inCurrentFiles: headSecrets.has(leak.Secret) });
  return head.leaks;
};

const ruleFor = (isKeyFile, isSecretEnv) => {
  if (isKeyFile) return "key-file";
  if (isSecretEnv) return "committed-env-file";
  return "known-key-format";
};

const maskCheckout = (headLeaks) => {
  const files = trackedFiles().filter(isRegularFile);
  const headSecrets = new Set(headLeaks.map((leak) => leak.Secret).filter((secret) => secret.length >= MIN_SECRET_LENGTH));
  const maskedFiles = [];
  for (const file of files) {
    const path = join(checkout, file);
    const content = readFileSync(path);
    const name = basename(file);
    const isKeyFile = KEY_FILE.test(name);
    if (content.includes(0) && !isKeyFile) continue;
    const text = content.toString("utf8");
    const isSecretEnv = ENV_FILE.test(name) && !EXAMPLE_ENV_FILE.test(name) && ENV_VALUE.test(text);
    let masked = text;
    if (isKeyFile || isSecretEnv) masked = `${MASK}\n`;
    for (const secret of headSecrets) masked = masked.replaceAll(secret, MASK);
    masked = maskKnownKeys(masked);
    if (masked === text) continue;
    writeFileSync(path, masked);
    maskedFiles.push(file);
    const isListed = secrets.some((secret) => secret.file === file && secret.inCurrentFiles);
    if (!isListed) secrets.push({ rule: ruleFor(isKeyFile, isSecretEnv), file, commit: git("log", "-1", "--format=%H", "--", file).trim(), inCurrentFiles: true });
  }
  return maskedFiles;
};

cloneTarget();
if (values.commit) {
  if (!COMMIT_SHA.test(values.commit)) throw new Error("--commit must be a full commit id");
  git("checkout", "--quiet", "--detach", values.commit);
}
const isShallow = git("rev-parse", "--is-shallow-repository").trim() === "true";
if (isShallow) gaps.push("shallow clone: older commits not searched for secrets");
const maskedFiles = maskCheckout(scanWithGitleaks());
const summary = { checkout, commit: git("rev-parse", "HEAD").trim(), files: trackedFiles().length, maskedFiles, secrets, gaps, isHistoryClean: secrets.length === 0 && gaps.length === 0 };
const output = maskKnownKeys(JSON.stringify(summary, null, 2));
const summaryPath = join(work, "prepare.json");
writeFileSync(summaryPath, `${output}\n`);
chmodSync(summaryPath, PRIVATE_FILE_MODE);
console.log(output);
