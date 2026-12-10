# Skill quality reference

The qualitative standard behind `scoring/criteria.yaml`: each section names the criterion ids it
explains, so an auditor can justify a lost point with one sentence from here.

## What a skill is

A skill is a directory whose entry point is `SKILL.md`; beside it may sit references, templates,
scripts or data the agent opens on demand. Only the frontmatter is always in context, and only
`SKILL.md` is read on every invocation.

## Identity: name, frontmatter, role

Criteria: S1.1, S1.2, A1.1, C1.1, C1.2, A1.3, A1.4.

- The entry file is `SKILL.md` with YAML frontmatter; commands also declare `name` and `description`.
- The `name` is lowercase kebab-case and equals the directory name. A mismatch makes the skill
  hard to invoke by name and confuses listings.
- A command that reads `$ARGUMENTS` declares an `argument-hint` so the user knows what to pass.
- An agent sets `model:` explicitly and opens with a role statement saying who it acts as.

## The description is a trigger

Criteria: S1.3, A1.2, C1.4.

The model sees every description in every session and uses it to decide whether a request
matches. Score it as a routing rule, not as documentation:

- One or two sentences. Length costs context on every session and blurs the signal.
- It names the moment or request that calls for the skill ("When…", "After…", or phrases the
  user actually types), not how the skill works inside.
- A description that lists internal steps, tools or file types instead of a trigger loses the point.

## One category per skill

Criterion: S1.4.

A skill should fit one of nine families: Library (how to use an API or CLI correctly),
Verification (prove the product works), Data (fetch and analyse from known sources), Business
(automate a team routine), Scaffold (generate project boilerplate), Quality (review or enforce
standards), CI/CD (build, ship, babysit pipelines), Runbook (go from a symptom to a report) and
Infra (operate resources safely, with guardrails). A skill that spans several families usually
triggers poorly and should be split. Report "unclear" when none fits.

## Teach what the model does not already know

Criteria: S2.1, A2.2, A2.1.

Generic advice ("write clean code", "add tests") wastes tokens because the model already follows
it. Points go to project facts, house conventions, surprising constraints and opinions that move
the model away from its defaults. An agent also keeps a single responsibility.

## Gotchas

Criterion: S2.2.

A `## Gotchas` entry records a verified, non-obvious fact about a tool, API or platform that the
model could not guess (a hidden default, a parameter, a quirk). A behavior correction belongs in
the step it concerns, and a repeated one in a check. Entries that restate a rule from the body,
or tell an incident with no new fact, lose the points; no section is fine when there is no such fact.

## Process and deliverable

Criteria: S2.3, S2.4, A2.3, C1.3, C2.2.

The reader should find a clear sequence (numbered steps or phases) and an explicit description of
what the run produces: a report shape, a file, a PR, a verdict.

## Flexible, not railroading

Criteria: S3.4, A2.4.

Skills are reused in situations their author did not foresee. Give the goal, the constraints and
the reasons, then let the model adapt. Penalise long rigid scripts that would break on a slightly
different repository, and unexplained "always" or "never" rules with no stated cause.

## Composition and overlap

Criteria: S3.3, A3.3, S4.3, A3.4.

A skill names the other skills or agents it relies on or hands off to, instead of copying their
content. Two skills or agents whose descriptions cover the same requests compete for the same
trigger; flag the overlap and suggest merging or narrowing one of them.

## Progressive disclosure and size

Criteria: S4.1, S4.2, A4.4, A3.2, C2.3.

Keep `SKILL.md` short (about 200 lines for a skill or agent, 150 for a command) and move detail
into files the entry point names and describes, such as `references/`, `scripts/`, `assets/` or a
`config.json` for per-user setup. Those subfiles do not count against the size limit: a short
entry file with long references is the intended design, not a violation. Scripts are encouraged
because the model then composes existing code instead of rewriting boilerplate.

## Portability, secrets and language

Criteria: S3.1, A3.1, C2.4, S3.2, S4.4.

- No absolute machine paths (`/Users/`, `/home/`, `C:\`); use relative paths or placeholders.
- No tokens, passwords or API keys in any file of the folder.
- Content in English so every agent and contributor can read it.
- State kept between runs (logs, history) lives in a stable data location, not inside the skill
  folder that an update may replace.

## Reliability safeguards

Criteria: A4.1, A4.2, A4.3, C2.1.

Good skills and agents tell the model to verify and cite instead of guessing, describe their
limits and when not to use them, explain what to do when a step fails, and show at least one
concrete example of use.

## Further reading

Source: an Anthropic engineer's public post on how skills are used at Anthropic,
[@trq212 on X](https://x.com/trq212/status/2033949937936085378); see also the
[Claude Code skills documentation](https://code.claude.com/docs/en/skills).
