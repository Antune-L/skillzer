import { execFile } from "node:child_process";
import { renameSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs, promisify } from "node:util";
import { maskKnownKeys } from "./secretPatterns.mjs";

const run = promisify(execFile);
const MAX_BUFFER = 256 * 1024 * 1024;
const TIMEOUT_MS = 30_000;
const PRIVATE_FILE_MODE = 0o600;
const EXIT_INCOMPLETE = 3;
const PAGE = "per_page=100";
const GITHUB_SLUG = /^[\w.-]+\/[\w.-]+$/;
const REFUSED = ["403", "404"];
const STATUS = { read: "read", unavailable: "unavailable", failed: "failed" };

const { values } = parseArgs({ options: { repo: { type: "string" }, out: { type: "string" } } });
if (!values.repo || !values.out || !GITHUB_SLUG.test(values.repo)) {
  console.error("Usage: node github.mjs --repo <owner/name> --out <file.json>\nReads the settings and the alerts of one repository. Changes nothing.\nExit status: 0 done, 1 error, 3 at least one request failed");
  process.exit(1);
}

const hostOf = (address) => (URL.canParse(address) ? new URL(address).host : "unreadable address");
const alertsOf = (kind, path, pick) => ({ name: kind, path: `${path}?state=open&${PAGE}`, isList: true, pick: (alerts) => alerts.map(pick) });

const CHECKS = [
  {
    name: "repository",
    path: "",
    pick: ({ private: isPrivate, visibility, default_branch, archived, allow_forking, security_and_analysis }) => ({ isPrivate, visibility, default_branch, archived, allow_forking, security_and_analysis }),
  },
  { name: "branchProtection", path: (branch) => `/branches/${encodeURIComponent(branch)}/protection`, pick: (value) => value },
  { name: "branchRules", path: (branch) => `/rules/branches/${encodeURIComponent(branch)}?${PAGE}`, isList: true, pick: (rules) => rules.map(({ type, parameters }) => ({ type, parameters })) },
  { name: "actions", path: "/actions/permissions", pick: (value) => value },
  { name: "workflowToken", path: "/actions/permissions/workflow", pick: (value) => value },
  { name: "actionsSecretNames", path: `/actions/secrets?${PAGE}`, pick: ({ secrets }) => secrets.map(({ name, updated_at }) => ({ name, updated_at })) },
  { name: "selfHostedRunners", path: `/actions/runners?${PAGE}`, pick: ({ runners }) => runners.map(({ name, os }) => ({ name, os })) },
  { name: "environments", path: `/environments?${PAGE}`, pick: ({ environments }) => environments.map(({ name, protection_rules }) => ({ name, protections: (protection_rules ?? []).map(({ type }) => type) })) },
  { name: "deployKeys", path: `/keys?${PAGE}`, isList: true, pick: (keys) => keys.map(({ id, title, read_only, created_at, last_used }) => ({ id, title, read_only, created_at, last_used })) },
  {
    name: "webhooks",
    path: `/hooks?${PAGE}`,
    isList: true,
    pick: (hooks) => hooks.map(({ id, active, events, config }) => ({ id, active, events, host: hostOf(config?.url), isTlsChecked: config?.insecure_ssl === "0", hasSecret: Boolean(config?.secret) })),
  },
  { name: "collaborators", path: `/collaborators?${PAGE}`, isList: true, pick: (people) => people.map(({ login, role_name }) => ({ login, role_name })) },
  { name: "dependabotEnabled", path: "/vulnerability-alerts", pick: () => true },
  alertsOf("dependabotAlerts", "/dependabot/alerts", ({ number, security_advisory, dependency }) => ({ id: security_advisory.ghsa_id, cve: security_advisory.cve_id, number, severity: security_advisory.severity, package: dependency.package.name, manifest: dependency.manifest_path })),
  alertsOf("codeScanningAlerts", "/code-scanning/alerts", ({ number, rule, most_recent_instance }) => ({ number, severity: rule.security_severity_level, rule: rule.id, file: most_recent_instance.location.path, line: most_recent_instance.location.start_line })),
  alertsOf("secretScanningAlerts", "/secret-scanning/alerts", ({ number, secret_type }) => ({ number, secret_type })),
];

const read = async ({ name, path, isList, pick }, branch) => {
  const query = name === "secretScanningAlerts" ? "&hide_secret=true" : "";
  const address = `repos/${values.repo}${typeof path === "function" ? path(branch) : path}${query}`;
  try {
    const { stdout } = await run("gh", ["api", "--method", "GET", ...(isList ? ["--paginate", "--slurp"] : []), address], { maxBuffer: MAX_BUFFER, timeout: TIMEOUT_MS });
    const body = stdout.trim() ? JSON.parse(stdout) : undefined;
    return { name, status: STATUS.read, value: pick(isList ? body.flat() : body) };
  } catch (error) {
    const code = /HTTP (\d{3})/.exec(error.stderr ?? "")?.[1];
    const reason = String(error.stderr || error.message).trim().split("\n")[0].replace(/^gh: /, "");
    return { name, status: REFUSED.includes(code) ? STATUS.unavailable : STATUS.failed, reason };
  }
};

const [repositoryCheck, ...otherChecks] = CHECKS;
const repository = await read(repositoryCheck);
if (repository.status !== STATUS.read) {
  console.error(`${values.repo}: ${repository.reason}`);
  process.exit(1);
}
const others = await Promise.all(otherChecks.map((check) => read(check, repository.value.default_branch)));
const checks = [repository, ...others];
const path = resolve(values.out);
writeFileSync(`${path}.tmp`, maskKnownKeys(`${JSON.stringify({ repo: values.repo, readAt: new Date().toISOString(), checks }, null, 2)}\n`), { mode: PRIVATE_FILE_MODE });
renameSync(`${path}.tmp`, path);
for (const { name, status, reason, value } of checks) {
  const detail = status === STATUS.read ? JSON.stringify(value) : reason;
  console.log(maskKnownKeys(`${name}: ${status}, ${detail}`));
}
if (checks.some(({ status }) => status === STATUS.failed)) process.exitCode = EXIT_INCOMPLETE;
