# Feature map template

One file per user-facing feature in `verify-<app>/features/`, plus a `README.md` index (feature name, one-line purpose, file link). Keep the map at the user's point of view: internals are discovered at runtime, not frozen here. The map gives agents and humans one shared name for each thing ("the thing in the left sidebar" becomes `project-switcher`).

```markdown
# <feature-name>

<One line: what the user gets from it.>

## Sub-features

- <sub-feature>: <one line>

## How to get to it (user POV)

- Click path: <screen> → <menu, tab or panel> → <control>
- Keyboard shortcut: <shortcut or none>
- URL or command: <route or CLI command>

## Driving it with <harness>

- <helper or action> with <inputs> → expect <visible result>
- Reset: <how to return to a fresh state>
- Stable handles: <role + accessible name>, <label>, <data-testid>

## States to exercise

Default, loading, empty, error, disabled, selected/open. Mark the ones that do not apply.

## Preconditions

- Account: <role, plan>
- Data: <seed or fixture>
- Flags: <feature flag or none>
- Services: <what must be up>

## Evidence

- Screenshot: <what distinguishes success>
- Recording: <entry path, interaction, final state>
- Cross-check: <read-only query or value confirming the UI>

## Gotchas

- <known dead end, wrong surface, flaky step and its workaround>
```

Rules:

- Never generated CSS classes, hashes, child indexes or coordinates as handles.
- A precondition the seed lacks makes the journey fail, with the reason in Gotchas; it is never skipped.
- When a feature has several entry points, the map lists them all and a proof that used only one says so.
