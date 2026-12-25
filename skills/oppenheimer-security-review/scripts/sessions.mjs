import { existsSync, globSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";

const REVIEWER = "security-reader";
const NOT_A_MODEL = "<synthetic>";
const HAND_BACK = "SubagentHandback";
const AGENT_ID = /^[\w-]+$/;
const PROMPT_FILE = /Your task is the file `([^`]+)`/;

const parse = (line) => {
  try {
    return JSON.parse(line);
  } catch {
    return undefined;
  }
};
const blocksOf = ({ message }) => (Array.isArray(message?.content) ? message.content : []);
const textOf = ({ message }) => (typeof message?.content === "string" ? message.content : blocksOf({ message }).map(({ text }) => text ?? "").join("\n"));

const replyOf = (answers) => {
  const handed = answers.flatMap(blocksOf).findLast(({ type, name }) => type === "tool_use" && name === HAND_BACK);
  if (handed) return handed.input?.message;
  const last = answers.at(-1);
  return last?.message?.stop_reason === "end_turn" ? textOf(last) : undefined;
};

const readAgent = (path) => {
  const metaPath = path.replace(/\.jsonl$/, ".meta.json");
  const meta = existsSync(metaPath) ? (parse(readFileSync(metaPath, "utf8")) ?? {}) : {};
  const entries = readFileSync(path, "utf8").split("\n").map(parse).filter(Boolean);
  const answers = entries.filter(({ type }) => type === "assistant");
  const models = [...new Set(answers.map(({ message }) => message?.model))].filter((model) => model && model !== NOT_A_MODEL);
  const stamps = entries.map(({ timestamp }) => timestamp).filter(Boolean);
  return {
    id: basename(path, ".jsonl").replace(/^agent-/, ""),
    type: meta.agentType,
    description: meta.description ?? "",
    startedAt: stamps[0] ?? "",
    endedAt: stamps.at(-1) ?? "",
    models,
    prompt: PROMPT_FILE.exec(textOf(entries.find(({ type }) => type === "user") ?? {}))?.[1],
    reply: replyOf(answers),
  };
};

export const readReviewers = (agentId, since) => {
  if (!AGENT_ID.test(agentId ?? "") || Number.isNaN(Date.parse(since ?? ""))) throw new Error("--agent is the id of one reviewer of this session, --since an ISO date");
  const home = process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude");
  const [known] = globSync(join(home, "projects", "*", "*", "subagents", `agent-${agentId}.jsonl`));
  if (!known) throw new Error(`No record of the agent ${agentId} in ${home}`);
  const agents = globSync(join(dirname(known), "agent-*.jsonl"))
    .map(readAgent)
    .filter(({ type, startedAt }) => type === REVIEWER && Date.parse(startedAt) >= Date.parse(since));
  return { session: basename(dirname(dirname(known))), agents };
};
