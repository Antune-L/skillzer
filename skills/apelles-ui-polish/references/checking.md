# Checking the result

Read this before checking a rendered screen or a mockup.

## Accessibility

For vertically scrolling content, check reflow at 320 CSS px (layout pixels), with no loss of
information or functionality and no horizontal scrolling except where the content requires two
dimensions. Offer a click or tap alternative to dragging unless an exception applies, such as
when dragging is essential. Use a screen reader to check that meaningful status changes are
announced.
[WCAG reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow) · [Dragging movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements) · [Status messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages)

## A realistic task

Include leaving and resuming, with the interruption checks of
[motion](motion.md#handle-interruption-and-reduced-motion). Verify the destination, selection,
input, scroll position and keyboard focus. When evaluating usability with a participant, give
the task without naming the controls and record unassisted completion, hesitation, backtracking
and errors.

## Mockups and demos

A mockup is only testable with enough varied, connected sample data to exercise each
interaction: several periods and years, comparisons, aggregates ("Other"), empty and overloaded
days, extreme amounts and labels. Reuse the product's wording, data shapes and non-personal
catalogue; invent people, messages and amounts, never copy the user's.

Keep base64 fonts and images out of the working file: link them, and inline them only for the
final share. Edit it with targeted patches, without printing the whole file after each edit.

## Layout audit script

`scripts/layoutAudit.js` is a single arrow function to evaluate in the page through the
browser tool. It returns `viewport`, `pageScroll`, `counts` (full totals) and one list per
category capped at 25 examples: `clippedText`, `spilledText`, `offscreen`, `nestedScroll`,
`smallTargets`, `noHoverState`, `hoverMovesLayout`, `nonTabularNumbers`,
`slowOrLinearMotion`, `crampedSiblings` (adjacent controls under 8 px apart), `offAxis`
(marks of one bar off its centre line). Inspect flagged examples and fix or explain any that remain.

### Limits of the script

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
