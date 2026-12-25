import { existsSync, readdirSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { countLines, openCheckout } from "./checkout.mjs";
import { isText, listOf, placeOf, readJson, sha256, squash } from "./replies.mjs";
import { hasKnownKey } from "./secretPatterns.mjs";

const MAX_TITLE_LENGTH = 90;
const MIN_QUOTE_LENGTH = 8;
const FINDING_ID = /^SEC-\d+$/;
const RUN_NAME = /^(\d{4})(\d{2})(\d{2})T\d{6}Z$/;
const ADVISORY_ID = /\b(?:GHSA(?:-[0-9a-z]{4}){3}|CVE-\d{4}-\d{4,})\b/gi;
const REQUIREMENT_ID = /\bV\d+\.\d+\.\d+\b/g;
const LOCATION = /(?<![\w/.:-])((?:[\w.@()[\]-]+\/)*[\w.()[\]-]+\.[A-Za-z]\w{0,5}):(\d+)\b/g;
const TEST_NAME = /[._-](test|spec)\.|(^|\/)test_|(^|\/)conftest\.py$/i;
const STATUSES = ["open", "accepted", "false_alarm", "revoked", "fixed"];
const ISSUE_STATES = ["waiting", "back"];
const DISABLED = /\b(disabled|not enabled)\b/i;
const REFUTED = "refuted";
const CONFIRMED = "confirmed";

export const SEVERITIES = ["critical", "high", "medium", "low"];
export const EFFORTS = ["small", "medium", "large"];
const PROPOSALS = ["issue", "decide", "you", "accept"];
export const CLAIM = { holds: "holds", strong: "too_strong", wrong: "wrong" };
export const FIX = { complete: "complete", incomplete: "incomplete", harmful: "harmful", none: "none" };
export const WORK = { one: "one", several: "several" };
const PROOF = { tool: "tool", twice: "twice", confirm: "confirm" };

export const shippedTestFiles = (plan) => listOf(plan?.skipped?.test?.files).filter((file) => !TEST_NAME.test(file));

const openRun = (path) => ({
  path,
  name: basename(path),
  final: readJson(join(path, "final.json")),
  plan: readJson(join(path, "plan", "plan.json")),
  advise: readJson(join(path, "advise.json")),
  deps: readJson(join(path, "deps", "deps.json")),
  data: readJson(join(path, "data.json")),
  github: readJson(join(path, "github.json")),
  prepare: readJson(join(path, "prepare.json")),
  models: readJson(join(path, "models.json")),
  declined: existsSync(join(path, "declined")) ? readdirSync(join(path, "declined")) : [],
});

export const githubCheck = (run, name) => run.github?.checks.find((check) => check.name === name);
const advisoryIds = (run) => {
  const fromDeps = listOf(run.deps?.advisories).flatMap(({ id, aliases }) => [id, ...listOf(aliases)]);
  const fromGithub = listOf(githubCheck(run, "dependabotAlerts")?.value).flatMap(({ id, cve }) => [id, cve]);
  return [...fromDeps, ...fromGithub].filter(Boolean).map((id) => id.toUpperCase());
};

const checkQuote = (entry, repo) => {
  if (!isText(entry?.file) || !repo.files.has(entry.file)) return `${entry?.file ?? "an entry without a file"} is not in the repository`;
  if (!isText(entry.quote) || squash(entry.quote).length < MIN_QUOTE_LENGTH) return `${entry.file}: quote the code, ${MIN_QUOTE_LENGTH} characters or more`;
  if (hasKnownKey(entry.quote)) return `${entry.file}: the quote holds a secret`;
  const lines = repo.read(entry.file).toString("utf8").split("\n").map(squash);
  const quoted = entry.quote.split("\n").map(squash).filter(Boolean);
  const isAt = (index) => {
    const following = lines.slice(index).filter(Boolean);
    return lines[index] !== "" && quoted.every((text, offset) => (offset === 0 || offset === quoted.length - 1 ? following[offset]?.includes(text) : following[offset] === text));
  };
  if (isAt(entry.line - 1)) return undefined;
  const found = lines.findIndex((_, index) => isAt(index));
  return found === -1 ? `${placeOf(entry)}: this code is not in the file` : `${placeOf(entry)}: this code is at line ${found + 1}`;
};

const checkDeletion = (entry, repo) => (entry?.deleted === true && isText(entry.file) && !repo.files.has(entry.file) ? undefined : checkQuote(entry, repo));

const REVIEW_LISTS = ["findings", "primitives", "open"];
const SOURCE_CHECKS = {
  review: ({ id }, run) => {
    if (!run.final) return { problem: `final.json of the run ${run.name} is missing` };
    if (listOf(run.final.refuted).some((item) => item.id === id)) return { problem: `${id} was refuted by the second check` };
    const list = REVIEW_LISTS.find((name) => listOf(run.final[name]).some((item) => item.id === id));
    if (!list) return { problem: `${id} is not in final.json of the run ${run.name}` };
    const found = run.final[list].find((item) => item.id === id);
    const isConfirmed = list === "primitives" || (found.check?.verdict === CONFIRMED && !found.holds_if);
    return { proof: isConfirmed ? PROOF.twice : PROOF.confirm, files: found.file ? [found.file] : [], severity: found.severity, said: [found.title ?? found.claim ?? found.decides, found.holds_if && `(only if: ${found.holds_if})`, found.check?.reason].filter(isText).join(" ") };
  },
  data: ({ id }, run) => {
    const found = listOf(run.data?.findings).find((item) => item.id === id);
    if (!found) return { problem: `${id} is not in data.json of the run ${run.name}` };
    if (found.check?.verdict === REFUTED) return { problem: `${id} was refuted by the second check` };
    const isConfirmed = found.check?.verdict === CONFIRMED && !isText(found.depends_on);
    return { proof: isConfirmed ? PROOF.twice : PROOF.confirm, files: found.evidence.map(({ file }) => file), severity: found.severity, said: [found.trigger, found.result, found.depends_on, found.check?.note].filter(isText).join(" ") };
  },
  asvs: ({ id }, _run, ledger) => {
    const requirement = ledger?.requirements.find((item) => item.id === id);
    if (requirement?.status !== "fail") return { problem: `${id} is ${requirement?.status ?? "unknown"} in asvs.json, not fail` };
    return { proof: requirement.confirmed ? PROOF.twice : PROOF.confirm, files: requirement.evidence.map(({ file }) => file), text: requirement.text, said: [requirement.note, requirement.disputed && `(${requirement.disputed.status}: ${requirement.disputed.note})`].filter(Boolean).join(" ") };
  },
  advisory: ({ id }, run) => (advisoryIds(run).includes(String(id).toUpperCase()) ? { proof: PROOF.tool } : { problem: `${id} is not in the tool output of the run ${run.name}` }),
  github: ({ id }, run) => {
    const check = githubCheck(run, id);
    if (!check || check.status === "failed") return { problem: `${id} is not an answer of GitHub in the run ${run.name}` };
    if (check.status === "unavailable" && !DISABLED.test(check.reason)) return { problem: `${id} could not be read (${check.reason}): this proves nothing` };
    return { proof: PROOF.tool };
  },
  secret: ({ id }, run, _ledger, finding) => {
    const isKnown = listOf(run.prepare?.secrets).some(({ rule, file, commit }) => rule === finding.secret?.rule && file === finding.secret?.file && commit === finding.secret?.commit);
    return isKnown ? { proof: PROOF.tool } : { problem: `the secret ${id ?? ""} is not in prepare.json of the run ${run.name}` };
  },
  person: ({ id }) => (isText(id) ? { proof: PROOF.confirm } : { problem: "name the person who reported it" }),
};

const checkSource = (source, finding, runs, ledger) => {
  if (!Object.hasOwn(SOURCE_CHECKS, source?.kind ?? "")) return { problem: `unknown source kind ${source?.kind}` };
  const run = runs(source.run);
  if (!run) return { ...source, problem: `the run ${source.run} is missing` };
  const checked = { ...source, ...SOURCE_CHECKS[source.kind](source, run, ledger, finding) };
  const isLinked = !checked.files?.length || listOf(finding.evidence).some(({ file }) => checked.files.includes(file));
  return checked.problem || isLinked ? checked : { ...checked, problem: `${source.id} is about ${[...new Set(checked.files)].join(", ")}: quote one of these files` };
};

const proofOf = (sources) => {
  const levelsOf = (kind) => sources.filter((source) => source.kind === kind).map(({ proof }) => proof);
  const reviews = [...levelsOf("review"), ...levelsOf("data")];
  const requirements = levelsOf("asvs");
  if (reviews.length > 0) return reviews.includes(PROOF.twice) ? PROOF.twice : PROOF.confirm;
  if (requirements.length > 0) return requirements.every((level) => level === PROOF.twice) ? PROOF.twice : PROOF.confirm;
  return sources.some(({ proof }) => proof === PROOF.tool) ? PROOF.tool : PROOF.confirm;
};

const checkSeverity = (finding, sources) => {
  const reported = sources.map(({ severity }) => SEVERITIES.indexOf(severity)).filter((rank) => rank !== -1);
  if (reported.length === 0 || SEVERITIES.indexOf(finding.severity) >= Math.min(...reported)) return [];
  return [`severity is above the one of its reviewers, ${SEVERITIES[Math.min(...reported)]}`];
};

const checkFixed = (finding, { repo, dates, date }) => {
  if (!dates.has(finding.fixed_at)) return ["fixed_at must be the date of a run"];
  if (finding.fixed_at !== date) return [];
  const fixes = listOf(finding.fix_evidence);
  return fixes.length === 0 ? ["fixed without fix_evidence"] : fixes.map((entry) => checkDeletion(entry, repo)).filter(Boolean);
};

const checkText = (finding, repo, runs, ledger) => {
  const text = [finding.title, finding.consequence, finding.fix, finding.question, finding.note].filter(isText).join("\n");
  const known = new Set([undefined, ...listOf(finding.sources).map(({ run }) => run)].flatMap((name) => advisoryIds(runs(name) ?? {})));
  const requirements = new Set(listOf(ledger?.requirements).map(({ id }) => id));
  const advisories = [...text.matchAll(ADVISORY_ID)].map(([id]) => id).filter((id) => !known.has(id.toUpperCase())).map((id) => `${id} comes from no tool of this audit`);
  const unknown = [...text.matchAll(REQUIREMENT_ID)].map(([id]) => id).filter((id) => !requirements.has(id)).map((id) => `${id} is not an ASVS requirement`);
  const places = [...text.matchAll(LOCATION)]
    .filter(([, file]) => file.includes("/") || repo.files.has(file))
    .filter(([, file, line]) => !repo.files.has(file) || Number(line) < 1 || Number(line) > countLines(repo.read(file).toString("utf8")))
    .map(([place]) => `${place} does not exist`);
  return [...advisories, ...unknown, ...places, ...(hasKnownKey(text) ? ["the text holds a secret"] : [])];
};

const textHash = ({ title, consequence, fix, evidence }) => sha256(JSON.stringify([title, consequence, fix ?? "", listOf(evidence).map(({ file, quote }) => [file, squash(String(quote ?? ""))])]));
const readingOf = (finding, hash) => (finding.final_check?.hash === hash ? finding.final_check : undefined);
export const hasRemark = (reading) => reading !== undefined && (reading.claim !== CLAIM.holds || ![FIX.complete, FIX.none].includes(reading.fix) || reading.work === WORK.several);

const oneOf = (finding, key, allowed) => (allowed.includes(finding[key]) ? [] : [`${key} must be ${allowed.join(", ")}`]);

const checkFinding = (finding, context) => {
  const { repo, runs, ledger } = context;
  if (!FINDING_ID.test(finding.id ?? "")) return { ...finding, problems: ["id must look like SEC-7"] };
  if (finding.status === "fixed") return { ...finding, problems: checkFixed(finding, context) };
  if (finding.status !== "open") return { ...finding, problems: oneOf(finding, "status", STATUSES) };
  const sources = listOf(finding.sources).map((source) => checkSource(source, finding, runs, ledger));
  const evidence = listOf(finding.evidence);
  const isOutsideCode = sources.length > 0 && listOf(finding.sources).every(({ kind }) => kind === "github" || kind === "secret");
  const proof = proofOf(sources);
  const hash = textHash(finding);
  const reading = readingOf(finding, hash);
  const problems = [
    ...sources.map(({ problem }) => problem).filter(Boolean),
    ...oneOf(finding, "severity", SEVERITIES),
    ...oneOf(finding, "effort", EFFORTS),
    ...oneOf(finding, "proposal", PROPOSALS),
    ...(isText(finding.title) && finding.title.length <= MAX_TITLE_LENGTH ? [] : [`title: 1 to ${MAX_TITLE_LENGTH} characters`]),
    ...(isText(finding.consequence) ? [] : ["consequence is empty"]),
    ...((finding.proposal === "decide" || proof === PROOF.confirm) && !isText(finding.question) ? ["a finding to decide or to confirm needs its question"] : []),
    ...checkSeverity(finding, sources),
    ...(finding.proposal === "issue" && !isText(finding.fix) ? ["a finding for an issue needs its fix"] : []),
    ...(finding.proposal === "issue" && proof === PROOF.confirm && !isText(finding.decision) ? ["not confirmed: propose decide, with the question that settles it"] : []),
    ...(finding.proposal === "issue" && hasRemark(reading) && !isText(finding.decision) && !isText(finding.issue) ? [`the final reader disagrees, so it cannot be an issue yet: ${reading.note}`] : []),
    ...(isText(finding.issue) ? oneOf(finding, "issue_state", ISSUE_STATES) : []),
    ...(evidence.length === 0 && !isOutsideCode ? ["no evidence: quote the code"] : []),
    ...evidence.map((entry) => checkQuote(entry, repo)).filter(Boolean),
    ...checkText(finding, repo, runs, ledger),
  ];
  return { ...finding, evidence, sources, problems, proof, hash, reading };
};

const checkDuplicates = (findings) => {
  const ids = findings.map(({ id }) => id);
  const twice = ids.filter((id, index) => ids.indexOf(id) !== index).map((id) => `${id}: this number is used twice`);
  const open = findings.filter(({ status }) => status === "open");
  const same = open.flatMap((finding, index) =>
    open.slice(index + 1).filter((other) => squash(other.title ?? "").toLowerCase() === squash(finding.title ?? "").toLowerCase()).map((other) => `${finding.id} and ${other.id} have the same title: join them`),
  );
  return [...twice, ...same];
};

export const openAudit = ({ state: statePath, run: runPath, repo: repoPath }) => {
  const root = resolve(statePath);
  const state = readJson(join(root, "state.json"));
  if (!state) throw new Error(`${join(root, "state.json")} is missing`);
  const [, year, month, day] = RUN_NAME.exec(basename(resolve(runPath))) ?? [];
  if (!year) throw new Error("--run must end with a date such as 20261225T080000Z");
  const date = `${year}-${month}-${day}`;
  const repo = openCheckout(repoPath);
  const run = openRun(resolve(runPath));
  if (run.final?.commit && run.final.commit !== repo.commit) throw new Error("The checkout is not at the commit of the run");
  const opened = new Map([[run.name, run]]);
  const runs = (name = run.name) => {
    const path = join(root, "runs", basename(name));
    if (!opened.has(name) && existsSync(path)) opened.set(name, openRun(path));
    return opened.get(name);
  };
  const ledger = readJson(join(root, "asvs.json"));
  const dates = new Set([...readdirSync(join(root, "runs")), run.name].map((name) => RUN_NAME.exec(name)).filter(Boolean).map(([, ...parts]) => parts.join("-")));
  const findings = listOf(state.findings).map((finding) => checkFinding(finding, { repo, runs, ledger, dates, date }));
  const problems = [...findings.flatMap(({ id, problems: list }) => list.map((problem) => `${id}: ${problem}`)), ...checkDuplicates(findings)];
  return { root, state, repo, run, ledger, date, findings, problems };
};
