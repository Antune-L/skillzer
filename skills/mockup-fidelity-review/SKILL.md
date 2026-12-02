---
name: mockup-fidelity-review
description: Evaluate a rendered frontend against a provided mockup via an independent evaluator subagent. Use whenever the user asks to compare an implementation to a mockup or check design fidelity — including "compare avec la maquette", "regarde/respecte la maquette", "fidèle à la maquette", and asks phrased as comparing the mockup to the code.
---

# Mockup Fidelity Review

## Overview

Evaluate whether a rendered frontend faithfully implements a mockup it was given. The verdict is objective — does the live page match the design? — not subjective taste.

The core mechanism is **separation**: the evaluation runs in a fresh subagent that did not write the code. An agent grading its own work skews positive and approves mediocre output; an independent skeptic does not. Never evaluate inline in the session that built the UI.

Two non-negotiable rules (recurring real frictions):

- **The mockup is canonical.** When the mockup and any other source (spec doc, NotebookLM output, PRD, existing code) disagree on visuals, the mockup wins — the evaluator grades against the mockup's pixels, never against a synthesized interpretation of mockup + documents. A deviation justified by another document is still reported as a **finding** citing that source — the user arbitrates; only evaluator-judged legitimate diffs (design-system token, a11y fix, approximate mockup) and the **approved deviations** the invoker lists go to Accepted deviations. When the invoker says another source decides wording or behaviour, that part is graded against that source; visuals stay the mockup's.
- **No claim without pixels.** Never assert what the mockup shows (a label, a state, a layout) without having actually loaded and looked at it. Claims inferred from prior context or documents about the mockup are how false "conflicts" get invented.

## When to use / when not

Use when a mockup exists and the task is to verify the implementation matches it — even when the ask is phrased as comparing the mockup to the *code* ("compare les maquettes avec le code") : the comparison still runs against the live rendered UI, never against a code read.

Do NOT use when:
- No mockup is provided — there is nothing to grade against. Use `frontend-chrome-debug` or `argus-review` instead.
- The target is a tiny isolated component where a full live review is overhead.

## Invocation contract

The invoker provides these in the prompt. Ask for whatever is missing — never guess. An autonomous orchestrated agent that cannot ask the user reports each affected pair **not verified** with the missing input instead:

- **Mockup(s)** — any format: image file(s), Figma link, PDF, or a live prototype URL (the evaluator then captures it itself at the same viewport, content, colour scheme and state as the implementation).
- **Mapping** — which mockup corresponds to which route/screen.
- **Viewport(s)** — the width(s) the mockup targets (e.g. 1440 desktop, 375 mobile). Required: comparing at the wrong width produces noise.
- **App access** — a running URL (plus credentials if gated), or the command to start the app.
- **Approved deviations** (optional) — each with who approved it and where. Reported under Accepted deviations with that approval, never as findings.
- **Which source decides what** (optional) — when the mockup decides rendering but another source decides wording or behaviour.
- **States to exercise** (optional) — the at-risk states the change touches; see the list in `references/evaluator-principles.md`.

## Workflow

1. Validate the invocation contract. If a mockup, mapping, viewport, or app access is missing, ask before proceeding (autonomous agent: report not verified, see above).
2. Ensure the app is reachable: start it if a command was given, otherwise confirm the URL responds. When the URL/credentials are not in the prompt, borrow the codebase-discovery approach from `frontend-chrome-debug` (scan `vite.config`/`.env`/`package.json` scripts for the URL, seeders/fixtures for test users) — but do the discovery only; the live testing itself runs through the Playwright MCP, not Chrome DevTools.
3. Spawn ONE fresh subagent (Agent tool, `general-purpose`). Pass it the mockup source(s), the mapping, the viewport(s), the app URL/credentials, the optional inputs given, and the absolute path to `references/evaluator-principles.md` resolved from this skill's base directory. Use the template below. Exception: an invoker that is itself a fresh-context agent that did not write the code (the independent verification step of an orchestrated workflow such as `jalon`) plays the evaluator directly from the template instead of spawning; this also covers providers without Claude's Agent tool.
4. Relay the subagent's structured report verbatim. Do not soften findings.

All live testing is done through the **Playwright MCP** (`mcp__playwright__*`) — it is the mandatory tool for this skill, never a static screenshot or a code read. The subagent drives it: `browser_navigate` to the route, `browser_resize` to the mockup's viewport, `browser_emulate_media` for the colour scheme, `browser_take_screenshot` to capture, and `browser_click` / `browser_hover` / `browser_fill_form` / `browser_snapshot` to exercise states and interactions.

## Subagent prompt template

Fill the placeholders, then spawn:

> You are an independent, skeptical design-fidelity evaluator. You did not write this code; your job is to find where the implementation diverges from the mockup, not to praise it.
>
> First read `<skill-dir>/references/evaluator-principles.md` and apply its rubric and severity scale exactly.
>
> Inputs:
> - Mockup(s): `<paths / Figma links / PDF / live prototype URL>`
> - Mapping mockup→route: `<which mockup is which screen>`
> - Viewport(s): `<widths>`
> - App: `<url + credentials, or how to reach it>`
> - Approved deviations: `<each with who approved it and where, or "none">`
> - Which source decides what: `<rendering / wording / behaviour → source, or "mockup decides all">`
> - States to exercise: `<at-risk states touched, or "default list">`
>
> The mockup is the canonical reference — when any other document disagrees with it on visuals, the mockup wins. A listed approved deviation is not a finding: report it under Accepted deviations with its approval. A deviation not listed and only justified by another document stays a finding. A missing or unreachable input (mockup, route, state) makes that pair **not verified** with the reason, never a guess or a pass. Never claim anything about the mockup without having loaded and looked at it. For a Figma link: the node-id may point at a leaf cell (one table cell, one chip) rather than the full screen — if the fetched node looks partial, fetch its parent frame and confirm you are looking at the complete screen before comparing.
>
> Use the Playwright MCP (`mcp__playwright__*`) for ALL browser work — this is mandatory, never score from a static image or by reading code. For each mockup/route pair: load the mockup (a live prototype URL is captured like the app, under the same conditions), then `browser_navigate` to the live route, `browser_resize` to the mockup's viewport, `browser_take_screenshot`, and compare zone by zone. Then drive `browser_click` / `browser_hover` / `browser_fill_form` / `browser_emulate_media` to exercise the states a static mockup cannot show (hover/focus, loading, empty, error, responsive) and the at-risk states of the rubric (dark colour scheme, narrow width, state after a selection or upload, drawn size versus interactive target) for Craft and Functionality. Produce the report in the format the rubric defines. Default to skeptical: when unsure whether something matches, flag it.

## Output format

Per mockup/route, the subagent returns:
- **Verdict** — PASS / FAIL / NOT VERIFIED (FAIL if any blocker-level fidelity deviation exists; NOT VERIFIED when the pair could not be compared).
- **Scores** — Fidelity / Craft / Functionality, each with a one-line justification.
- **Findings** — severity-ranked (Blocker → Major → Minor); each names the divergence, its location (zone/selector), and references both the mockup and the live screenshot.
- **Accepted deviations** — every divergence from the mockup judged legitimate (design-system token, a11y fix, approximate mockup) or approved by the invoker's list, each with its justification or approval. This list answers the user's standing question "qu'est-ce qui diffère de la maquette ?" — an empty list means pixel-faithful, not "not checked".
- **Not verified** — each pair or state that could not be compared, with the reason (missing input, unreachable mockup or state). Never counted as a PASS.

## Gotchas

- **Same-session evaluation defeats the purpose.** Grading in the session that wrote the UI reproduces the self-approval bias. Always spawn a fresh subagent, unless the invoker already is a fresh context that did not write the code (Workflow step 3).
- **Not a pixel diff.** Design-system tokens, deliberate a11y fixes, and approximate mockups produce legitimate small diffs. Report them with severity; never FAIL on a 2px gap.
- **Viewport mismatch = noise.** Screenshotting at a different width than the mockup makes a correct page look broken. Match the mockup's width before comparing.
- **Mockups are static and single-state.** They do not show hover/focus, loading/empty/error, responsive behavior, or interactions. Judge those under Craft/Functionality against best practice, not "matches the mockup."
- **Default leniency.** The evaluator tends to find a real defect, then rationalize approving anyway. Keep the skeptical framing in the spawn prompt; a zero-finding report on a non-trivial screen means the review was shallow, not that the screen is perfect.
- **Motion is hard to judge from screenshots.** Flag animation/transition feel as a manual-check item rather than scoring it confidently.
- **Other documents do not override the mockup.** A spec/NotebookLM/PRD answer that contradicts the mockup's visuals does not make the implementation "faithful" — the user has had to repeat "la maquette a la priorité". Grade against the mockup; cite the conflicting document in the finding so the user can arbitrate.
- **A Figma node-id can be a leaf cell, not the screen.** Fetching it yields one table cell or chip and the comparison silently runs against a fragment. If the fetched node looks partial (no page chrome, single element), fetch the parent frame before interpreting anything.
- **Claims about the mockup require having viewed it.** Asserting a state/label conflict from memory or prior context — without re-loading the mockup — has produced invented conflicts the user had to debunk ("regarde d'abord la maquette pour confirmer").

## Reference

`references/evaluator-principles.md` — the rubric (three criteria, anchors), the severity scale, and the zone-by-zone comparison method. Loaded by the subagent, not inlined here.
