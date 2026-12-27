# Mocking up inside the real app

Goal: one self-contained HTML file per option that renders the app's own components with fake
data. Nothing in the product source changes: the build swaps modules on the way.

## Layout

```
mockups/<feature>/
├── 1-<name>.html        generated, one per option
├── 2-<name>.html
└── src/
    ├── build.mjs        one bundle per option
    ├── main.tsx         mounts the real App or screen, plus the option bar
    ├── fakeApi.ts       same exports as the app's data module
    ├── MockBar.tsx      links between options, buttons for states
    └── <Option>.tsx     the new or replaced component
```

Look for an earlier mockup in the project first and reuse its build and fake data.

## Swap modules

Replace whole modules at import time: the data layer for every option, and the component each
option changes. This is a Vite and React build; with another bundler, keep the principle
(redirect the import, emit one classic script, inline it).

```js
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { build } from "vite";

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const MOCK_DIR = here(".");
const FAKES = { "/api": "./fakeApi.ts" };
const OPTIONS = [
  { file: "1-current-list", replace: {} },
  { file: "2-cards", replace: { "/List": "./ListCards.tsx" } },
];

const swapModules = (replace) => {
  const swaps = Object.entries({ ...FAKES, ...replace });
  const used = new Set();
  return {
    name: "swap-modules",
    enforce: "pre",
    resolveId(source, importer) {
      if (!importer || importer.startsWith(MOCK_DIR)) return;
      const swap = swaps.find(([suffix]) => source.endsWith(suffix));
      if (!swap) return;
      used.add(swap[0]);
      return here(swap[1]);
    },
    buildEnd(error) {
      const missed = swaps.filter(([suffix]) => !used.has(suffix));
      if (!error && missed.length) throw new Error(`Never imported: ${missed.map(([suffix]) => suffix)}`);
    },
  };
};

for (const { file, replace } of OPTIONS) {
  const result = await build({
    root: MOCK_DIR, configFile: false, logLevel: "warn",
    plugins: [swapModules(replace), react()],
    build: {
      write: false, assetsInlineLimit: 10_000_000, cssCodeSplit: false, modulePreload: false,
      rollupOptions: { input: here("./main.tsx"), output: { format: "iife" } },
    },
  });
  const { output } = Array.isArray(result) ? result[0] : result;
  const js = output.find(({ type }) => type === "chunk").code.replaceAll("</script", "<\\/script");
  const css = output.filter(({ fileName }) => fileName.endsWith(".css")).map(({ source }) => source).join("\n");
  await writeFile(here(`../${file}.html`), `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width"><title>${file}</title><style>${css}</style>
<div id="root"></div><script>${js}</script></html>`);
}
```

- The `importer` test lets a replacement import the original it wraps; without it, the
  replacement would import itself.
- The `buildEnd` test stops the build when the app renames a module, instead of silently
  producing an option identical to the current screen.
- `configFile: false` ignores the app's Vite config: add back the aliases, CSS plugins and
  `define` values the screen needs.
- Import in `main.tsx` the global styles and fonts that the app's own entry file imports.
- On Vite 8, `rollupOptions` is a deprecated alias of `rolldownOptions`.

When the change sits in the middle of a large component, a `transform` hook can replace a string
in its source. Throw unless the string occurs exactly once: it stops matching at the next edit of
that component. In the replacement, pass a function to `replace`, because `$&` and `$1` in a
string are interpreted.

## Fake data layer

- Export the same names and types as the real module, and reuse the app's schemas or types so a
  change in the contract breaks the build rather than the mockup.
- Keep state in memory and make actions change it, so the interaction and its reverse work. Make
  no network call.
- Expose one function that jumps to a given state, for the option bar.
- If the screen reads the session, the router or feature flags, fake those modules the same way.

## Option bar

- Store the state in the URL hash and append it to the links between files, so that changing option
  keeps the same state.
- Give it a fixed, neutral style unlike the product, and check that it covers no product control at
  phone width.

## When the source moves

A generated file is a snapshot. Rebuild it when the branch has moved before showing it again, and
write a new file rather than replacing an option the user has already chosen.
