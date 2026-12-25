import { existsSync, globSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";

const REVIEWER = "security-reader";
const NOT_A_MODEL = "<synthetic>";
const PRIVATE_FILE_MODE = 0o600;
const EXIT_MISMATCH = 3;
const AGENT_ID = /^[\w-]+$/;

const { values } = parseArgs({ options: { agent: { type: "string" }, model: { type: "string" }, since: { type: "string" }, out: { type: "string" } } });
if (!values.agent || !AGENT_ID.test(values.agent) || !values.model || !values.out || Number.isNaN(Date.parse(values.since ?? ""))) {
  console.error("Usage: node models.mjs --agent <id of one reviewer> --model <expected model id> --since <ISO date> --out <file.json>\nLists the model that answered in each reviewer of this Claude Code session.\nExit status: 0 the expected model everywhere, 1 error, 3 another model or no answer");
  process.exit(1);
}

const home = process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude");
const [known] = globSync(join(home, "projects", "*", "*", "subagents", `agent-${values.agent}.jsonl`));
if (!known) {
  console.error(`No record of the agent ${values.agent} in ${home}`);
  process.exit(1);
}

const parse = (line) => {
  try {
    return JSON.parse(line);
  } catch {
    return undefined;
  }
};
const readAgent = (path) => {
  const metaPath = path.replace(/\.jsonl$/, ".meta.json");
  const meta = existsSync(metaPath) ? (parse(readFileSync(metaPath, "utf8")) ?? {}) : {};
  const entries = readFileSync(path, "utf8").split("\n").map(parse).filter(Boolean);
  const models = [...new Set(entries.filter(({ type }) => type === "assistant").map(({ message }) => message?.model))].filter((model) => model && model !== NOT_A_MODEL);
  return { id: basename(path, ".jsonl").replace(/^agent-/, ""), type: meta.agentType, description: meta.description ?? "", startedAt: entries.find(({ timestamp }) => timestamp)?.timestamp ?? "", models };
};

const agents = globSync(join(dirname(known), "agent-*.jsonl"))
  .map(readAgent)
  .filter(({ type, startedAt }) => type === REVIEWER && Date.parse(startedAt) >= Date.parse(values.since));
const isExpected = ({ models }) => models.length === 1 && models[0] === values.model;
const others = agents.filter((agent) => !isExpected(agent));
const out = resolve(values.out);
const session = basename(dirname(dirname(known)));
const earlier = existsSync(out) ? (parse(readFileSync(out, "utf8"))?.sessions ?? {}) : {};
const sessions = { ...earlier, [session]: { model: values.model, agents: agents.length, others } };
const all = Object.values(sessions);
const summary = {
  expected: [...new Set(all.map(({ model }) => model))].join(", "),
  agents: all.reduce((total, { agents: count }) => total + count, 0),
  others: all.flatMap(({ others: list }) => list),
  sessions,
};
writeFileSync(out, `${JSON.stringify(summary, null, 2)}\n`, { mode: PRIVATE_FILE_MODE });
console.log(`${agents.length} reviewers since ${values.since}, ${others.length} not answered by ${values.model} alone`);
for (const { id, description, models } of others) console.log(`- ${id} (${description}): ${models.join(", ") || "no answer"}`);
if (agents.length === 0 || others.length > 0) process.exitCode = EXIT_MISMATCH;
