---
name: quick-mockup
description: When the user describes a feature or screen and wants to see and choose between HTML options before any code - "maquette", "maquette-moi", "propose plusieurs options visuelles", "mock this up", "show me 3 options", "quick-mockup". Not for polishing an existing screen in the code (apelles-ui-polish) or comparing an implementation with its mockup (mockup-fidelity-review).
---

# Quick Mockup

Turn a described feature into at least three HTML options the user can open, compare and answer
in a few words ("go 2", "B with A's background"). The product code does not change until the user
gives the order to build.

**Deliverable:** self-contained HTML the user opens with a double-click, one screenshot per
option in the reply, one recommendation, and a clear way to answer.

## 1. Frame the request

- Work from the branch the user names, else the current one, and compare it with its `origin/`
  counterpart: a mockup of an outdated screen gets rejected for the wrong reason.
- Find the real screen and read every reference the user cites (another project, a theme, an
  image). State in one line the element concerned and the level of change: detail, component,
  screen or art direction.
- Ask only when the target cannot be inferred. Otherwise state the assumption and continue.
- For a new screen, a new art direction or a screen judged generic, apply the direction step of
  `apelles-ui-polish` now, when it is installed. When the user gives visual references, it
  includes compiling them into a design system.

## 2. Choose the options

- Give at least three options for a feature, even when the request says "a mockup". An explicit
  number from the user wins. Go beyond three only when the choice has more real axes.
- Before building, write one line per option: number, name, the decision it changes, its cost.
  Replace an option that differs from another only by colour or spacing, unless colour or
  spacing is the subject.
- For a new screen or art direction, also list for each option what sits top left, the dominant
  region, the grouping and the main control. Replace an option unless its dominant region,
  grouping or main interaction changes how the task is done: a moved title or another filter does
  not count. When the user fixes the layout or wants an exact match, vary only what is left open.
- Give every option the same records and facts, so the choice bears on the design.
- Example for "show who already answered": 1 · Bubbles on the players (seen at a glance, crowded
  above eight players); 2 · Feed under the question (keeps the order, takes height);
  3 · Side column (full history, hidden on a phone).

## 3. Build on the real app

- **An app exists:** render its real components, styles and wording, and change only what the
  option is about. A new art direction keeps the app's features, data and wording; its
  arrangement may change within the scope of the request.
  Read [real-app](references/real-app.md) for the build, the fake data layer and its pitfalls.
- **No app, or it cannot be imported:** write a standalone page, and say so. If an app exists,
  reproduce its layout, tokens and wording from the source.
- Add no feature the user did not ask for. An idea worth having goes in the reply, not on screen.
- Reuse the product's catalogue and data shapes. Invent people, messages and amounts, but take the displayed
  rules and scoring from the app's code and active settings. Never copy real user data or secrets
  into the file.
- Show the device, state and interaction the request is about, the reverse action (close, undo,
  leave) and a realistic volume, including the longest label and enough rows to fill the
  tallest screen checked.
- Use `apelles-ui-polish` for visual quality when it is installed, and for direction work the
  subject check of its `references/direction.md` before presenting.

One file per option when options modify the real app, one page with a switcher otherwise. Either
way, the same small bar, visibly separate from the product, moves between options and states and
keeps the current state when the option changes.

Write to the project's existing mockup folder, else `mockups/<feature>/`. Leave it uncommitted.
Never overwrite an option the user has kept: a new round gets new file names.

Build alone by default. When the user asks for subagents, give each one option and the same
written brief (data, screens, sizes, limits, output path), and tell them not to spawn others.

## 4. Check in a browser

Open each file with `playwright-cli` when available, at the sizes that matter for the request.
When the `heavy-check` skill is installed, open it through its `browserSlots.py` (the limit shared by
every agent on the machine) and close each session as soon as its option is checked. Run the local
server and the browser commands outside the agent sandbox, where that script always refuses and where
the graphics card is hidden: a 3D option drawn by the processor cannot be judged.
`playwright-cli` refuses `file://` pages: serve the folder on `127.0.0.1` for the check (the
delivered file still opens with a double-click; HTTP hides `file://`-only failures, so the file has
no `type="module"` script and loads nothing with `fetch`). For a desktop screen, include 1366 × 768,
1920 × 1080 and 2560 × 1440: nothing overflows or scrolls sideways at the smallest, and the added
space at the larger ones shows more content or a larger main area, not wider gaps. For a phone
screen, check portrait (390 × 844) and landscape (844 × 390). Go through the main interaction and its reverse,
look at the screenshots, and fix console errors, clipped text and anything that differs from the
real screen without being the subject.

## 5. Present

Use the same number and name in the file name, the bar and the reply. For each option: its
screenshot, its absolute path, one gain and one cost. Then:

- one recommendation with its reason; combining two options is a valid recommendation;
- what is invented or simulated, and the other screens the feature would affect that are not
  mocked;
- the closing line, in the user's language: "« go 2 » pour implémenter, ou dis ce que tu changes."

Then stop and wait.

## 6. Handle the answer

| The user says | Do |
| --- | --- |
| "go 2", with or without extra orders | Follow exactly what is ordered, then step 7 |
| A question, a mix or a tweak, with no order to build | Answer or redo the mockup, then wait again |
| Picks one but is not fully satisfied | Ask what bothers them, then start from that screen in a new file and change only that. For colours, show two or three palettes of it |
| "None of them" | Ask what is wrong if it is not said, then change the axes of choice, not the details |

Choosing an option is not an order to commit, push or open a PR.

## 7. Hand off to the implementation

- Keep the chosen file out of temporary folders until the feature is done.
- Give the implementer (yourself, `hermes-feature` or another agent) its absolute path, the screen
  it maps to, the sizes, the changes approved in the conversation and the simulated parts.
- An untracked mockup is absent from a new worktree and from another machine: copy or send it.
- Say so when the choice makes an existing PRD or ticket wrong.
- Once built, `mockup-fidelity-review` compares the result with the chosen file.

## Gotchas

- **Chromium blocks `<script type="module" src>` on `file://` pages** (CORS, origin `null`) and
  the page stays blank. Inline a classic script (IIFE bundle).
- **T3 Code's `html_preview` and `html_render`** cap inline HTML at 512,000 characters, which a
  bundled app with its fonts can exceed, and reject `vh` units. When a mockup does not fit, show
  screenshots by absolute path rather than altering the mockup.
