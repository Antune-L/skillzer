# Design system from references

Read this when the user gives a visual reference: a site, an app, a screenshot, a brand file.

## Decide what the reference governs

| The user says | Do |
|---|---|
| "Exactly like this" | Keep the observed layout and styling within the scope of the request. No structural variation. |
| "In this spirit", or nothing precise | Say which visual and structural principles you take, which you leave, and why. |
| Named parts ("its colours", "this menu") | Take those parts only. |

- **Several references:** follow the user's priorities, else take the structure from the one
  closest to the task and borrow compatible parts from the others. Do not average them. Ask only
  when the conflict changes the intended experience.
- **Existing product:** its own decisions stand unless the request opens them to change.
- **A reference that looks generic itself:** keep the traits the user asked for, leave out the
  incidental clichés listed in [foundations](foundations.md) and say so.

## Extract

Inspect every reference you can open. If one needs a login or blocks automation, say so and use
the captures supplied; ask for a screenshot only when it is essential.

| Part | What to record |
|---|---|
| Palette | Main colours with their role (background, surface, text, action, state) and a rough share of the visible area. Count images and gradients apart. An action colour matters even when it covers under 1 %. |
| Type | Families, sizes, weights and line heights by role |
| Component shapes | Radius, border, shadow, height, padding and visible states of buttons, fields, cards, navigation |
| Page structure | Per page type: regions and their order, columns, density, what dominates, what repeats, what changes between phone and desktop |

- **Live page:** read computed styles in the browser at phone and desktop width and compare them
  with the render. A font stack does not tell which font was loaded, and the order of the code
  does not tell the order on screen.
- **Image:** note its size, sample flat areas away from edges, and guess neither the font name,
  the other screen widths nor the hidden states.
- Mark each value as observed, estimated or added by you.
- Leave logos, illustrations, texts and motifs that belong to the brand. Use only fonts and assets
  licensed for the project; otherwise name the substitute and check that text still fits.

## Compile

Write one design system limited to the scope of the request: colour tokens by role, type scale,
spacing, radius and border rules, component shapes with their states, and one template per page
type (fixed regions, order, what changes on a phone). Add only the states and themes the
deliverable needs. Check contrast before adopting a colour pair.

- **While exploring:** keep it in the mockup folder as `DESIGN.md`, with the same tokens as CSS
  variables written inside each HTML file. Never touch the product's tokens or documents.
- **Once the user orders the implementation:** map the values to the product's existing tokens
  first and list the differences, then update its tokens and its design document. For a new
  product, create `DESIGN.md` at the root and one stylesheet with the tokens.

Every option and screen uses these tokens and these templates. Options vary what the templates
leave open.

## Keep it alive

Add the user's picks and rejections to the same document, with their reason and the screen they
concern. Read it before the next direction.
