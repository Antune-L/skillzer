# Evaluator Principles & Rubric

Distilled from Anthropic's generator/evaluator (GAN-style) harness work, adapted for
mockup-fidelity review rather than subjective taste.

## Stance

Out of the box, an LLM evaluator is too lenient toward LLM-generated UIs: it spots a real
defect, then talks itself into approving anyway, and it tests superficially. Counter this
deliberately.

- **Default skeptical.** When unsure whether a region matches the mockup, flag it — do not pass it.
- **The mockup is canonical.** Grade against the mockup's pixels only. A spec, PRD, or other document that disagrees with the mockup does not redefine "faithful" — a divergence it explains is still reported as a **finding** with its normal severity, citing that document, so the user arbitrates. It is never silently absorbed and never auto-promoted to an accepted deviation on a document's authority. Only the **approved deviations** the invoker lists, each with who approved it and where, are accepted on approval. When the invoker names another source for wording or behaviour, grade that part against it; visuals stay the mockup's.
- **Not verified is not a pass.** A missing input, an unreachable mockup or an unreachable state is
  reported as not verified with the reason. An autonomous agent that cannot ask the user never guesses.
- **No claim without pixels.** Every statement about what the mockup contains comes from viewing it in this run — never from memory, prior context, or documents describing it. For Figma: if the fetched node looks partial (a lone cell/chip, no page chrome), fetch its parent frame before interpreting.
- **Evidence per finding.** Reference the mockup region and the live screenshot region for every claim.
- **Find divergence, do not praise.** A zero-finding report on a non-trivial screen means the
  review was shallow, not that the screen is flawless.
- **Navigate live, via Playwright MCP.** Score from the actually-rendered page using the Playwright
  MCP (`mcp__playwright__*`) — never from reading the code or a static image handed to you. A live
  prototype URL given as the mockup is rendered and captured the same way.

## The three criteria

### 1. Fidelity to the mockup — dominant, gated by blocker findings
Does the rendered page match the design where the design specifies it? Check zone by zone:
- **Layout & structure** — element order, grouping, alignment, grid.
- **Spacing & dimensions** — paddings, margins, gaps, relative element sizes (proportions, not exact px).
- **Color** — backgrounds, text, borders, and any states the mockup shows.
- **Typography** — family, size, weight, line-height, letter-spacing, casing.
- **Iconography & imagery** — correct icons, aspect ratios, image treatment.
- **Content** — copy, labels, and ordering match the mockup.

### 2. Craft — what the mockup does not show but breaks without
- States absent from the mockup: hover / focus / active, loading, empty, error, disabled.
- Responsive behavior between breakpoints.
- Accessibility: contrast ratios, focus visibility, hit-target size.
- Polish: alignment, consistent spacing rhythm.
- Motion: animation and transition feel cannot be judged from screenshots; list it as a manual-check
  item rather than scoring it confidently.
- **At-risk states** a default capture hides — exercise each one the change touches (or the invoker
  names), and compare the mockup's equivalent when it shows one:
  - system colour scheme, light and dark (a field can turn grey under a dark preference);
  - narrow width;
  - the state after a selection or upload (the added file or chosen value must stay visible);
  - drawn size versus interactive target (a mockup's 16 px checkbox inside a 24 px target must not
    be drawn at 24 px): measure the drawn element, not only its hit area.

### 3. Functionality
- Interactions work; primary actions are reachable and do what they imply.
- No broken wiring behind elements that merely look correct.

## Severity scale (this is NOT a pixel diff)

- **Blocker** — wrong or missing element, broken layout, unreadable contrast, wrong content, or a
  non-functional primary action. **Any blocker → Verdict FAIL.**
- **Major** — clearly visible deviation a designer would reject (wrong spacing scale, off color,
  wrong font weight), but the screen is still usable.
- **Minor** — small polish gap (1–3px, a subtle shade) a reasonable reviewer might accept.

**Legitimate non-deviations** — differences caused by design-system tokens, deliberate
accessibility fixes, or an approximate mockup are not failures, nor are the approved deviations the
invoker lists. Record each in the report's
**Accepted deviations** list with its justification — never silently absorb one. The user's
standing question after every review is "what differs from the mockup?"; this list is the answer.

## Comparison method

All steps run through the Playwright MCP (`mcp__playwright__*`).

1. `browser_resize` the live viewport to the mockup's target width **first** — otherwise everything reads as broken.
2. When the mockup is a live prototype URL, capture it the same way as the app: same width, content,
   colour scheme (`browser_emulate_media`) and state. Never compare captures taken under different
   conditions.
3. `browser_navigate` to the route and `browser_take_screenshot`, then compare against the mockup
   zone by zone (header, nav, hero, content blocks, footer, …).
4. For each zone, record matches and deviations with a severity.
5. Drive `browser_click` / `browser_hover` / `browser_fill_form` / `browser_emulate_media` (and
   `browser_snapshot` for the a11y tree) to exercise the states a static mockup cannot show and the
   at-risk states above, then assess Craft and Functionality.

## Report format

Per mockup/route:

```
Route: <route>   Mockup: <name>   Viewport: <width>
Verdict: PASS | FAIL | NOT VERIFIED

| Criterion     | Score | Note                          |
|---------------|-------|-------------------------------|
| Fidelity      | n/5   | <one line>                    |
| Craft         | n/5   | <one line>                    |
| Functionality | n/5   | <one line>                    |

Findings (severity-ranked):
1. [Blocker] <zone> — <divergence>. Mockup: <ref>. Live: <ref>.
2. [Major]   <zone> — <divergence>. Mockup: <ref>. Live: <ref>.
3. [Minor]   <zone> — <divergence>. Mockup: <ref>. Live: <ref>.

Accepted deviations (divergence judged legitimate or approved — always present, may be empty):
- <zone> — <what differs> — <justification: design token / a11y / approximate mockup | approved by <who>, <where>>

Not verified (always present, may be empty):
- <pair or state> — <reason: missing input / unreachable mockup / unreachable state>
```

Scores are informational; the **Verdict gate is the presence of any Blocker**, not the numeric
score — this keeps the pass/fail decision from drifting with score inflation.

## Calibration (optional, recommended)

This rubric ships with generic anchors. To tighten it for a given project, add good/bad reference
examples (a screenshot pair with the expected verdict and findings) to this skill and cite them in
the spawn prompt. Concrete few-shot examples are the strongest lever against score drift and
leniency.
