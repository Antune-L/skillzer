import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { countLines, openCheckout } from "./checkout.mjs";
import { hasKnownKey, maskKnownKeys } from "./secretPatterns.mjs";

const MAX_ROWS = 30;
const MAX_TITLE_LENGTH = 90;
const MIN_QUOTE_LENGTH = 8;
const SHORT_SHA_LENGTH = 7;
const PRIVATE_FILE_MODE = 0o600;
const EXIT_REJECTED = 3;
const SKILL_NAME = "oppenheimer-security-review";
const FINDING_ID = /^SEC-\d+$/;
const RUN_NAME = /^(\d{4})(\d{2})(\d{2})T\d{6}Z$/;
const ADVISORY_ID = /\b(?:GHSA(?:-[0-9a-z]{4}){3}|CVE-\d{4}-\d{4,})\b/gi;
const REQUIREMENT_ID = /\bV\d+\.\d+\.\d+\b/g;
const LOCATION = /(?<![\w/.:-])((?:[\w.@()[\]-]+\/)*[\w.()[\]-]+\.[A-Za-z]\w{0,5}):(\d+)\b/g;
const TEST_NAME = /[._-](test|spec)\.|(^|\/)test_|(^|\/)conftest\.py$/i;
const SEVERITIES = ["critical", "high", "medium", "low"];
const EFFORTS = ["small", "medium", "large"];
const PROPOSALS = ["issue", "decide", "you", "accept"];
const STATUSES = ["open", "accepted", "false_alarm", "revoked", "fixed"];
const ISSUE_STATES = ["waiting", "back"];
const PROOF = { tool: "tool", twice: "twice", confirm: "confirm" };
const DISABLED = /\b(disabled|not enabled)\b/i;
const FULL = "full";
const LOCAL_PREFIX = "local__";
const KINDS = [FULL, "incremental"];
const REACHABILITY = "dependency reachability";
const USAGE = `Usage: node report.mjs --state <STATE> --run <RUN> --repo <checkout> [--language fr|en]
Checks every finding of state.json against the code and the files of the run, then writes the report and prints the reply.
Exit status: 0 done, 1 error, ${EXIT_REJECTED} at least one finding is not proven: nothing was written`;

const TEXT = {
  fr: {
    colon: " : ", title: "Audit de sécurité de", status: { complete: "complet", partial: "partiel" }, kind: { full: "tout le code", incremental: "ce qui a changé" },
    counts: (fresh, open) => `${fresh} ${fresh > 1 ? "nouveaux" : "nouveau"}, ${open} à trier`, commit: "Commit", units: (read, total) => `${read} groupes de fichiers relus sur ${total}`, reviewers: (count, model) => `${count} relecteurs, modèle ${model}`, report: "Rapport",
    head: ["N°", "Gravité", "Problème et conséquence", "Où", "Preuve", "Effort", "Proposition"], fresh: "nouveau",
    severity: { critical: "Critique", high: "Élevée", medium: "Moyenne", low: "Faible" }, effort: { small: "Petit", medium: "Moyen", large: "Grand" },
    proposal: { issue: "Issue", decide: "À décider", you: "Vous", accept: "Accepter" }, proof: { tool: "Outil", twice: "Lu deux fois", confirm: "**À confirmer**" },
    legend: "**Preuve.** Lu deux fois : un second relecteur a confirmé dans le code. Outil : un outil a constaté le fait, pas la conséquence. À confirmer : un seul relecteur, ou un fait hors du code. Rien n'a été attaqué ni exécuté.",
    more: (list) => `Autres lignes dans le rapport : ${list}.`, none: "Aucun constat à trier.",
    answer: "Votre réponse", example: "`issues SEC-7`, `accepte SEC-4 jusqu'au 2027-03-31 : outil interne`, `révoqué SEC-9`", publicExample: "`correctif SEC-7` (un fichier privé pour votre agent, sans issue), `accepte SEC-4 jusqu'au 2027-03-31 : outil interne`",
    inIssue: "Déjà dans une issue", fixed: "Corrigé depuis la dernière fois", again: "Déjà vu", asvs: "ASVS", asvsLine: ({ pass, fail, not_applicable, not_verifiable, not_checked, total }) => `${pass} respectées, ${fail} non respectées, ${not_applicable} sans objet, ${not_verifiable} à vérifier à la main, ${not_checked} non vérifiées, sur ${total}`,
    missing: "Non couvert", always: "l'application en marche, la configuration déployée et tout ce qui n'est pas dans le dépôt", assumptions: "Suppositions, à corriger si elles sont fausses",
    noAsvs: "liste ASVS non passée", once: (count) => `${count} exigences ASVS respectées selon un seul relecteur`, disputed: "exigences ASVS où deux relecteurs ne sont pas d'accord", noUnits: "recherche de failles non terminée", passes: "étapes conseillées non faites", otherPasses: "étapes non faites, non conseillées pour ce projet", laterPasses: "étapes réservées à l'audit complet", lastFull: "manque depuis l'audit complet du", skipped: "fichiers laissés de côté", skippedCode: "fichiers rangés avec les tests alors qu'ils n'en ont pas le nom, lus pour la liste ASVS seulement", declined: "consignes refusées par le modèle", noModel: "modèle qui a répondu non vérifié", otherModel: (count, model) => `${count} relecteurs sans réponse du seul modèle ${model}`, noSecrets: "recherche de secrets sans résultat enregistré", noGithub: "réglages GitHub non lus", github: "GitHub", since: "depuis le",
    evidence: "Preuves", said: "Ce que les relecteurs ont écrit", source: "Source", noSource: "aucun relecteur ni outil, à confirmer", fix: "Correction", question: "Question", where: "hors du code",
  },
  en: {
    colon: ": ", title: "Security audit of", status: { complete: "complete", partial: "partial" }, kind: { full: "all the code", incremental: "what changed" },
    counts: (fresh, open) => `${fresh} new, ${open} to sort`, commit: "Commit", units: (read, total) => `${read} of ${total} groups of files read`, reviewers: (count, model) => `${count} reviewers, model ${model}`, report: "Report",
    head: ["Id", "Severity", "Problem and consequence", "Where", "Proof", "Effort", "Proposal"], fresh: "new",
    severity: { critical: "Critical", high: "High", medium: "Medium", low: "Low" }, effort: { small: "Small", medium: "Medium", large: "Large" },
    proposal: { issue: "Issue", decide: "Decide", you: "You", accept: "Accept" }, proof: { tool: "Tool", twice: "Read twice", confirm: "**To confirm**" },
    legend: "**Proof.** Read twice: a second reviewer confirmed it in the code. Tool: a tool observed the fact, not the consequence. To confirm: one reviewer only, or a fact outside the code. Nothing was attacked or run.",
    more: (list) => `Other rows in the report: ${list}.`, none: "No finding to sort.",
    answer: "Your answer", example: "`issues SEC-7`, `accept SEC-4 until 2027-03-31: internal tool`, `revoked SEC-9`", publicExample: "`fix SEC-7` (a private file for your agent, without an issue), `accept SEC-4 until 2027-03-31: internal tool`",
    inIssue: "Already in an issue", fixed: "Fixed since last time", again: "Seen again", asvs: "ASVS", asvsLine: ({ pass, fail, not_applicable, not_verifiable, not_checked, total }) => `${pass} pass, ${fail} fail, ${not_applicable} not applicable, ${not_verifiable} to check by hand, ${not_checked} not checked, of ${total}`,
    missing: "Not covered", always: "the running application, the deployed configuration and everything outside the repository", assumptions: "Assumptions, correct them if they are wrong",
    noAsvs: "ASVS list not done", once: (count) => `${count} ASVS requirements pass for one reviewer only`, disputed: "ASVS requirements where two reviewers disagree", noUnits: "search for defects not finished", passes: "advised steps not done", otherPasses: "steps not done, not advised for this project", laterPasses: "steps kept for the full audit", lastFull: "missing since the full audit of", skipped: "files left out", skippedCode: "files put with the tests without the name of one, read for the ASVS list only", declined: "prompts that the model declined", noModel: "model that answered not verified", otherModel: (count, model) => `${count} reviewers not answered by ${model} alone`, noSecrets: "search for secrets without a saved result", noGithub: "GitHub settings not read", github: "GitHub", since: "since",
    evidence: "Evidence", said: "What the reviewers wrote", source: "Source", noSource: "no reviewer and no tool, to confirm", fix: "Fix", question: "Question", where: "outside the code",
  },
};

const { values } = parseArgs({ options: { state: { type: "string" }, run: { type: "string" }, repo: { type: "string" }, language: { type: "string", default: "en" } } });

const listOf = (value) => (Array.isArray(value) ? value : []);
const isText = (value) => typeof value === "string" && value.trim() !== "";
const readJson = (path) => (existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : undefined);
const squash = (text) => text.replace(/\s+/g, " ").trim();
const cell = (text) => squash(String(text)).replaceAll("|", "\\|");
const placeOf = ({ file, line }) => `${file}:${line}`;
const byRank = (ranks, key) => (left, right) => ranks.indexOf(left[key]) - ranks.indexOf(right[key]);

const openRun = (path) => ({
  name: basename(path),
  final: readJson(join(path, "final.json")),
  plan: readJson(join(path, "plan", "plan.json")),
  advise: readJson(join(path, "advise.json")),
  deps: readJson(join(path, "deps", "deps.json")),
  github: readJson(join(path, "github.json")),
  prepare: readJson(join(path, "prepare.json")),
  models: readJson(join(path, "models.json")),
  declined: existsSync(join(path, "declined")) ? readdirSync(join(path, "declined")) : [],
});

const githubCheck = (run, name) => run.github?.checks.find((check) => check.name === name);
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

const checkFix = (entry, repo) => (entry?.deleted === true && isText(entry.file) && !repo.files.has(entry.file) ? undefined : checkQuote(entry, repo));

const REVIEW_LISTS = ["findings", "primitives", "open"];
const SOURCE_CHECKS = {
  review: ({ id }, run) => {
    if (!run.final) return { problem: `final.json of the run ${run.name} is missing` };
    if (listOf(run.final.refuted).some((item) => item.id === id)) return { problem: `${id} was refuted by the second check` };
    const list = REVIEW_LISTS.find((name) => listOf(run.final[name]).some((item) => item.id === id));
    if (!list) return { problem: `${id} is not in final.json of the run ${run.name}` };
    const found = run.final[list].find((item) => item.id === id);
    const isConfirmed = list === "primitives" || (found.check?.verdict === "confirmed" && !found.holds_if);
    return { proof: isConfirmed ? PROOF.twice : PROOF.confirm, files: found.file ? [found.file] : [], severity: found.severity, said: found.title ?? found.claim ?? found.decides };
  },
  asvs: ({ id }, _run, ledger) => {
    const requirement = ledger?.requirements.find((item) => item.id === id);
    if (requirement?.status !== "fail") return { problem: `${id} is ${requirement?.status ?? "unknown"} in asvs.json, not fail` };
    return { proof: requirement.confirmed ? PROOF.twice : PROOF.confirm, files: requirement.evidence.map(({ file }) => file), said: requirement.note };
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
  const reviews = levelsOf("review");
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
  return fixes.length === 0 ? ["fixed without fix_evidence"] : fixes.map((entry) => checkFix(entry, repo)).filter(Boolean);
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
    ...(isText(finding.issue) ? oneOf(finding, "issue_state", ISSUE_STATES) : []),
    ...(evidence.length === 0 && !isOutsideCode ? ["no evidence: quote the code"] : []),
    ...evidence.map((entry) => checkQuote(entry, repo)).filter(Boolean),
    ...checkText(finding, repo, runs, ledger),
  ];
  return { ...finding, evidence, sources, problems, proof };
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

const countAsvs = (ledger) => {
  const count = (status) => ledger.requirements.filter((item) => item.status === status).length;
  return { total: ledger.requirements.length, pass: count("pass"), fail: count("fail"), not_applicable: count("not_applicable"), not_verifiable: count("not_verifiable"), not_checked: count("not_checked"), once: ledger.requirements.filter((item) => item.status === "pass" && !item.confirmed && !item.disputed).length, disputed: ledger.requirements.filter((item) => item.disputed).map(({ id }) => id) };
};

const readCoverage = ({ run, ledger, state, kind, lastFull, isLocal, text }) => {
  const { final, plan, models } = run;
  const advised = listOf(run.advise?.steps).map(({ step }) => step);
  const passes = final ? listOf(final.runs ?? [final]).map(({ steps }) => listOf(steps?.not_run)) : [];
  const notRun = listOf(passes[0]).filter((label) => passes.every((list) => list.includes(label)));
  const units = listOf(final?.coverage?.runs ?? [final?.coverage]).filter(Boolean);
  const isAdvised = (label) => advised.some((step) => step.startsWith(label)) || (label === REACHABILITY && listOf(run.deps?.advisories).length > 0);
  const missed = notRun.filter(isAdvised);
  const optional = notRun.filter((label) => !missed.includes(label));
  const isFull = kind === FULL;
  const failedGithub = listOf(run.github?.checks).filter(({ status }) => status === "failed");
  const closedGithub = Object.entries(Object.groupBy(listOf(run.github?.checks).filter(({ status }) => status === "unavailable"), ({ reason }) => reason));
  const skippedTests = listOf(plan?.skipped?.test?.files).filter((file) => !TEST_NAME.test(file));
  const asvs = ledger && countAsvs(ledger);
  const failures = [
    ...(final ? listOf(final.gaps) : [text.noUnits]),
    ...(isFull && missed.length > 0 ? [`${text.passes}${text.colon}${missed.join(", ")}`] : []),
    ...(asvs ? [] : [text.noAsvs]),
    ...(asvs?.not_checked > 0 ? [`${text.asvs}${text.colon}${text.asvsLine(asvs)}`] : []),
    ...(run.declined.length > 0 ? [`${text.declined}${text.colon}${run.declined.join(", ")}`] : []),
    ...(models ? [] : [text.noModel]),
    ...(models?.others.length > 0 ? [text.otherModel(models.others.length, models.expected)] : []),
    ...(run.prepare ? listOf(run.prepare.gaps) : [text.noSecrets]),
    ...failedGithub.map(({ name, reason }) => `${text.github}, ${name}${text.colon}${reason}`),
    ...(run.github || isLocal ? [] : [text.noGithub]),
    ...listOf(state.gaps).map(({ what, since }) => `${what} (${text.since} ${since})`),
    ...(isFull ? [] : listOf(lastFull?.failures).map((failure) => `${text.lastFull} ${lastFull.date}${text.colon}${failure}`)),
  ];
  const limits = [
    ...(asvs?.once > 0 ? [text.once(asvs.once)] : []),
    ...(asvs?.disputed.length > 0 ? [`${text.disputed}${text.colon}${asvs.disputed.join(", ")}`] : []),
    ...(isLocal && !run.github ? [text.noGithub] : []),
    ...(skippedTests.length > 0 ? [`${text.skippedCode}${text.colon}${skippedTests.map((file) => `\`${file}\``).join(", ")}`] : []),
    ...(plan ? [`${text.skipped}${text.colon}${Object.entries(plan.skipped ?? {}).map(([reason, { count }]) => `${count} ${reason}`).join(", ")}`] : []),
    ...listOf(state.limits),
    ...(!isFull && missed.length > 0 ? [`${text.laterPasses}${text.colon}${missed.join(", ")}`] : []),
    ...(optional.length > 0 ? [`${text.otherPasses}${text.colon}${optional.join(", ")}`] : []),
    ...closedGithub.map(([reason, checks]) => `${text.github}, ${checks.map(({ name }) => name).join(", ")}${text.colon}${reason}`),
    text.always,
  ];
  return { asvs, failures, limits, status: failures.length === 0 ? "complete" : "partial", read: units.length > 0 ? Math.max(...units.map(({ units_reviewed }) => units_reviewed)) : 0, total: units.length > 0 ? Math.max(...units.map(({ units_total }) => units_total)) : listOf(plan?.units).length };
};

const toRow = (finding, text, isFresh) => {
  const where = finding.evidence.length > 0 ? finding.evidence.slice(0, 2).map((entry) => `\`${placeOf(entry)}\``).join(", ") : finding.secret ? `\`${finding.secret.file}\`, commit \`${finding.secret.commit.slice(0, SHORT_SHA_LENGTH)}\`` : text.where;
  const proposal = finding.proposal === "decide" ? `${text.proposal.decide}${text.colon}${finding.question}` : text.proposal[finding.proposal];
  const problem = [finding.title, finding.consequence, finding.note].filter(isText).map((part) => part.trim().replace(/\.$/, "")).join(". ");
  return `| ${[`${finding.id}${isFresh ? ` ${text.fresh}` : ""}`, text.severity[finding.severity], problem, where, text.proof[finding.proof], text.effort[finding.effort], proposal].map(cell).join(" | ")} |`;
};

const toDetails = (finding, text) => {
  const sources = finding.sources.map(({ kind, id, run }) => [kind, id, run].filter(Boolean).join(" "));
  const said = finding.sources.filter((source) => isText(source.said)).map((source) => `- ${source.id}${text.colon}${squash(source.said)}`);
  const quotes = finding.evidence.map((entry) => `- \`${placeOf(entry)}\`${text.colon}\`${squash(entry.quote).replaceAll("`", "'")}\``);
  return [
    `### ${finding.id}, ${text.severity[finding.severity]}${text.colon}${finding.title}\n`,
    `${finding.consequence}\n`,
    ...(isText(finding.fix) ? [`**${text.fix}.** ${finding.fix}\n`] : []),
    ...(isText(finding.question) ? [`**${text.question}.** ${finding.question}\n`] : []),
    `**${text.source}.** ${text.proof[finding.proof].replaceAll("*", "")}, ${sources.join(" ; ") || text.noSource}\n`,
    ...(said.length > 0 ? [`**${text.said}.**\n`, ...said, ""] : []),
    ...(quotes.length > 0 ? [`**${text.evidence}.**\n`, ...quotes, ""] : []),
  ].join("\n");
};

const main = () => {
  if (!values.state || !values.run || !values.repo || !Object.hasOwn(TEXT, values.language)) throw new Error(USAGE);
  const text = TEXT[values.language];
  const statePath = resolve(values.state);
  const state = readJson(join(statePath, "state.json"));
  if (!state) throw new Error(`${join(statePath, "state.json")} is missing`);
  const [, year, month, day] = RUN_NAME.exec(basename(resolve(values.run))) ?? [];
  if (!year) throw new Error("--run must end with a date such as 20261225T080000Z");
  const date = `${year}-${month}-${day}`;
  const repo = openCheckout(values.repo);
  const run = { ...openRun(resolve(values.run)), date };
  const opened = new Map([[run.name, run]]);
  const runs = (name = run.name) => {
    const path = join(statePath, "runs", basename(name));
    if (!opened.has(name) && existsSync(path)) opened.set(name, openRun(path));
    return opened.get(name);
  };
  const ledger = readJson(join(statePath, "asvs.json"));
  if (run.final?.commit && run.final.commit !== repo.commit) throw new Error("The checkout is not at the commit of the run");
  const dates = new Set([...readdirSync(join(statePath, "runs")), run.name].map((name) => RUN_NAME.exec(name)).filter(Boolean).map(([, ...parts]) => parts.join("-")));
  const findings = listOf(state.findings).map((finding) => checkFinding(finding, { repo, runs, ledger, dates, date }));
  const problems = [...findings.flatMap(({ id, problems }) => problems.map((problem) => `${id}: ${problem}`)), ...checkDuplicates(findings)];
  if (problems.length > 0) {
    console.log(maskKnownKeys(`${problems.length} problems, no report written:\n${problems.map((problem) => `- ${problem}`).join("\n")}`));
    process.exitCode = EXIT_REJECTED;
    return;
  }
  const kind = state.current_run?.kind;
  if (!KINDS.includes(kind)) throw new Error(`current_run.kind must be ${KINDS.join(" or ")}`);
  const isLocal = basename(statePath).startsWith(LOCAL_PREFIX);
  const lastFullPath = join(statePath, "last-full.json");
  const lastFull = readJson(lastFullPath);
  const coverage = readCoverage({ run, ledger, state, kind, lastFull, isLocal, text });
  const open = findings.filter(({ status }) => status === "open").sort(byRank(EFFORTS, "effort")).sort(byRank(SEVERITIES, "severity"));
  const waiting = open.filter(({ issue, issue_state }) => isText(issue) && issue_state === "waiting");
  const rows = open.filter((finding) => !waiting.includes(finding));
  const isFresh = ({ first_seen }) => first_seen === date;
  const fixed = findings.filter(({ status, fixed_at }) => status === "fixed" && fixed_at === date);
  const hidden = Object.entries(Object.groupBy(rows.slice(MAX_ROWS), ({ severity }) => severity)).map(([severity, items]) => `${items.length} ${text.severity[severity].toLowerCase()}`);
  const isPublic = githubCheck(run, "repository")?.value?.isPrivate === false;
  const reportPath = join(statePath, "reports", `${run.name}.md`);
  const facts = [`${text.commit} \`${repo.commit.slice(0, SHORT_SHA_LENGTH)}\``, text.units(coverage.read, coverage.total), ...(run.models ? [text.reviewers(run.models.agents, run.models.expected)] : [])];
  const table = (items) => [`| ${text.head.join(" | ")} |`, `|${"---|".repeat(text.head.length)}`, ...items.map((finding) => toRow(finding, text, isFresh(finding)))];
  const line = (label, items) => (items.length > 0 ? [`**${label}${text.colon.trimEnd()}** ${items.join(" ; ")}`] : []);
  const header = [`**${text.title} \`${state.repository ?? run.github?.repo ?? basename(statePath).replace("__", "/")}\`${text.colon}${text.status[coverage.status]}** (${text.kind[kind] ?? kind}), ${text.counts(rows.filter(isFresh).length, rows.length)}`, `${facts.join(", ")}.`];
  const footer = [
    ...line(text.inIssue, waiting.map(({ id, issue, note }) => [id, issue, note].filter(isText).join(", "))),
    ...line(text.fixed, fixed.map(({ id, title }) => `${id}, ${title}`)),
    ...line(text.again, listOf(state.seen_again)),
    ...(coverage.asvs ? line(text.asvs, [text.asvsLine(coverage.asvs)]) : []),
    `**${text.missing}${text.colon.trimEnd()}**`,
    ...[...coverage.failures, ...coverage.limits].map((gap) => `- ${squash(gap)}`),
    ...(listOf(state.assumptions).length > 0 ? ["", ...line(text.assumptions, state.assumptions)] : []),
  ];
  const reply = [
    ...header,
    `${text.report}${text.colon}${reportPath}\n`,
    ...(rows.length > 0 ? [...table(rows.slice(0, MAX_ROWS)), "", ...(hidden.length > 0 ? [`${text.more(hidden.join(", "))}\n`] : []), `${text.legend}\n`, `**${text.answer}** (skill \`${SKILL_NAME}\`)${text.colon}${isPublic || isLocal ? text.publicExample : text.example}\n`] : [`${text.none}\n`]),
    ...footer,
  ];
  const report = [`# ${text.title} ${date}\n`, ...header, "", ...table(open), "", `${text.legend}\n`, ...open.map((finding) => toDetails(finding, text)), ...footer];
  mkdirSync(join(statePath, "reports"), { recursive: true });
  writeFileSync(reportPath, maskKnownKeys(`${report.join("\n")}\n`), { mode: PRIVATE_FILE_MODE });
  if (kind === FULL) writeFileSync(lastFullPath, maskKnownKeys(`${JSON.stringify({ date, run: run.name, failures: coverage.failures }, null, 2)}\n`), { mode: PRIVATE_FILE_MODE });
  console.log(maskKnownKeys(reply.join("\n")));
};

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
