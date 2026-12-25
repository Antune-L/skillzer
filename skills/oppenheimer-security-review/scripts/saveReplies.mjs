import { existsSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { readJson, squash, writeJson, writePrivate } from "./replies.mjs";
import { maskKnownKeys } from "./secretPatterns.mjs";
import { readReviewers } from "./sessions.mjs";

const LEDGER = "saved-replies.json";
const REPLACED = "replaced by a later attempt";
const MAX_NOTES_LENGTH = 700;
const EXIT_INCOMPLETE = 3;
const USAGE = `Usage: node saveReplies.mjs --prompts <directory of the prompts> --out <directory in RUN> --agent <id of one reviewer> --since <ISO date>
Saves the reply of each reviewer of this Claude Code session that read one of these prompts, unchanged, under the name of its prompt.
Exit status: 0 done, 1 error, ${EXIT_INCOMPLETE} a reviewer has no reply yet, or its file exists already`;

const { values } = parseArgs({ options: { prompts: { type: "string" }, out: { type: "string" }, agent: { type: "string" }, since: { type: "string" } } });

const describe = (reply) => {
  try {
    const answer = JSON.parse(reply.slice(reply.indexOf("{"), reply.lastIndexOf("}") + 1));
    const counts = Object.entries(answer).filter(([, value]) => Array.isArray(value)).map(([key, value]) => `${value.length} ${key}`);
    return `${counts.join(", ")}. ${squash(typeof answer.notes === "string" ? answer.notes : "").slice(0, MAX_NOTES_LENGTH)}`;
  } catch {
    return "NOT VALID JSON";
  }
};

const main = () => {
  if (!values.prompts || !values.out) throw new Error(USAGE);
  const prompts = resolve(values.prompts);
  const out = resolve(values.out);
  const ledgerPath = join(dirname(out), LEDGER);
  const ledger = readJson(ledgerPath) ?? {};
  const { agents } = readReviewers(values.agent, values.since);
  const unsaved = agents
    .filter(({ id, prompt }) => prompt && dirname(resolve(prompt)) === prompts && !ledger[id])
    .sort((left, right) => Date.parse(right.endedAt) - Date.parse(left.endedAt));
  const latest = Object.values(Object.groupBy(unsaved, ({ prompt }) => prompt)).map((attempts) => attempts.find(({ reply }) => reply) ?? attempts[0]);
  const problems = [];
  for (const { id, prompt, reply, endedAt } of latest) {
    const name = basename(prompt).replace(/\.md$/, "");
    const path = join(out, `${name}.txt`);
    if (!reply) {
      problems.push(`${name}: no reply yet (${id})`);
      continue;
    }
    if (existsSync(path)) {
      problems.push(`${name}: ${path} exists, the reply of ${id} is not saved`);
      continue;
    }
    writePrivate(path, reply);
    ledger[id] = path;
    for (const older of unsaved) if (older.prompt === prompt && older.id !== id && Date.parse(older.endedAt) <= Date.parse(endedAt)) ledger[older.id] = REPLACED;
    console.log(maskKnownKeys(`${name}: ${describe(reply)}`));
  }
  writeJson(ledgerPath, ledger);
  console.log(`${latest.length - problems.length} replies saved in ${out}, ${problems.length} problems, ${agents.length} reviewers in this session`);
  for (const problem of problems) console.log(`- ${problem}`);
  if (problems.length > 0) process.exitCode = EXIT_INCOMPLETE;
};

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
