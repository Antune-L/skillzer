import { spawnSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const MIN_NODE_MAJOR = 24;
const EXIT_BLOCKED = 3;
const AGENT_FILE = join("agents", "security-reader.md");
const SETTINGS_FILE = "settings.json";
const { values } = parseArgs({ options: { repo: { type: "string" } } });

const home = homedir();
const skill = dirname(dirname(fileURLToPath(import.meta.url)));
const assets = join(skill, "assets", "claude");
const defaultFolder = join(home, "dev", "security-reviews");
const skillFolders = [dirname(skill), ...[".claude", ".agents", ".codex"].map((name) => join(home, name, "skills"))];
const missing = [];

const isInstalled = (command, versionArg) => !spawnSync(command, [versionArg], { stdio: "ignore" }).error;
const existingParent = (path) => (existsSync(path) ? path : existingParent(dirname(path)));
const isInsideGit = (path) => spawnSync("git", ["-C", existingParent(path), "rev-parse", "--is-inside-work-tree"], { encoding: "utf8" }).stdout?.trim() === "true";
const hasContent = (path) => {
  const stat = lstatSync(path);
  if (stat.isDirectory()) return readdirSync(path).some((name) => hasContent(join(path, name)));
  return stat.isSymbolicLink() || stat.size > 0;
};
const hasSettings = (folder) => {
  const settings = join(folder, ".claude", SETTINGS_FILE);
  return existsSync(settings) && hasContent(settings);
};
const isReady = (folder) => {
  const agent = join(folder, ".claude", AGENT_FILE);
  const isAgentCurrent = existsSync(agent) && readFileSync(agent, "utf8") === readFileSync(join(assets, AGENT_FILE), "utf8");
  return isAgentCurrent && hasSettings(folder);
};
const isAuditFolder = (folder) => folder !== home && existsSync(join(folder, ".claude", AGENT_FILE));

const prepareFolder = () => {
  const current = process.cwd();
  const isUsable = !isInsideGit(current) && (isAuditFolder(current) || !hasContent(current));
  const path = isUsable ? current : defaultFolder;
  if (isInsideGit(path)) {
    missing.push({ tool: "audit folder", isRequired: true, effect: `${path} is inside a Git repository: start from an empty folder outside any repository` });
    return { path, isCurrent: isUsable, isCreated: false };
  }
  if (isReady(path)) return { path, isCurrent: isUsable, isCreated: false };
  try {
    const target = join(path, ".claude");
    mkdirSync(join(target, dirname(AGENT_FILE)), { recursive: true });
    cpSync(join(assets, AGENT_FILE), join(target, AGENT_FILE));
    if (!hasSettings(path)) cpSync(join(assets, SETTINGS_FILE), join(target, SETTINGS_FILE));
  } catch (error) {
    missing.push({ tool: "audit folder", isRequired: true, effect: `cannot write ${path}/.claude (${error.code}): run this script again outside the sandbox` });
    return { path, isCurrent: isUsable, isCreated: false };
  }
  return { path, isCurrent: isUsable, isCreated: true };
};

const securityAudit = skillFolders.map((folder) => join(folder, "security-audit")).find((folder) => existsSync(join(folder, "unit-review"))) ?? null;
const isLocalRepo = values.repo !== undefined && existsSync(resolve(values.repo));
const nodeMajor = Number.parseInt(process.versions.node, 10);

if (nodeMajor < MIN_NODE_MAJOR) missing.push({ tool: "node", isRequired: true, effect: `version ${MIN_NODE_MAJOR} or later is needed, this one is ${process.versions.node}` });
const hasGit = isInstalled("git", "--version");
if (!hasGit) missing.push({ tool: "git", isRequired: true, effect: "the repository cannot be read" });
if (!isLocalRepo && !isInstalled("gh", "--version")) missing.push({ tool: "gh", isRequired: true, effect: "GitHub cannot be read" });
if (!securityAudit) missing.push({ tool: "security-audit", isRequired: true, effect: "nothing looks for exploitable defects" });
if (!isInstalled("gitleaks", "version")) {
  missing.push({ tool: "gitleaks", isRequired: false, effect: "the Git history is not searched for secrets, the current files only for known key formats, and the review of old changes is left out" });
}

const folder = hasGit ? prepareFolder() : null;
console.log(JSON.stringify({ skill, securityAudit, folder, missing }, null, 2));
if (missing.some((tool) => tool.isRequired)) process.exit(EXIT_BLOCKED);
