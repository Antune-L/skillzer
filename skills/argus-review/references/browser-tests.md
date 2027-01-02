# Testing a change in the browser

For the workflows that have an agent test a screen (`hermes-feature`, `jalon`). The calling workflow decides when testers run, how many, on which copy and with which permissions; this file says what a tester receives, how it tests and what it returns. A plain `argus` run never uses this file.

## What the tester receives

- this file's absolute path, and the absolute path of the copy or checkout to test, with its revision;
- the expected behavior, and the journeys given to this tester;
- the project's verification skill and the helpers it already has (launch, open a room, log in, read the state, capture);
- the exact commands for the build and for opening a browser, wrapped with the absolute paths of `heavyCheck.py` and `browserSlots.py` when `heavy-check` is installed and the workflow uses them;
- its session name, its port, and its folder for temporary files and screenshots.

## How to test

1. **Use the project's helpers and write only what is missing**, in the temporary folder. When a missing helper would serve the next tester too, name it in the report.
2. **For 3D or animation, check the renderer before the first journey**, in the page: `WEBGL_debug_renderer_info` names the graphics card, or `SwiftShader` / `llvmpipe` when the processor draws. In the second case, open one group of browsers at a time and say so in the report: timings measured that way prove nothing.
3. **Play the journeys with production settings** (durations, number of rounds, number of users) whenever the result depends on them: end of a long session, accumulated state, timing, absence, scoring. Shortened settings serve only to reach or reproduce one precise state, and the report says where they were used.
4. **Cover independent points in the same session** rather than starting a new one for each: reload, orientation, absence and the normal journey usually fit in one.
5. **Look at the screenshots.** A passing script proves values and messages, not that the screen looks right.
6. **Send a blocking defect at once** when the host lets you message the parent, then go on with the journeys it does not block. A blocking defect crashes, loses data or stops the main journey.
7. Change nothing in the product code. Close your own sessions after each journey and stop your own server at the end.

**Re-test after fixes:** the failed points and the screens the fixes touch, not every journey again. A result already obtained on unchanged code still counts.

## What the tester returns

At most 25 lines:

- each journey: passed, failed or not tested, with the revision;
- each defect: exact steps, expected, observed, screenshot path, and whether it happened twice;
- the renderer, the shortened settings used, and what could not be tested.
