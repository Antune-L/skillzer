---
name: apelles-ui-polish
description: Use when visually designing, redesigning, polishing or animating a product screen or component (app, dashboard, form) - "refonte visuelle", "améliore le visuel / les animations", "rends ça moins générique / moins slop", "apelles". Not for landing pages, HTML options to choose from before coding (quick-mockup), mockup comparisons (mockup-fidelity-review) or purely functional fixes.
---

# Apelles UI Polish

Design for the task and the product's existing identity. Apply these defaults where they fit the
screen and respect the user's explicit choices.

| Read | When |
|---|---|
| [direction](references/direction.md) | Before any HTML for a new screen, a new art direction, or a screen judged generic |
| [design system](references/design-system.md) | The user gives a visual reference |
| [foundations](references/foundations.md) | Designing or restyling a screen or component: hierarchy, spacing, colour, states, forms, signatures of generated UI |
| [patterns](references/patterns.md) | Adding, replacing or restyling a layer, a picker or a control |
| [details](references/details.md) | Writing layout, text, hover or chart code, then again when a rendered screen shows a defect |
| [motion](references/motion.md) | Designing or changing a transition |
| [checking](references/checking.md) | Before building a mockup, and before checking the rendered result |

## Start with the task

Name the task in the user's terms, how often it occurs, what counts as success and where the
user resumes after leaving or being interrupted. For example, a billing clerk finds the March
invoice, corrects its reference, sees the save confirmed and resumes from the same row and
filters. Use this to decide what to keep visible and which selection, input, scroll position
and keyboard focus should survive the task.

## Set the direction before the look

A new screen, a new art direction or a screen judged generic is **direction work**: follow
[direction](references/direction.md). It asks for a written direction tied to the subject before
any HTML, options that differ in structure, and a subject check before delivery. A local fix
skips it.

## A restyle keeps everything the screen did

- A redesign changes how things look, not what the user can do. Every section, value, hover
  readout, edit action, selector and shortcut of the current screen exists in the new one.
- Removing or merging something is a product decision: propose it, never do it silently.
- An existing product keeps its tokens, fonts, icons, wording and themed elements (a tape mask
  stays a tape mask, it does not become a blur), unless that element is itself under review.
- When the user can pick a theme, palette or accent, every new element follows it, hero and
  decorative ones included. A signature element with its own fixed colours is a defect.
- Restyle the existing component instead of writing a simpler sibling. A new picker next to an
  existing picker is a regression in consistency and usually in capability.
- Never draw an illustration, a scene or an icon by hand in SVG: use the project's icon set and
  assets under a licence the user approves.
- A restyle also covers what the browser draws (scrollbars, selection, focus ring, button
  padding) and the image frames on screen; see [details](references/details.md).

## Layers and controls follow the task

Choose where content goes with the table in [patterns](references/patterns.md), not by ease of
implementation.

- A picker opens in a popover anchored to its field. The detail of an item whose list stays in
  view opens in a side panel on desktop, a bottom sheet on mobile. Neither is inserted in the page
  flow or placed below the fold.
- A control appears once, in the scope it affects, and belongs to a bar, a block or the item it
  affects. A link or button alone on the background looks as if it floats.
- A control pressed several times in a row stays under the pointer when the text beside it
  changes: reserve the width of the longest value between two arrows.
- Every clickable element has hover, focus-visible and pressed states. Hover never moves the
  element or its neighbours, and what it reveals is also reachable by tap and keyboard.

## Space is designed at every size

- Decide per screen which region scrolls and which element absorbs extra space. One scroll
  container per axis per zone.
- On a work screen, a larger display shows more, not wider gaps. At 1920 × 1080 and 2560 × 1440,
  give the added space to what the user works with: more rows, a larger video or chart, a block
  hidden on a laptop. "Let it breathe" does not justify an empty area; focused screens (sign-in,
  a single form, long reading) may keep one.
- Size a text column on its longest realistic line and give the rest to a neighbour. Blocks take
  the height of their content. Layout and type sizes keep adapting past the laptop breakpoint.
- The gap between groups is at least twice the gap inside a group. Adjacent controls are at least
  8 px apart, unless joined into one group with a shared border. A label keeps at least 8 px from
  the edge of its button or tab.
- Values of a list share columns, and everything in one bar shares one centre line within 1 px,
  logo and icons included.

## Text and numbers never fight their container

- Size containers from the longest realistic value (largest amount, negative amount, longest
  label), never from the sample on screen.
- Text either wraps or is truncated on purpose with an ellipsis and access to the full value.
  Amounts and dates are never truncated.
- Numbers use tabular figures, numeric columns align right, and one formatter serves each kind of
  value across the product.
- Text is never thinner or smaller than the product's body token; key figures are heavier than
  their labels.
- Remove captions that repeat an obvious action, such as “Select a day to see its detail.” Keep
  labels, formats, units, legends, consequences and corrections visible where they are needed.

## Motion explains the relationship

Design the start and end states first, then name the visual anchor, where attention lands and what
stays still. Start around 100–300 ms, keep frequent actions responsive (instant where suitable),
and use the same motion for interactions that have the same meaning. When the brief calls for
expression, choose one meaningful moment and a motif the product already uses, describe the
recognizable result after the effect, and judge it after ten repetitions. Handle interruption and
reduced motion per [motion](references/motion.md#handle-interruption-and-reduced-motion).

## While iterating

- The user judges style. After a first choice, ask what still bothers them in the screens they
  kept and start the next round from those, not from new ones. Leave the accepted parts alone.
- Settle the structure first, then show two or three palettes of the chosen screen side by side.
- When the user rejects one element as generic or ugly, answer with two or three variants of that
  element side by side in each theme, not a single fix.
- Apply a reversible change that follows from the user's last choice (the same colour role on
  every instance) and say how to revert it. Never ask a question whose default is to change nothing.
- When the request names a part with several layers or states (a dock's background or its
  selected item), say in one line which one you changed.

## Checking the result

Follow [checking](references/checking.md) for accessibility, the realistic task, sample data and
the audit script.

- **States and sizes:** loading, empty, error and populated; a short phone (375 × 667), 1366 × 768,
  1920 × 1080 and 2560 × 1440 where they fit the product; each supported theme, keyboard only,
  200% zoom.
- **Every view:** every page, tab set, open layer (dialog, panel, picker) and selectable palette,
  at phone and desktop width. Defects hide in the views that are not the landing one.
- **Exploration round of mockups, the exception:** check the main views with the default palette
  on one phone, one laptop and 2560 × 1440, and run the full matrix only on the direction the user
  keeps.
- **Measure, then look:** run `scripts/layoutAudit.js` in the page after each visual change and
  treat its output as leads. Measure gaps and centre lines on bounding boxes: a 2 px offset is
  invisible on a full-page screenshot and obvious to the user. Judge hierarchy, whitespace and task
  completion by looking at the screen and using it. Screenshots cost far more tokens than the
  script's output: read one only for a view it flagged or whose code changed.

## Gotchas

- **`document.fonts.check` is false for a font no text uses yet**, which looks like a missing
  font. Call `document.fonts.load` first, then check.
