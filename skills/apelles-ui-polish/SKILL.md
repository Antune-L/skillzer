---
name: apelles-ui-polish
description: Use when visually designing, redesigning, polishing or animating a product screen or component (app, dashboard, form) - "refonte visuelle", "améliore le visuel / les animations", "rends ça moins générique / moins slop", "apelles". Not for landing pages, HTML options to choose from before coding (quick-mockup), mockup comparisons (mockup-fidelity-review) or purely functional fixes.
---

# Apelles UI Polish

Design for the task and the product's existing identity. Apply these defaults where they fit the
screen and respect the user's explicit choices.

- Read [foundations](references/foundations.md) for task design, hierarchy, spacing, states,
  forms and the signatures of generated UI to avoid.
- Read [patterns](references/patterns.md) to choose a component for a task.
- Read [details](references/details.md) for rendering defects and their likely causes.
- Read [motion](references/motion.md) when designing or changing transitions.
- Read [design system](references/design-system.md) when the user gives a visual reference.

## Start with the task

Name the task in the user's terms, how often it occurs, what counts as success and where the
user resumes after leaving or being interrupted. For example, a billing clerk finds the March
invoice, corrects its reference, sees the save confirmed and resumes from the same row and
filters. Use this to decide what to keep visible and which selection, input, scroll position
and keyboard focus should survive the task.

## Set the direction before the look

This step, the structural options and the subject check below are **direction work**: a new
screen, a new art direction, or a screen judged generic. A local fix skips them all.

Deduce the direction from the request and the product and continue. Ask only when the subject
itself cannot be inferred. Write it before any HTML, in `direction.md` next to the mockups, in
three or four lines per option: the subject fact it is built on, what that fact changes on
screen, its typeface and its colours, each with a reason. An unwritten direction gets skipped.

Test it on paper first: if it would read the same for another product of the category, it is not
a direction yet. "Resume, compare, track" fits any video site; what people do with this content
does not.

- **Question:** what the user asks of this screen first. The answer may change reading order,
  comparison, grouping or interaction. On a collection people compare, it is visible on every
  item: the balance and due date of an invoice, the cooking time of a recipe.
- **Subject:** a few concrete facts, such as its objects, documents, units and gestures. Take them
  from what the product is about, not from the kind of screen: a list, a card and a progress bar
  are not facts of the subject. Set aside the first staging the subject calls to mind (calligraphy
  grids for Chinese, characters lined up on a stage for a party game): every product about it
  uses it.
- **Consequence:** what those facts change in the layout or in a component. A direction made
  only of adjectives and exclusions ("dense, thin rules, small radii") is not finished.
- **Signature, only if the subject offers one:** a device that does a job better than the
  existing control. Start with the smallest place where it helps, and repeat it only when
  comparing items requires it. Describe it idle and active. Title, search and main action stay
  conventional. If it imitates a real object, it behaves as people expect of that object.
- **References, if the user gives some:** before drawing, extract their palette, typefaces,
  component shapes and page structure and compile them into one design system, per
  [design system](references/design-system.md).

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
- A restyle also covers what the browser draws (scrollbars, selection, focus ring, button
  padding) and the image frames on screen; see [details](references/details.md).

## A new art direction stays out of generated-UI clichés

- A mood or palette in the brief asks for colours, not for the signatures listed in
  [foundations](references/foundations.md) (gradient text, glows, sparkles). Check the mockup
  against that list before delivering it.
- Never draw an illustration, a scene or an icon by hand in SVG. Use the project's icon set and
  assets under a licence the user approves.
- Real content carries the visual: a mini-game tile shows a sample of the game, not a decoration
  around its name. Without images, use typography or a shape computed from the product's data.
- Every colour has a link and a role, per [colour](references/foundations.md#colour). A large flat
  bright area under very bold condensed titles is the new default look: use it only with a reason.
- Backgrounds stay quiet behind dense work. On a lobby, a title screen or a game board, the
  setting may be the background as long as text and controls stay legible.
- Without an existing product font, choose the typeface on the product's real words. The system
  font needs a reason, like any other.

## While iterating

- Direction work starts with options that differ in structure, not with one mockup whose
  background and font can be switched. `quick-mockup` decides their number; without it, show
  three side by side. Replace an option unless its dominant region, grouping or main interaction
  changes how the task is done: a moved title or another filter does not count. Write each
  option's markup and styles on its own; one template with swapped colours gives one option in
  several skins. When the user fixes the layout or asks to match a reference exactly, vary only what is left open.
- When the user rejects one element as generic or ugly, answer with two or three variants of that
  element side by side in each theme, not a single fix.
- The user judges style. After a first choice, ask what still bothers them in the screens they
  kept and start the next round from those, not from new ones. Leave the accepted parts alone.
- Settle the structure first, then show two or three palettes of the chosen screen side by side.
- Apply a reversible change that follows from the user's last choice (the same colour role on
  every instance) and say how to revert it. Never ask a question whose default is to change nothing.
- When the request names a part with several layers or states (a dock's background or its
  selected item), say in one line which one you changed.

## The component follows the user's task

- Choosing a value for a field with a custom picker (date, month, colour): a popover anchored
  to that field. It opens next to it, moves nothing, closes on select. Never a block inserted
  in the page flow. Plain option lists stay a select or combobox.
- Detail of an item while the list or calendar stays in view: side panel on desktop, bottom
  sheet on mobile. Never content below the fold that forces a scroll.
- Short edit: modal. Long task: page. Short explanation of one mark: tooltip.
- An editor opened from a panel stacks above it; the panel stays open underneath and does not
  replay its entrance when the editor closes.
- A control appears once, in the scope it affects.
- A calendar can change month and year directly, preselects the date implied by the context,
  and looks like the product's other pickers.

## Space is designed at every size

- Decide per screen which region scrolls and which element absorbs extra space. One scroll
  container per axis per zone. Keep any necessary two-dimensional scrolling local to the
  content that requires it, such as a wide data table.
- On a work screen, a larger display shows more, not wider gaps. At 1920 × 1080 and 2560 × 1440,
  give the added space to what the user works with: more rows, a larger video or chart, a block
  hidden on a laptop. "Let it breathe" does not justify an empty area; focused screens (sign-in,
  a single form, long reading) may keep one.
- Size a text column on its longest realistic line and give the rest to a neighbour. Columns set
  only in fractions turn a wide screen into gaps.
- Blocks take the height of their content; stretching one and centring its content makes a hole.
- No magic heights tuned at one viewport. Check a short phone (375 × 667), 1366 × 768,
  1920 × 1080 and 2560 × 1440 where those sizes fit the product. Layout and type sizes keep
  adapting past the laptop breakpoint.
- Related things are close, unrelated things are apart: the gap between groups is at least
  twice the gap inside a group.
- Separate adjacent controls are at least 8 px apart, unless deliberately joined into one
  group with a shared border. A label keeps at least 8 px from the edge of its button, tab or
  segment; segments are sized from their longest label, not as equal fractions.
- Siblings share edges: the values of a list or legend sit in common columns, icon buttons in
  a row share one box size and one centre line.
- Every control belongs to a bar, a block or the item it affects. A link or button alone on the
  background looks as if it floats.
- Everything in one bar shares one centre line, across groups: logo, navigation icons, labels
  and action buttons, within 1 px.

## Text and numbers never fight their container

- Size containers from the longest realistic value (largest amount, negative amount, longest
  label), never from the sample on screen.
- Text either wraps or is truncated on purpose with an ellipsis and access to the full value.
  Amounts and dates are never truncated.
- Every amount, counter and table number uses tabular figures; numeric columns align right.
- One formatter per kind of value across the product.
- Text is never thinner or smaller than the product's body token; key figures are heavier
  than their labels; no letter spacing on numbers.
- Remove captions that repeat an obvious action, such as “Select a day to see its detail.”
  Keep labels, formats, units, legends, consequences
  and corrections visible where they are needed. Put optional explanations in help that users
  can open by pointer or keyboard.

## Everything interactive answers

- Every clickable element has hover, focus-visible and pressed states, including custom ones:
  tabs, segmented options, calendar cells, legend rows, chart marks, cards.
- Hover never moves the element or its neighbours: change colour, background, border colour or
  shadow, not position or size.
- A control pressed several times in a row stays under the pointer when the text beside it
  changes: reserve the width of the longest value between two arrows.
- A tooltip sits beside the pointer, never under it, flips at the edges, and only appears when
  it adds information.
- What hover reveals is also reachable by tap and keyboard.
- A chart readout matches the point under the pointer at every width, and a restyled chart
  keeps its hover and comparison behaviour.

## Motion explains the relationship

- Design the start and end states first. Decide whether the change follows the same object,
  moves through an ordered sequence, changes state, follows a gesture or switches between
  independent views. Name the visual anchor, where attention lands and what stays still.
- Use roughly 100–300 ms as a starting range for short transitions. Keep frequent actions
  responsive, including instant changes where suitable. Move directly with the pointer during
  a drag. Choose similar behavior for interactions that have the same meaning.
- When the brief calls for expression, choose a meaningful moment and a visual motif the
  product already uses. Describe the recognizable result after the effect and how the motion
  feels after ten repetitions.
- Handle interruption and reduced motion per [motion.md](references/motion.md#handle-interruption-and-reduced-motion).

## Checking that the screen belongs to its subject

For direction work only. A clean audit says nothing about this, and no count or threshold
replaces it.

- Set aside decoration, logo and images, then name the visible decision that helps someone do
  this particular task. Renamed fields, a themed banner or one odd column do not count. If there
  is none, revise what is open to change. A conventional structure passes when its hierarchy
  serves the task, as in a ledger, settings or sign-in.
- At first sight, someone new to the product can tell what the page is for and finds its main
  action. A list that looks like the page it opens fails.
- A separate reviewer is optional and looks for defects: hidden controls, clipped text, options on
  the same skeleton. Its approval says nothing about style, so never report it as proof that a
  screen is not generic.

## Checking the result

Check rendered loading, empty, error and populated states. Use representative phone and
desktop sizes, each supported theme, keyboard-only interaction and 200% zoom. For vertically
scrolling content, also check reflow at 320 CSS px (layout pixels), with no loss of information
or functionality and no horizontal scrolling except where the content requires two dimensions.
Offer a click or tap alternative to dragging unless an exception applies,
such as when dragging is essential. Use a screen reader to check that meaningful status changes
are announced.
[WCAG reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow) · [Dragging movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements) · [Status messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages)

Try a realistic task that includes leaving and resuming, with the interruption checks of
[motion.md](references/motion.md#handle-interruption-and-reduced-motion). Verify the destination,
selection, input, scroll position and keyboard focus. When evaluating usability with a participant, give the task
without naming the controls and record unassisted completion, hesitation, backtracking and errors.

One view checked is not a screen checked. The same checks apply to every page, every tab set,
every open layer (dialog, panel, picker) and every selectable palette, at phone and desktop
width: defects hide in the views that are not the landing one. An exploration round of
mockups is the exception: check its main views with the default palette on one phone, one laptop
and 2560 × 1440, and run the full matrix only on the direction the user keeps. Gaps and centre
lines are measured on the render (bounding boxes), not judged by eye: a 2 px offset is invisible
on a full-page screenshot and obvious to the user.

Run `scripts/layoutAudit.js` in the page after each visual change and treat its output as leads for
rendered checks, per [layout audit](references/layout-audit.md). Judge hierarchy, whitespace and
task completion by looking at the screen and using it. Screenshots cost far more tokens than the
script's output: read one only for a view it flagged or whose code changed.

A mockup or demo is only testable with enough varied, connected sample data to exercise each
interaction: several periods and years, comparisons, aggregates ("Other"), empty and
overloaded days, extreme amounts and labels. Reuse the product's wording, data shapes and
non-personal catalogue; invent people, messages and amounts, never copy the user's.

Keep base64 fonts and images out of the working mockup file: link them, and inline them only
for the final share. Edit it with targeted patches, without printing the whole file after each
edit.

## Gotchas

- **`document.fonts.check` is false for a font no text uses yet**, which looks like a missing
  font. Call `document.fonts.load` first, then check.
