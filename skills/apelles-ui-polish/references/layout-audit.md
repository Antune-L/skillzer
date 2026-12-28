# Layout audit script

Read this before running `scripts/layoutAudit.js` on a rendered page.

`scripts/layoutAudit.js` is a single arrow function to evaluate in the page through the
browser tool. It returns `viewport`, `pageScroll`, `counts` (full totals) and one list per
category capped at 25 examples: `clippedText`, `spilledText`, `offscreen`, `nestedScroll`,
`smallTargets`, `noHoverState`, `hoverMovesLayout`, `nonTabularNumbers`,
`slowOrLinearMotion`, `crampedSiblings` (adjacent controls under 8 px apart), `offAxis`
(marks of one bar off its centre line). Inspect flagged examples and fix or explain any that remain.

## Limits

- It does not enter shadow roots or iframes, and cannot read
  external stylesheets on a `file://` page or cross-origin ones (false `noHoverState`). It
  flags re-declared properties in `hoverMovesLayout` and isolated years in
  `nonTabularNumbers`. `crampedSiblings` ignores tile grids and controls separated by another
  element; `offAxis` only looks at rows under 96 px tall and under-reports when a bar has two
  marks or when most marks are shifted. A resized headless Chrome window keeps a layout width
  near 500 px minimum; viewport emulation (Playwright `setViewportSize`, DevTools device mode) gives exact
  phone widths. Read the `viewport` field before concluding about phone widths.
- A browser MCP may refuse `file://` pages: serve the mockup locally, or run the audit
  from a local Playwright script: read the file and evaluate `'(' + source + ')()'`.
