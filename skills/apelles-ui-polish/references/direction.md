# Direction work

Read this before any HTML for a new screen, a new art direction, or a screen judged generic.

## Write the direction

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
  [design system](design-system.md).

## Stay out of generated-UI clichés

- A mood or palette in the brief asks for colours, not for the signatures listed in
  [foundations](foundations.md) (gradient text, glows, sparkles). Check the mockup
  against that list before delivering it.
- Real content carries the visual: a mini-game tile shows a sample of the game, not a decoration
  around its name. Without images, use typography or a shape computed from the product's data.
- Every colour has a link and a role, per [colour](foundations.md#colour). A large flat
  bright area under very bold condensed titles is the new default look: use it only with a reason.
- Backgrounds stay quiet behind dense work. On a lobby, a title screen or a game board, the
  setting may be the background as long as text and controls stay legible.
- Without an existing product font, choose the typeface on the product's real words. The system
  font needs a reason, like any other.

## Options

- Direction work starts with options that differ in structure, not with one mockup whose
  background and font can be switched. `quick-mockup` decides their number; without it, show
  three side by side. Replace an option unless its dominant region, grouping or main interaction
  changes how the task is done: a moved title or another filter does not count. Write each
  option's markup and styles on its own; one template with swapped colours gives one option in
  several skins. When the user fixes the layout or asks to match a reference exactly, vary
  only what is left open.

## Check that the screen belongs to its subject

A clean audit says nothing about this, and no count or threshold replaces it.

- Set aside decoration, logo and images, then name the visible decision that helps someone do
  this particular task. Renamed fields, a themed banner or one odd column do not count. If there
  is none, revise what is open to change. A conventional structure passes when its hierarchy
  serves the task, as in a ledger, settings or sign-in.
- At first sight, someone new to the product can tell what the page is for and finds its main
  action. A list that looks like the page it opens fails.
- A separate reviewer is optional and looks for defects: hidden controls, clipped text, options on
  the same skeleton. Its approval says nothing about style, so never report it as proof that a
  screen is not generic.
