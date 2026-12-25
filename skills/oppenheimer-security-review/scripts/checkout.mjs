import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const MAX_BUFFER = 256 * 1024 * 1024;

export const openCheckout = (directory) => {
  const root = resolve(directory);
  const statOf = (file) => lstatSync(join(root, file), { throwIfNoEntry: false });
  const git = (...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8", maxBuffer: MAX_BUFFER });
  const files = new Set(git("ls-files", "-z").split("\0").filter((file) => file && statOf(file)?.isFile()));
  const isSafeNewPath = (file) => {
    const parts = file.split("/");
    if (parts.some((part) => ["", ".", "..", ".git"].includes(part.toLowerCase()))) return false;
    const parents = parts.slice(1).map((_, index) => parts.slice(0, index + 1).join("/"));
    return !statOf(file)?.isSymbolicLink() && parents.every((parent) => statOf(parent)?.isDirectory() ?? true);
  };
  return { root, files, isSafeNewPath, commit: git("rev-parse", "HEAD").trim(), read: (file) => readFileSync(join(root, file)) };
};

export const countLines = (text) => text.split("\n").length - (text === "" || text.endsWith("\n") ? 1 : 0);
