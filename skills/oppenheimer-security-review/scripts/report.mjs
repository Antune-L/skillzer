import { globSync } from "node:fs";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import { EFFORTS, SEVERITIES, githubCheck, hasRemark, openAudit, shippedTestFiles } from "./proof.mjs";
import { isText, listOf, placeOf, readJson, squash, writeJson, writePrivate } from "./replies.mjs";
import { maskKnownKeys } from "./secretPatterns.mjs";

const SHORT_SHA_LENGTH = 7;
const PLACES_IN_ROW = 2;
const EXIT_REJECTED = 3;
const SKILL_NAME = "oppenheimer-security-review";
const FULL = "full";
const LOCAL_PREFIX = "local__";
const KINDS = [FULL, "incremental"];
const REACHABILITY = "dependency reachability";
const DECISION = { reachable: "defect", unreachable: "no-defect", unsettled: "unsettled", left: "left" };
const ADVISORY_ITEM = "A-";
const USAGE = `Usage: node report.mjs --state <STATE> --run <RUN> --repo <checkout> [--language fr|en]
Checks every finding of state.json against the code and the files of the run, then writes the report and prints the reply.
The language is the one of state.json when the option is absent.
Exit status: 0 done, 1 error, ${EXIT_REJECTED} at least one finding is not proven: nothing was written`;

const TEXT = {
  fr: {
    colon: " : ", title: "Audit de sécurité de", status: { complete: "complet", partial: "partiel" }, kind: { full: "tout le code", incremental: "ce qui a changé" },
    counts: (fresh, open, accept) => `${fresh} ${fresh > 1 ? "nouveaux" : "nouveau"}, ${open} à trier${accept > 0 ? `, ${accept} à accepter ou non` : ""}`, commit: "Commit", units: (read, total) => `${read} groupes de fichiers relus sur ${total}`, reviewers: (count, model) => `${count} relecteurs, modèle ${model}`, report: "Rapport",
    head: ["N°", "Gravité", "Problème et conséquence", "Où", "Preuve", "Effort", "Proposition"], fresh: "nouveau",
    severity: { critical: "Critique", high: "Élevée", medium: "Moyenne", low: "Faible" }, effort: { small: "Petit", medium: "Moyen", large: "Grand" },
    proposal: { issue: "Issue", decide: "À décider", you: "Vous", accept: "Accepter" }, proof: { tool: "Outil", twice: "Lu deux fois", confirm: "**À confirmer**" },
    legend: "**Preuve.** Lu deux fois : un second relecteur a confirmé dans le code. Outil : un outil a constaté le fait, pas la conséquence. À confirmer : un seul relecteur, ou un fait hors du code. Rien n'a été attaqué ni exécuté.",
    security: "Sécurité", data: "Fiabilité des données (sans attaquant)", acceptable: "Proposé : accepter. Rien n'est accepté sans votre réponse", remark: "Réserve du dernier relecteur", none: "Aucun constat à trier.",
    answer: "Votre réponse", example: "`issues SEC-7`, `accepte SEC-4 jusqu'au 2027-03-31 : outil interne`, `révoqué SEC-9`", publicExample: "`correctif SEC-7` (un fichier privé pour votre agent, sans issue), `accepte SEC-4 jusqu'au 2027-03-31 : outil interne`",
    inIssue: "Déjà dans une issue", fixed: "Corrigé depuis la dernière fois", again: "Déjà vu", asvs: "ASVS", asvsLine: ({ pass, fail, not_applicable, not_verifiable, not_checked, total }) => `${pass} respectées, ${fail} non respectées, ${not_applicable} sans objet, ${not_verifiable} à vérifier à la main, ${not_checked} non vérifiées, sur ${total}`,
    missing: "Non couvert", always: "l'application en marche, la configuration déployée et tout ce qui n'est pas dans le dépôt", assumptions: "Suppositions, à corriger si elles sont fausses",
    noAsvs: "liste ASVS non passée", once: (count) => `${count} exigences ASVS respectées selon un seul relecteur`, disputed: "exigences ASVS où deux relecteurs ne sont pas d'accord", noUnits: "recherche de failles non terminée", passes: "étapes conseillées non faites", otherPasses: "étapes non faites, non conseillées pour ce projet", laterPasses: "étapes réservées à l'audit complet", lastFull: "manque depuis l'audit complet du", skipped: "fichiers laissés de côté", skippedCode: "fichiers rangés avec les tests alors qu'ils n'en ont pas le nom, donnés à aucun groupe de la recherche de failles", declined: "consignes refusées par le modèle", noModel: "modèle qui a répondu non vérifié", otherModel: (count, model) => `${count} relecteurs sans réponse du seul modèle ${model}`, noSecrets: "recherche de secrets sans résultat enregistré", noGithub: "réglages GitHub non lus", github: "GitHub", since: "depuis le",
    noData: "fiabilité des données non relue", dataOnce: (ids) => `problèmes de données non relus par un second relecteur${ids}`, dataMissing: "fiabilité des données", unread: "lignes dont le texte final n'a pas été relu",
    dependencies: "Dépendances", dependencyLine: ({ total, packages, reachable, unreachable, unsettled, left }) => `${total} alertes publiées sur ${packages} paquets : ${reachable} atteignables dans ce projet, ${unreachable} écartées par un relecteur, ${unsettled} non tranchées, ${left} non examinées`,
    dependencyHead: ["Paquet", "Version", "Corrigée en", "Alerte", "Avis du relecteur", "Raison"], decision: { defect: "Atteignable", "no-defect": "Écartée", unsettled: "**Non tranchée**", left: "Non examinée" },
    passed: "Vérifié et conforme", byHand: "À vérifier à la main", single: "un seul relecteur",
    evidence: "Preuves", said: "Ce que les relecteurs ont écrit", source: "Source", noSource: "aucun relecteur ni outil, à confirmer", fix: "Piste de correction", fixRead: { complete: "relue : complète", incomplete: "relue : incomplète", harmful: "relue : risquée", unread: "non relue" }, question: "Question", where: "hors du code",
  },
  en: {
    colon: ": ", title: "Security audit of", status: { complete: "complete", partial: "partial" }, kind: { full: "all the code", incremental: "what changed" },
    counts: (fresh, open, accept) => `${fresh} new, ${open} to sort${accept > 0 ? `, ${accept} to accept or not` : ""}`, commit: "Commit", units: (read, total) => `${read} of ${total} groups of files read`, reviewers: (count, model) => `${count} reviewers, model ${model}`, report: "Report",
    head: ["Id", "Severity", "Problem and consequence", "Where", "Proof", "Effort", "Proposal"], fresh: "new",
    severity: { critical: "Critical", high: "High", medium: "Medium", low: "Low" }, effort: { small: "Small", medium: "Medium", large: "Large" },
    proposal: { issue: "Issue", decide: "Decide", you: "You", accept: "Accept" }, proof: { tool: "Tool", twice: "Read twice", confirm: "**To confirm**" },
    legend: "**Proof.** Read twice: a second reviewer confirmed it in the code. Tool: a tool observed the fact, not the consequence. To confirm: one reviewer only, or a fact outside the code. Nothing was attacked or run.",
    security: "Security", data: "Data reliability (no attacker)", acceptable: "Proposed: accept. Nothing is accepted without your answer", remark: "Remark of the last reader", none: "No finding to sort.",
    answer: "Your answer", example: "`issues SEC-7`, `accept SEC-4 until 2027-03-31: internal tool`, `revoked SEC-9`", publicExample: "`fix SEC-7` (a private file for your agent, without an issue), `accept SEC-4 until 2027-03-31: internal tool`",
    inIssue: "Already in an issue", fixed: "Fixed since last time", again: "Seen again", asvs: "ASVS", asvsLine: ({ pass, fail, not_applicable, not_verifiable, not_checked, total }) => `${pass} pass, ${fail} fail, ${not_applicable} not applicable, ${not_verifiable} to check by hand, ${not_checked} not checked, of ${total}`,
    missing: "Not covered", always: "the running application, the deployed configuration and everything outside the repository", assumptions: "Assumptions, correct them if they are wrong",
    noAsvs: "ASVS list not done", once: (count) => `${count} ASVS requirements pass for one reviewer only`, disputed: "ASVS requirements where two reviewers disagree", noUnits: "search for defects not finished", passes: "advised steps not done", otherPasses: "steps not done, not advised for this project", laterPasses: "steps kept for the full audit", lastFull: "missing since the full audit of", skipped: "files left out", skippedCode: "files put with the tests without the name of one, given to no group of the search for flaws", declined: "prompts that the model declined", noModel: "model that answered not verified", otherModel: (count, model) => `${count} reviewers not answered by ${model} alone`, noSecrets: "search for secrets without a saved result", noGithub: "GitHub settings not read", github: "GitHub", since: "since",
    noData: "data reliability not reviewed", dataOnce: (ids) => `data problems without a second reviewer${ids}`, dataMissing: "data reliability", unread: "rows whose final text nobody read again",
    dependencies: "Dependencies", dependencyLine: ({ total, packages, reachable, unreachable, unsettled, left }) => `${total} published advisories on ${packages} packages: ${reachable} reachable in this project, ${unreachable} ruled out by a reviewer, ${unsettled} not settled, ${left} not examined`,
    dependencyHead: ["Package", "Version", "Fixed in", "Advisory", "Verdict of the reviewer", "Reason"], decision: { defect: "Reachable", "no-defect": "Ruled out", unsettled: "**Not settled**", left: "Not examined" },
    passed: "Checked and fine", byHand: "To check by hand", single: "one reviewer only",
    evidence: "Evidence", said: "What the reviewers wrote", source: "Source", noSource: "no reviewer and no tool, to confirm", fix: "Direction of the fix", fixRead: { complete: "read again: complete", incomplete: "read again: incomplete", harmful: "read again: risky", unread: "not read again" }, question: "Question", where: "outside the code",
  },
};

const { values } = parseArgs({ options: { state: { type: "string" }, run: { type: "string" }, repo: { type: "string" }, language: { type: "string" } } });

const cell = (text) => squash(String(text)).replaceAll("|", "\\|");
const byRank = (ranks, key) => (left, right) => ranks.indexOf(left[key]) - ranks.indexOf(right[key]);

const countAsvs = (ledger) => {
  const count = (status) => ledger.requirements.filter((item) => item.status === status).length;
  return { total: ledger.requirements.length, pass: count("pass"), fail: count("fail"), not_applicable: count("not_applicable"), not_verifiable: count("not_verifiable"), not_checked: count("not_checked"), once: ledger.requirements.filter((item) => item.status === "pass" && !item.confirmed && !item.disputed).length, disputed: ledger.requirements.filter((item) => item.disputed).map(({ id }) => id) };
};

const readDependencies = (run) => {
  const advisories = listOf(run.deps?.advisories);
  const resolutions = globSync(join(run.path, "**", "cross-unit.json")).flatMap((path) => listOf(readJson(path)?.resolutions));
  const rows = advisories.map((advisory) => {
    const answers = resolutions.filter(({ id, claim }) => String(id).startsWith(ADVISORY_ITEM) && String(claim).includes(advisory.id));
    if (answers.length === 0) return { ...advisory, decision: DECISION.left, reason: "" };
    const versions = Object.values(Object.groupBy(answers, ({ id }) => id)).map((list) => list.find(({ verdict }) => verdict === DECISION.reachable) ?? list.find(({ verdict }) => verdict === DECISION.unreachable));
    const answer = versions.find((version) => version?.verdict === DECISION.reachable) ?? (versions.every(Boolean) ? versions[0] : undefined);
    return { ...advisory, decision: answer?.verdict ?? DECISION.unsettled, reason: answer?.reason ?? "" };
  });
  const count = (decision) => rows.filter((row) => row.decision === decision).length;
  return { rows, total: rows.length, packages: new Set(advisories.map((advisory) => `${advisory.ecosystem} ${advisory.package}`)).size, reachable: count(DECISION.reachable), unreachable: count(DECISION.unreachable), unsettled: count(DECISION.unsettled), left: count(DECISION.left) };
};

const readDataGaps = ({ data, plan }, text) => {
  if (!data) return listOf(plan?.units).some(({ packet }) => packet) ? [text.noData] : [];
  const once = data.findings.filter(({ check }) => !check).map(({ id }) => id);
  return [...data.missing.map((gap) => `${text.dataMissing}${text.colon}${gap}`), ...(once.length > 0 ? [text.dataOnce(`${text.colon}${once.join(", ")}`)] : [])];
};

const readCoverage = ({ run, ledger, state, kind, lastFull, isLocal, open, text }) => {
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
  const skippedTests = shippedTestFiles(plan);
  const unread = open.filter(({ reading }) => !reading).map(({ id }) => id);
  const asvs = ledger && countAsvs(ledger);
  const failures = [
    ...(final ? listOf(final.gaps) : [text.noUnits]),
    ...(isFull && missed.length > 0 ? [`${text.passes}${text.colon}${missed.join(", ")}`] : []),
    ...(asvs ? [] : [text.noAsvs]),
    ...(asvs?.not_checked > 0 ? [`${text.asvs}${text.colon}${text.asvsLine(asvs)}`] : []),
    ...readDataGaps(run, text),
    ...(unread.length > 0 ? [`${text.unread}${text.colon}${unread.join(", ")}`] : []),
    ...(run.declined.length > 0 ? [`${text.declined}${text.colon}${run.declined.join(", ")}`] : []),
    ...(models ? [] : [text.noModel]),
    ...(models?.others.length > 0 ? [text.otherModel(models.others.length, models.expected)] : []),
    ...(run.prepare ? listOf(run.prepare.gaps) : [text.noSecrets]),
    ...failedGithub.map(({ name, reason }) => `${text.github}, ${name}${text.colon}${reason}`),
    ...(run.github || isLocal ? [] : [text.noGithub]),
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
  const gaps = listOf(state.gaps).map(({ what, since }) => `${what} (${text.since} ${since})`);
  return { asvs, failures, gaps, limits, status: failures.length + gaps.length === 0 ? "complete" : "partial", read: units.length > 0 ? Math.max(...units.map(({ units_reviewed }) => units_reviewed)) : 0, total: units.length > 0 ? Math.max(...units.map(({ units_total }) => units_total)) : listOf(plan?.units).length };
};

const whereOf = ({ evidence, secret }, text) => {
  if (evidence.length > 0) return evidence.slice(0, PLACES_IN_ROW).map((entry) => `\`${placeOf(entry)}\``).join(", ");
  return secret ? `\`${secret.file}\`, commit \`${secret.commit.slice(0, SHORT_SHA_LENGTH)}\`` : text.where;
};

const toRow = (finding, text, isFresh) => {
  const proposal = finding.proposal === "decide" ? `${text.proposal.decide}${text.colon}${finding.question}` : text.proposal[finding.proposal];
  const remark = hasRemark(finding.reading) ? `${text.remark}${text.colon}${finding.reading.note}` : "";
  const problem = [finding.title, finding.consequence, finding.note, remark].filter(isText).map((part) => part.trim().replace(/\.$/, "")).join(". ");
  return `| ${[`${finding.id}${isFresh ? ` ${text.fresh}` : ""}`, text.severity[finding.severity], problem, whereOf(finding, text), text.proof[finding.proof], text.effort[finding.effort], proposal].map(cell).join(" | ")} |`;
};

const toDetails = (finding, text) => {
  const sources = finding.sources.map(({ kind, id, run }) => [kind, id, run].filter(Boolean).join(" "));
  const said = finding.sources.filter((source) => isText(source.said)).map((source) => `- ${source.id}${text.colon}${squash(source.said)}`);
  const quotes = finding.evidence.map((entry) => `- \`${placeOf(entry)}\`${text.colon}\`${squash(entry.quote).replaceAll("`", "'")}\``);
  return [
    `### ${finding.id}, ${text.severity[finding.severity]}${text.colon}${finding.title}\n`,
    `${finding.consequence}\n`,
    ...(hasRemark(finding.reading) ? [`**${text.remark}.** ${finding.reading.note}\n`] : []),
    ...(isText(finding.fix) ? [`**${text.fix}** (${text.fixRead[finding.reading?.fix] ?? text.fixRead.unread})**.** ${finding.fix}\n`] : []),
    ...(isText(finding.question) ? [`**${text.question}.** ${finding.question}\n`] : []),
    `**${text.source}.** ${text.proof[finding.proof].replaceAll("*", "")}, ${sources.join(" ; ") || text.noSource}\n`,
    ...(said.length > 0 ? [`**${text.said}.**\n`, ...said, ""] : []),
    ...(quotes.length > 0 ? [`**${text.evidence}.**\n`, ...quotes, ""] : []),
  ].join("\n");
};

const isDataOnly = ({ sources }) => sources.length > 0 && sources.every(({ kind }) => kind === "data");

const main = () => {
  if (!values.state || !values.run || !values.repo) throw new Error(USAGE);
  const { root, state, run, repo, ledger, date, findings, problems } = openAudit(values);
  const language = values.language ?? state.language ?? "en";
  if (!Object.hasOwn(TEXT, language)) throw new Error(USAGE);
  const text = TEXT[language];
  if (problems.length > 0) {
    console.log(maskKnownKeys(`${problems.length} problems, no report written:\n${problems.map((problem) => `- ${problem}`).join("\n")}`));
    process.exitCode = EXIT_REJECTED;
    return;
  }
  const kind = state.current_run?.kind;
  if (!KINDS.includes(kind)) throw new Error(`current_run.kind must be ${KINDS.join(" or ")}`);
  const isLocal = basename(root).startsWith(LOCAL_PREFIX);
  const lastFullPath = join(root, "last-full.json");
  const open = findings.filter(({ status }) => status === "open").sort(byRank(EFFORTS, "effort")).sort(byRank(SEVERITIES, "severity"));
  const coverage = readCoverage({ run, ledger, state, kind, lastFull: readJson(lastFullPath), isLocal, open, text });
  const dependencies = readDependencies(run);
  const waiting = open.filter(({ issue, issue_state }) => isText(issue) && issue_state === "waiting");
  const rows = open.filter((finding) => !waiting.includes(finding));
  const acceptable = rows.filter(({ proposal }) => proposal === "accept");
  const toSort = rows.filter(({ proposal }) => proposal !== "accept");
  const isFresh = ({ first_seen }) => first_seen === date;
  const fixed = findings.filter(({ status, fixed_at }) => status === "fixed" && fixed_at === date);
  const isPublic = githubCheck(run, "repository")?.value?.isPrivate === false;
  const reportPath = join(root, "reports", `${run.name}.md`);
  const facts = [`${text.commit} \`${repo.commit.slice(0, SHORT_SHA_LENGTH)}\``, text.units(coverage.read, coverage.total), ...(run.models ? [text.reviewers(run.models.agents, run.models.expected)] : [])];
  const table = (title, items) => (items.length > 0 ? [`**${title}** (${items.length})\n`, `| ${text.head.join(" | ")} |`, `|${"---|".repeat(text.head.length)}`, ...items.map((finding) => toRow(finding, text, isFresh(finding))), ""] : []);
  const tables = [...table(text.security, toSort.filter((finding) => !isDataOnly(finding))), ...table(text.data, toSort.filter(isDataOnly)), ...table(text.acceptable, acceptable)];
  const line = (label, items) => (items.length > 0 ? [`**${label}${text.colon.trimEnd()}** ${items.join(" ; ")}`] : []);
  const header = [`**${text.title} \`${state.repository ?? run.github?.repo ?? basename(root).replace("__", "/")}\`${text.colon}${text.status[coverage.status]}** (${text.kind[kind]}), ${text.counts(rows.filter(isFresh).length, toSort.length, acceptable.length)}`, `${facts.join(", ")}.`];
  const footer = [
    ...line(text.inIssue, waiting.map(({ id, issue, note }) => [id, issue, note].filter(isText).join(", "))),
    ...line(text.fixed, fixed.map(({ id, title }) => `${id}, ${title}`)),
    ...line(text.again, listOf(state.seen_again)),
    ...(coverage.asvs ? line(text.asvs, [text.asvsLine(coverage.asvs)]) : []),
    ...(dependencies.total > 0 ? line(text.dependencies, [text.dependencyLine(dependencies)]) : []),
    `**${text.missing}${text.colon.trimEnd()}**`,
    ...[...coverage.failures, ...coverage.gaps, ...coverage.limits].map((gap) => `- ${squash(gap)}`),
    ...(listOf(state.assumptions).length > 0 ? ["", ...line(text.assumptions, state.assumptions)] : []),
  ];
  const requirements = (status) => listOf(ledger?.requirements).filter((item) => item.status === status);
  const section = (title, items) => (items.length > 0 ? [`\n## ${title}\n`, ...items] : []);
  const appendix = [
    ...section(text.dependencies, dependencies.total > 0 ? [`| ${text.dependencyHead.join(" | ")} |`, `|${"---|".repeat(text.dependencyHead.length)}`, ...dependencies.rows.map(({ package: name, version, fixed: versions, id, decision, reason }) => `| ${[name, version, listOf(versions).join(", "), id, text.decision[decision], reason].map(cell).join(" | ")} |`)] : []),
    ...section(text.passed, requirements("pass").map(({ id, note, confirmed }) => `- ${id}${confirmed ? "" : ` (${text.single})`}${text.colon}${note}`)),
    ...section(text.byHand, requirements("not_verifiable").map(({ id, note }) => `- ${id}${text.colon}${note}`)),
  ];
  const answer = `**${text.answer}** (skill \`${SKILL_NAME}\`)${text.colon}${isPublic || isLocal ? text.publicExample : text.example}\n`;
  const reply = [...header, `${text.report}${text.colon}${reportPath}\n`, ...(rows.length > 0 ? [...tables, `${text.legend}\n`, answer] : [`${text.none}\n`]), ...footer];
  const report = [`# ${text.title} ${date}\n`, ...header, "", ...tables, `${text.legend}\n`, ...open.map((finding) => toDetails(finding, text)), ...footer, ...appendix];
  writePrivate(reportPath, maskKnownKeys(`${report.join("\n")}\n`));
  if (kind === FULL) writeJson(lastFullPath, { date, run: run.name, failures: coverage.failures.map(maskKnownKeys) });
  console.log(maskKnownKeys(reply.join("\n")));
};

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
