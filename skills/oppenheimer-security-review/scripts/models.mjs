import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { readJson, writeJson } from "./replies.mjs";
import { readReviewers } from "./sessions.mjs";

const EXIT_MISMATCH = 3;
const USAGE = `Usage: node models.mjs --agent <id of one reviewer> --model <expected model id> --since <ISO date> --out <file.json>
Lists the model that answered in each reviewer of this Claude Code session.
Exit status: 0 the expected model everywhere, 1 error, ${EXIT_MISMATCH} another model or no answer`;

const { values } = parseArgs({ options: { agent: { type: "string" }, model: { type: "string" }, since: { type: "string" }, out: { type: "string" } } });

const main = () => {
  if (!values.model || !values.out) throw new Error(USAGE);
  const { session, agents } = readReviewers(values.agent, values.since);
  const others = agents.filter(({ models }) => models.length !== 1 || models[0] !== values.model).map(({ id, description, startedAt, models }) => ({ id, description, startedAt, models }));
  const out = resolve(values.out);
  const sessions = { ...readJson(out)?.sessions, [session]: { model: values.model, agents: agents.length, others } };
  const all = Object.values(sessions);
  writeJson(out, {
    expected: [...new Set(all.map(({ model }) => model))].join(", "),
    agents: all.reduce((total, { agents: count }) => total + count, 0),
    others: all.flatMap(({ others: list }) => list),
    sessions,
  });
  console.log(`${agents.length} reviewers since ${values.since}, ${others.length} not answered by ${values.model} alone`);
  for (const { id, description, models } of others) console.log(`- ${id} (${description}): ${models.join(", ") || "no answer"}`);
  if (agents.length === 0 || others.length > 0) process.exitCode = EXIT_MISMATCH;
};

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
