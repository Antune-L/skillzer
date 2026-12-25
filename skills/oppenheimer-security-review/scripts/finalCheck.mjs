import { existsSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { CLAIM, FIX, WORK, hasRemark, openAudit } from "./proof.mjs";
import { DATA_LINE, EVIDENCE_RULES, READER_RULES, checkEvidence, chunk, isText, listOf, placeOf, promptName, readJson, readReply, squash, writeJson, writePrivate } from "./replies.mjs";
import { maskKnownKeys } from "./secretPatterns.mjs";

const ROWS_PER_PROMPT = 16;
const LANGUAGES = { fr: "French", en: "English" };
const NEEDS_CODE = [CLAIM.wrong, FIX.incomplete, FIX.harmful];
const EXIT_INCOMPLETE = 3;
const EXIT_NOTHING_TO_DO = 10;
const USAGE = `Usage: node finalCheck.mjs plan|merge --state <STATE> --run <RUN> --repo <checkout> [options]
  plan  [--only SEC-1,SEC-2]   write the prompts of the next round, <RUN>/final-check-<n>/prompts, for the open rows whose text nobody read again
  merge --round <n>            check the replies of <RUN>/final-check-<n>-results, save them in state.json and print the remarks
Exit status: 0 done, 1 error, ${EXIT_INCOMPLETE} rows not proven, or replies missing or rejected, ${EXIT_NOTHING_TO_DO} nothing to read`;

const instructionsIn = (language) => `You are the last reader of an audit report. Its owner is about to sort the rows, and to give some of them to agents that implement without thinking. One author wrote these rows from the words of several reviewers. Do not look for new problems: judge the rows.

Rules
${READER_RULES}

For each row, open the quoted lines, follow the code, then answer three questions.

"claim": does the title or the consequence say more than the code and the words of the reviewers prove?
- holds: no
- too_strong: a condition is lost ("unless", "if"), a fact outside the code is stated as certain, or the consequence goes further than the path
- wrong: the code does not show it

"fix": search every caller, every other path to the same result, and the tests and documents that describe the present behaviour. A fix is a direction in one or two sentences, not a patch: missing details of code are not a defect.
- complete: this change repairs every source of the row on every path, and you found nothing that it breaks
- incomplete: it leaves out a path or a source, or it needs a choice that neither the fix nor the question of the row names
- harmful: it breaks a behaviour, a test, a recovery or a use that the project wants
- none: the row has no fix

"work": is the row one change, or several?
- one: one pull request with one purpose
- several: independent changes that a person could accept or refuse one by one

"note", in ${language}: empty when the answers are holds, one, and complete or none. Otherwise, what to write instead, in one to three sentences: the missing condition, the forgotten path, what would break, or how to split.

"places": ${EVIDENCE_RULES} At least one entry for wrong, incomplete and harmful.

Reply with one JSON object and no other text, with one entry for each row:
{"verdicts":[{"id":"SEC-7","claim":"holds","fix":"incomplete","work":"one","note":"src/b.ts writes the same row without this check.","places":[{"file":"src/b.ts","line":12,"code":"await append(row);"}]}]}`;

const { positionals, values } = parseArgs({ allowPositionals: true, options: { state: { type: "string" }, run: { type: "string" }, repo: { type: "string" }, only: { type: "string" }, round: { type: "string" } } });

const directoryOf = (run, round) => join(run.path, `final-check-${round}`);
const nextRound = (run, round = 1) => (existsSync(directoryOf(run, round)) ? nextRound(run, round + 1) : round);

const toSource = ({ kind, id, text, said }) => [`- ${kind} ${id}`, ...(isText(text) ? [`  asks: ${squash(text)}`] : []), ...(isText(said) ? [`  the reviewers wrote: ${squash(said)}`] : [])].join("\n");
const toBlock = ({ id, severity, title, consequence, fix, question, evidence, sources }) =>
  [
    `## ${id} (${severity})`,
    `Title: ${title}`,
    `Consequence: ${consequence}`,
    `Fix: ${isText(fix) ? fix : FIX.none}`,
    ...(isText(question) ? [`Question that the row asks its owner: ${question}`] : []),
    "Quoted lines:",
    ...evidence.map((entry) => `- ${placeOf(entry)} ${squash(entry.quote)}`),
    "Sources:",
    ...sources.map(toSource),
  ].join("\n");

const plan = ({ state, run, repo, findings, problems }) => {
  const only = values.only?.split(",").map((id) => id.trim());
  const unknown = listOf(only).filter((id) => !findings.some((finding) => finding.id === id && finding.status === "open"));
  if (unknown.length > 0) throw new Error(`${unknown.join(", ")}: no open row has this number`);
  const blocking = problems.filter((problem) => !only || only.some((id) => problem.startsWith(`${id}:`)));
  if (blocking.length > 0) {
    console.log(maskKnownKeys(`${blocking.length} problems, correct them first:\n${blocking.map((problem) => `- ${problem}`).join("\n")}`));
    process.exitCode = EXIT_INCOMPLETE;
    return;
  }
  const rows = findings.filter(({ id, status, reading }) => status === "open" && !reading && (!only || only.includes(id)));
  if (rows.length === 0) {
    console.log("Every open row was read again");
    process.exitCode = EXIT_NOTHING_TO_DO;
    return;
  }
  const round = nextRound(run);
  const directory = directoryOf(run, round);
  const prompts = chunk(rows, ROWS_PER_PROMPT).map((group, index) => ({ name: promptName("f", index), group }));
  for (const { name, group } of prompts) {
    writePrivate(join(directory, "prompts", `${name}.md`), `${instructionsIn(LANGUAGES[state.language] ?? LANGUAGES.en)}\n\n${DATA_LINE}\nRepository: ${repo.root}\n\n${maskKnownKeys(group.map(toBlock).join("\n\n"))}\n`);
  }
  writeJson(join(directory, "plan.json"), { commit: repo.commit, prompts: prompts.map(({ name, group }) => ({ name, rows: group.map(({ id, hash }) => ({ id, hash })) })) });
  console.log(`Round ${round}: ${rows.length} rows, ${prompts.length} prompts in ${join(directory, "prompts")}`);
};

const toReading = (answers, row, repo) => {
  if (answers.length !== 1) return { problem: `${answers.length} answers, there must be one` };
  const [{ claim, fix, work, note, places }] = answers;
  if (!Object.values(CLAIM).includes(claim) || !Object.values(FIX).includes(fix) || !Object.values(WORK).includes(work)) return { problem: "claim, fix or work has an unknown value" };
  if (fix === FIX.none && isText(row?.fix)) return { problem: "the row has a fix, and nobody judged it" };
  const { evidence, problem } = checkEvidence(places, repo);
  if (problem) return { problem };
  if (NEEDS_CODE.some((value) => [claim, fix].includes(value)) && evidence.length === 0) return { problem: "a remark on the code without a place" };
  const reading = { claim, fix, work, note: squash(maskKnownKeys(String(note ?? ""))), places: evidence.map(({ file, line }) => ({ file, line })) };
  return hasRemark(reading) && !reading.note ? { problem: "a remark without a note" } : { reading };
};

const merge = ({ root, state, run, repo }) => {
  const directory = directoryOf(run, values.round);
  const manifest = readJson(join(directory, "plan.json"));
  if (manifest?.commit !== repo.commit) throw new Error(`${join(directory, "plan.json")} is missing, or the checkout is not at its commit`);
  const results = manifest.prompts.flatMap(({ name, rows }) => {
    const reply = readReply(`${directory}-results`, name, "verdicts");
    return rows.map(({ id, hash }) => ({ id, hash, ...(reply.error ? { problem: `${name}: ${reply.error}` } : toReading(reply.verdicts.filter((answer) => answer?.id === id), state.findings.find((finding) => finding.id === id), repo)) }));
  });
  const readings = new Map(results.filter(({ reading }) => reading).map(({ id, hash, reading }) => [id, { run: run.name, round: Number(values.round), hash, ...reading }]));
  const findings = state.findings.map((finding) => (readings.has(finding.id) ? { ...finding, final_check: readings.get(finding.id) } : finding));
  writeJson(join(root, "state.json"), { ...state, findings });
  const remarks = [...readings].filter(([, reading]) => hasRemark(reading));
  const problems = results.filter(({ problem }) => problem);
  console.log(`${readings.size} rows read again, ${remarks.length} remarks, ${problems.length} problems`);
  for (const [id, { claim, fix, work, note, places }] of remarks) console.log(`- ${id}: claim ${claim}, fix ${fix}, work ${work}. ${note} (${places.map(placeOf).join(", ") || "no place"})`);
  for (const { id, problem } of problems) console.log(maskKnownKeys(`- ${id}: ${problem}`));
  if (problems.length > 0) process.exitCode = EXIT_INCOMPLETE;
};

const commands = { plan, merge };
try {
  const command = Object.hasOwn(commands, positionals[0] ?? "") ? commands[positionals[0]] : undefined;
  if (!command || !values.state || !values.run || !values.repo || (command === merge && !values.round)) throw new Error(USAGE);
  command(openAudit({ state: values.state, run: values.run, repo: values.repo }));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
