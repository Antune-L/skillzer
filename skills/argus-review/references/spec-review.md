# Specification review

## Usable specification

Treat a source as a specification when it states at least one concrete, applicable criterion for the reviewed change. An accepted PRD or decision, explicit acceptance criteria in the request or PR body, or a bound mockup with extractable functional requirements can qualify. A title, commit message, general goal, or inaccessible link alone cannot.

Freeze an intent file in the scratch dir for the reviewed revision. Include source references, exact criterion text with stable IDs (or labeled excerpts from a bound mockup), and any additional intent or source limitations. Index explicit criteria without deriving new requirements from the diff. Record missing or conflicting sources. Use the specification workflow when some criteria can be checked, and report any relevant criteria or sources still unavailable. Otherwise use the ordinary workflow and report why specification coverage is unavailable. An absent spec alone does not make an ordinary review incomplete. An explicitly required or known applicable source that could not be checked does.

## Independent reviews

In the same parallel fan-out, use the existing logic reviewer for **Behavior** and add one **Specification compliance** reviewer. Both return `logic` findings under the existing contract. Track their role and input access by dispatch. Keep reviewer replies private until both are collected.

- **Behavior:** dispatch without inherited history. Include only scope, neutral diff and code context, and methodology. Exclude the user's brief, PR/issue discussions, commit messages, mockups, and spec files or excerpts. When shipped in the patch or snapshots, omit explicit specification material from this reviewer's view while keeping implementation, test assertions, and repository-wide technical rules. Keep the authoritative patch for every other role. Tell the reviewer to avoid browsing for intent or reading other replies. For project signals, read technical repository rules only and skip feature specifications, PR metadata, commit messages, and scratch files outside the envelope. If exposed to them or unable to isolate the evidence, exclude the affected reply, record the exposure, and retry in fresh context once. If isolation is still unavailable, mark the review incomplete.
- **Specification compliance:** dispatch in fresh context with the authoritative patch and the frozen intent file. Provide neither the Behavior output nor any other reviewer's conclusions. Cover explicit criteria and compare the implemented behavior to the spec. Use only the supplied intent sources. Code and tests establish what was implemented, while the specification establishes what was required.
- Record actual intent access by role, including any accidental exposure, in the local report. The coordinator and arbiter see the sources. Ordinary logic and its verifiers record the sources they received when the specification workflow is unavailable.

### Behavior

Use the logic dimension's domain checks, including old data, recurrence, transitions, calculations, permissions, and cross-layer consistency. Establish the relevant invariant from observable behavior or repository evidence. Follow changed values from entry and validation through persistence or transformation to the place they are used. Compare the previous and current result at that use. Where affected, trace failed or degraded operations and reachable retry, restart, or concurrent sequences. Check whether relevant test assertions would detect the defect or enshrine a wrong outcome. Use the independent invariant to decide the correct result. Distinguish read tests from executed checks.

### Specification coverage

Check each criterion against its implementation and relevant consumers, including omitted behavior and unchanged paths that still affect the change. Quote the exact requirement in every mismatch, cite the affected code, and state the observable result. A missing implementation needs a bounded search where the behavior should live. An inaccessible or ambiguous criterion stays unresolved.

Record one compact `notes[]` entry per criterion: `Specification coverage [<id>]: <met|gap|unverified|out-of-scope> — <evidence or reason>`. Cite the inspected path/line or executed check and mark the evidence `static`, `executed`, or `unverified`. Mark an evidenced deviation as `gap` and reference its finding ID. Give the scope reason for non-applicable criteria. `Met` requires evidence sufficient for that criterion. When static evidence cannot establish it, report `unverified`. Missing, duplicate, or unverified entries, a gap with no supported disposition, or a missing applicable source make coverage incomplete. Honor the existing token limit with short entries. If criteria still cannot all be reported, identify those unchecked and mark coverage partial.

## Arbitration

After validating, splitting, and grouping the findings from all reviewers, dispatch one fresh read-only arbiter. Use the frozen intent file, coverage entries, and all grouped candidates, including nits. This replaces the ordinary verifier pipeline at both depths. Provide absolute paths to those artifacts, the authoritative patch and snapshots, and [verifier.md](verifier.md) (§Verdicts and the refutation checks in §Dispatch envelope). Verify only relevant evidence. The arbiter uses static evidence and results already returned by the reviewers: it runs no project check, test or script. Where existing PR threads are available, use them to test the precise scenario and expectation. Confirm the criterion index covers the source and reconcile coverage with the dispositions even when there are no candidates. For example, an unreported applicable criterion makes coverage partial.

For each candidate, establish the reachable scenario, applicable expectation, and consequence, or show where the proof fails. The verifier's refutation checks and carve-outs apply to every severity. Look for an observable result even in a nit, such as a skipped state, extra work, or an actionable concrete maintenance burden. A formatting or taste preference with no demonstrated consequence is dropped. Use the common severity guard, including the cap for inexecution or a vacuous claim. Agreement among reviewers does not change severity.

For maintenance and refactoring findings at any severity, repetition and the prospect of synchronized edits alone establish no consequence, even across modules. Require independent evidence of observable drift, an existing defect, or a demonstrated maintenance constraint beyond parallel updates. Check whether the specification requires the duplication and whether tests or other safeguards address the claimed risk. Keep any independently demonstrated behavioral defect even when the duplication is required.

If the exact disputed behavior is specified, cite that requirement and check any separately evidenced harm or violated invariant. Keep the demonstrated defect when both scenario and invariant survive and record the specification conflict beside its evidence. Omit a recommended fix that would change the requirement without a verified compatible alternative. When the evidence is credible but cannot settle which outcome is required or whether the harm occurs, record the scenario, applicable evidence, and unknown as `Unverified:`. Neither spec agreement nor reviewer disagreement by itself settles the claim.

The arbiter returns one English JSON object:

```json
{
  "agent": "arbiter",
  "decisions": [
    {
      "id": "<group id>",
      "decision": "keep|drop|unverified",
      "reason": "<specific evidence and any conflict>",
      "severity": "critical|warning|nit",
      "sources": ["<source finding key>"],
      "recommendation": "<verified compatible action or empty string>"
    }
  ],
  "coverage": "complete|partial",
  "gaps": ["<criterion/source and unresolved coverage reason>"],
  "errors": []
}
```

Provide `severity`, `sources`, and `recommendation` only on `keep`. Assign a unique ID to each group and key its member findings by dispatch role and source ID. Name the members whose evidence and anchors survive. One sound proof can keep a group. Use only its surviving evidence and anchors to render the finding. `Drop` requires a concrete refutation or absence of actionable consequence. `Unverified` goes to notes. Close a refuted gap with a citation and link every demonstrated gap to a retained finding before marking specification coverage complete.

Require one decision per group, supported source keys for each keep, legal enums, nonempty reasons, and empty errors. Partial coverage must name concrete gaps. Complete coverage requires every criterion resolved and no gaps. Retry an invalid or failed arbitration once with the same scope. If a complete set of decisions remains unavailable, keep candidates and any returned dispositions locally as provisional and withhold posting. A valid arbitration with partial specification coverage can publish evidenced findings with the coverage gap named and approval disabled.
