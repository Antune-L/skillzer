import { basename, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { openCheckout } from "./checkout.mjs";
import { SEVERITIES, shippedTestFiles } from "./proof.mjs";
import { DATA_LINE, EVIDENCE_RULES, READER_RULES, checkEvidence, chunk, isText, listOf, placeOf, promptName, readJson, readReply, toLine, writeJson, writePrivate } from "./replies.mjs";
import { maskKnownKeys } from "./secretPatterns.mjs";

const FILES_PER_PROMPT = 100;
const FINDINGS_PER_CHECK = 20;
const REFUTED = "refuted";
const UNSURE = "unsure";
const VERDICTS = ["confirmed", REFUTED, UNSURE];
const EXIT_INCOMPLETE = 3;
const EXIT_NOTHING_TO_DO = 10;
const USAGE = `Usage: node dataReview.mjs plan|merge --run <RUN> --repo <checkout> [--second-check]
  plan    write the prompts in <RUN>/data/prompts, or <RUN>/data-check/prompts with --second-check
  merge   check the replies of <RUN>/data-results or <RUN>/data-check-results, and update <RUN>/data.json
Exit status: 0 done, 1 error, ${EXIT_INCOMPLETE} replies missing or rejected, ${EXIT_NOTHING_TO_DO} nothing to review`;

const REVIEW = `You look for the places where one application loses, duplicates or falsifies the data that it stores, from its source code. There is no attacker here: a normal person, a second try or an ordinary failure is enough. Other reviewers look for attacks.

Rules
${READER_RULES}
- Start from the list "Files". Find what writes, reads back, converts or adds up stored data. Follow each operation to the storage and back to the screen, in other files too.

Ask these questions about each operation that creates, changes, moves, deletes or imports data, and about each place that reads it back:
1. Second try: the same request arrives twice, or its reply is lost and the person tries again. Is the second one recognised?
2. Order: another tab, person or job acts between the read and the write. Is the target still the one that was read?
3. Target: can the write land on something that is already there, or move what is next to it?
4. Half done: the process stops between two writes, or in the middle of a file. What remains, and can the person repair it?
5. Unreadable value: a stored value is empty, malformed or edited by hand. Is it reported, or silently replaced by zero, by a default or by nothing?
6. Limits: first and last element, end of a month or a year, time zone, rounding, empty or very long list.
7. Result: does the person learn that an action failed, or does the screen show a success or old data?
8. Settings and files: do they survive a restart, a new version and a deployment?

A finding names the ordinary action or event, the path to the wrong result with file and line, and what is wrong afterwards. These are not findings: a style or a speed problem, a missing feature, an attack, a behaviour that the documentation states as wanted. If the result depends on a library or a service that you could not read, say so in "depends_on".

Severity
- high: an ordinary action loses or falsifies data, and nothing tells the person
- medium: the same in uncommon conditions, or the person sees it and cannot undo it
- low: visible and easy to repair, or it needs several unlikely conditions

Evidence: ${EVIDENCE_RULES} At least one entry for each finding.

Reply with one JSON object and no other text:
{"findings":[{"title":"the consequence, in 90 characters at most","severity":"high","trigger":"who does what, or which event","result":"what is wrong afterwards, and what the person sees","depends_on":"","evidence":[{"file":"src/a.ts","line":12,"code":"await append(row);"}]}],"checked":["one operation, and the line that makes it safe"],"notes":"what you could not read or decide"}`;

const SECOND_CHECK = `Another reviewer says that one application can lose, duplicate or falsify the data that it stores. Try to prove each problem below wrong, from the source code.

Rules
${READER_RULES}
- Follow the whole path, from the action to the storage and back to the screen. Look for a check, a lock, a key, a validation, a test or a documented choice that prevents the result.

Verdict
- confirmed: you followed the path yourself, and nothing prevents the result
- refuted: something prevents it, or the documentation states the behaviour as wanted. Give the line
- unsure: the deciding fact is outside the code that you can read. Name it in "note"

Severity
- high: an ordinary action loses or falsifies data, and nothing tells the person
- medium: the same in uncommon conditions, or the person sees it and cannot undo it
- low: visible and easy to repair, or it needs several unlikely conditions

Evidence: ${EVIDENCE_RULES} At least one entry for confirmed and refuted.

Reply with one JSON object and no other text, with one entry for each problem:
{"verdicts":[{"id":"D-001","verdict":"confirmed","severity":"medium","note":"one or two sentences","evidence":[{"file":"src/a.ts","line":12,"code":"await append(row);"}]}]}`;

const { positionals, values } = parseArgs({ allowPositionals: true, options: { run: { type: "string" }, repo: { type: "string" }, "second-check": { type: "boolean", default: false } } });
const isSecondCheck = values["second-check"];
if (!values.run || !values.repo) {
  console.error(USAGE);
  process.exit(1);
}
const run = resolve(values.run);
const repo = openCheckout(values.repo);
const directory = join(run, isSecondCheck ? "data-check" : "data");
const manifestPath = join(directory, "plan.json");
const dataPath = join(run, "data.json");

const readData = () => {
  const data = readJson(dataPath);
  if (!data) throw new Error(`${dataPath} is missing: plan and merge without --second-check first`);
  return data;
};

const reviewGroups = () => {
  const plan = readJson(join(run, "plan", "plan.json"));
  if (!plan) throw new Error(`${join(run, "plan", "plan.json")} is missing: plan the unit review first`);
  const notes = listOf(readJson(join(run, "report", "findings.json"))?.notes);
  const units = listOf(plan.units).filter(({ packet }) => packet);
  const unitOf = new Map(units.flatMap(({ id, files }) => files.map((file) => [file, id])));
  const files = units.length === 0 ? [] : [...unitOf.keys(), ...shippedTestFiles(plan)];
  return chunk(files, FILES_PER_PROMPT).map((group) => {
    const ids = new Set(group.map((file) => unitOf.get(file)));
    const leads = notes.filter(({ unit }) => ids.has(unit)).map(({ text }) => `- ${toLine(text)}`);
    return { items: group, body: `Files\n${group.join("\n")}\n\nNotes of the reviewers who looked for attacks. They can name a data problem that they left out: check it in the code\n${leads.join("\n") || "- none"}` };
  });
};

const toCheck = ({ id, title, severity, trigger, result, depends_on, evidence }) =>
  [`${id} (${severity}): ${title}`, `Trigger: ${trigger}`, `Result: ${result}`, ...(isText(depends_on) ? [`Depends on: ${depends_on}`] : []), `Lines: ${evidence.map(placeOf).join(", ")}`].join("\n");
const checkGroups = () => {
  const waiting = readData().findings.filter(({ check }) => !check);
  return chunk(waiting, FINDINGS_PER_CHECK).map((group) => ({ items: group.map(({ id }) => id), body: group.map(toCheck).join("\n\n") }));
};

const plan = () => {
  if (readJson(manifestPath)) throw new Error(`${manifestPath} already exists`);
  const groups = isSecondCheck ? checkGroups() : reviewGroups();
  const prompts = groups.map(({ items, body }, index) => ({ name: promptName("d", index), items, body }));
  for (const { name, body } of prompts) {
    writePrivate(join(directory, "prompts", `${name}.md`), `${isSecondCheck ? SECOND_CHECK : REVIEW}\n\n${DATA_LINE}\nRepository: ${repo.root}\n\n${maskKnownKeys(body)}\n`);
  }
  writeJson(manifestPath, { commit: repo.commit, prompts: prompts.map(({ name, items }) => ({ name, items })) });
  if (!isSecondCheck && prompts.length === 0) writeJson(dataPath, { commit: repo.commit, findings: [], missing: [], notes: [] });
  console.log(`${prompts.length} prompts in ${join(directory, "prompts")}`);
  if (prompts.length === 0) process.exitCode = EXIT_NOTHING_TO_DO;
};

const toFinding = (answer, prompt) => {
  const { evidence, problem } = checkEvidence(answer?.evidence, repo);
  if (problem) return { problem };
  if (evidence.length === 0) return { problem: "no evidence" };
  if (!SEVERITIES.includes(answer.severity) || ![answer.title, answer.trigger, answer.result].every(isText)) return { problem: "title, severity, trigger or result is missing" };
  return { prompt, title: toLine(answer.title), severity: answer.severity, trigger: toLine(answer.trigger), result: toLine(answer.result), depends_on: toLine(answer.depends_on), evidence };
};

const mergeReview = (replies) => {
  const missing = replies.filter(({ reply }) => reply.error).map(({ name, reply }) => `${name}: ${reply.error}`);
  const answers = replies.flatMap(({ name, reply }) => listOf(reply.findings).map((answer) => ({ title: toLine(answer?.title), ...toFinding(answer, name) })));
  const findings = answers.filter(({ problem }) => !problem).map((finding, index) => ({ id: `D-${String(index + 1).padStart(3, "0")}`, ...finding }));
  const rejected = answers.filter(({ problem }) => problem).map(({ title, problem }) => `"${title}": ${toLine(problem)}`);
  const notes = replies.flatMap(({ name, reply }) => (isText(reply.notes) ? [`${name}: ${toLine(reply.notes)}`] : []));
  writeJson(dataPath, { commit: repo.commit, findings, missing: [...missing, ...rejected], notes });
  return { merged: findings.length, problems: [...missing, ...rejected] };
};

const toVerdict = (answers, finding) => {
  if (answers.length !== 1) return { problem: `${answers.length} answers, there must be one` };
  const [answer] = answers;
  const severity = answer.verdict === REFUTED ? finding.severity : answer.severity;
  if (!VERDICTS.includes(answer.verdict) || !SEVERITIES.includes(severity) || !isText(answer.note)) return { problem: "verdict, severity or note is missing" };
  const { evidence, problem } = checkEvidence(answer.evidence, repo);
  if (problem) return { problem };
  if (answer.verdict !== UNSURE && evidence.length === 0) return { problem: `${answer.verdict} without evidence` };
  const lowest = Math.max(SEVERITIES.indexOf(finding.severity), SEVERITIES.indexOf(severity));
  return { severity: SEVERITIES[lowest], check: { verdict: answer.verdict, note: toLine(answer.note), evidence } };
};

const mergeChecks = (replies) => {
  const data = readData();
  const verdicts = new Map(
    replies.flatMap(({ items, reply }) =>
      items.map((id) => [id, reply.error ? { problem: reply.error } : toVerdict(reply.verdicts.filter((answer) => answer?.id === id), data.findings.find((finding) => finding.id === id))]),
    ),
  );
  const findings = data.findings.map((finding) => {
    const { problem, ...verdict } = verdicts.get(finding.id) ?? {};
    return problem ? finding : { ...finding, ...verdict };
  });
  writeJson(dataPath, { ...data, findings });
  const problems = [...verdicts].filter(([, { problem }]) => problem).map(([id, { problem }]) => `${id}: ${toLine(problem)}`);
  return { merged: verdicts.size - problems.length, problems };
};

const merge = () => {
  const manifest = readJson(manifestPath);
  if (manifest?.commit !== repo.commit) throw new Error(`${manifestPath} is missing, or the checkout is not at its commit`);
  const replies = manifest.prompts.map(({ name, items }) => ({ name, items, reply: readReply(`${directory}-results`, name, isSecondCheck ? "verdicts" : "findings") }));
  const { merged, problems } = isSecondCheck ? mergeChecks(replies) : mergeReview(replies);
  console.log(`${merged} ${isSecondCheck ? "verdicts" : "findings"} merged in ${basename(dataPath)}, ${problems.length} problems`);
  for (const problem of problems) console.log(`- ${problem}`);
  for (const { id, severity, title, check } of readData().findings) console.log(`${id}, ${severity}, ${check?.verdict ?? "not checked"}: ${title}`);
  if (problems.length > 0) process.exitCode = EXIT_INCOMPLETE;
};

const commands = { plan, merge };
try {
  if (!Object.hasOwn(commands, positionals[0] ?? "")) throw new Error(USAGE);
  commands[positionals[0]]();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
