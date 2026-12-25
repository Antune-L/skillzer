import { spawnSync } from "node:child_process";

export const MASK = "[MASKED]";

const LEAKS_FOUND = 2;

const KNOWN_KEYS = [
  /AKIA[0-9A-Z]{16}/g,
  /gh[pousr]_[A-Za-z0-9]{36,}/g,
  /github_pat_[A-Za-z0-9_]{22,}/g,
  /sk-ant-[A-Za-z0-9_-]{20,}/g,
  /sk-proj-[A-Za-z0-9_-]{20,}/g,
  /[rs]k_live_[A-Za-z0-9]{10,}/g,
  /whsec_[A-Za-z0-9+/]{20,}/g,
  /glpat-[A-Za-z0-9_-]{20,}/g,
  /npm_[A-Za-z0-9]{36}/g,
  /SG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}/g,
  /AIza[0-9A-Za-z_-]{35}/g,
  /xox[abprs]-[A-Za-z0-9-]{10,}/g,
  /(?<=(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^/:@\s]+:)[^/@\s<>${}]+(?=@(?!localhost|127\.0\.0\.1))/g,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]{60,}?-----END [A-Z ]*PRIVATE KEY-----/g,
];

export const hasKnownKey = (text) => KNOWN_KEYS.some((pattern) => text.search(pattern) !== -1);

export const holdsSecret = (text) => {
  if (hasKnownKey(text)) return true;
  return spawnSync("gitleaks", ["stdin", "--no-banner", "--ignore-gitleaks-allow", "--exit-code", String(LEAKS_FOUND)], { input: text }).status === LEAKS_FOUND;
};

export const maskKnownKeys = (text) => KNOWN_KEYS.reduce((masked, pattern) => masked.replace(pattern, MASK), text);
