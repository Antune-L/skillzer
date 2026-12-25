#!/usr/bin/env node
import { spawn } from "node:child_process";
import { rmSync } from "node:fs";

const REPLY_OPTION = "--output-last-message";
const CLOSED_CONFIG = ["--ignore-user-config", "--ignore-rules", "--disable", "plugins"];

const [command, ...options] = process.argv.slice(2);
if (command !== "exec") {
  console.error("Give this script to run-agents.cjs with --launcher: it starts `codex exec` without the tool servers of the user");
  process.exit(2);
}

const replyFile = options[options.indexOf(REPLY_OPTION) + 1];
if (options.includes(REPLY_OPTION)) rmSync(replyFile, { force: true });

const child = spawn("codex", [command, ...CLOSED_CONFIG, ...options], { stdio: "inherit" });
child.on("error", (error) => {
  console.error(error.message);
  process.exit(1);
});
child.on("exit", (code) => process.exit(code ?? 1));
