# Proving a defect before fixing it

For the workflows that fix findings (`hermes-feature`, `asclepios-bugfix`, `jalon`). A plain `argus` run never uses this file, and its reviewers never write these tests.

## When

Before any fix, on the reviewed version and once its reviewers have finished, for each defect that claims wrong behavior, data loss or a security risk and can be observed by running the code. One batch per read, not one agent per defect.

Skip a defect that a run has already shown: that output is the proof before the fix. Nits, duplication, conventions, packaging and texts rest on evidence in the code: label them « non testable ».

## Who writes the test

One light agent in a fresh context, on the provider of the agent that fixes the code:

| Provider of the fixing agent | Test writer |
| --- | --- |
| Claude | Sonnet |
| Codex | Terra, high effort |
| Antigravity | Gemini Neon |

A trial on 15 known cases backs this choice: Luna, and Terra below high effort, copied the current behavior or gave up. Take the real model id from the host's catalogue, never from memory. When the model is unavailable, the fixing agent writes the test and says so in its report; it never switches provider without the user's agreement.

## Brief of the writer

Give, for each defect:

- the entry point (route, exported function, command), the starting state and the action;
- the passage that sets the expected result, quoted word for word with its source: specification, user's description, public contract or documented invariant;
- one nearby case that should already work, to be written as a control.

Give once: the absolute repository path, the test command, and a neighbouring test to imitate.

Never give the severity, the suspected line, the reasoning, the proposed fix, or whether you expect a failure. Describe what a user or caller does, not what the code does wrong.

When the passage can be read two ways, settle the expected behavior yourself and write it in the brief as settled. Do not say which reading the code follows.

Ask the writer to:

- write the expected result in one sentence from the quoted passage, and assert exactly that. The passage decides, never what the code returns today: no expected value read off the code or off a first run;
- say so when the passage does not settle the result;
- perform the described action through the named entry point, with every step and no extra one. A test of a helper instead proves nothing;
- check the consequence the passage is about, not only that a row exists or that nothing crashes, and nothing about internal data the passage does not mention;
- run the real code, and replace only what cannot run locally (network, clock, paid service);
- after the first run, change a test only for a set-up mistake, never its expected result, and list the change;
- take the defects one at a time, and answer « not run » only for a test it wrote and executed;
- edit nothing but its new test files;
- return, per defect, the file path, the command, the exit code, the raw output and any doubt about the passage.

## Judging the result

The agent that fixes judges, never the writer.

| Result | Decision |
| --- | --- |
| Red | « prouvé » only when all of this holds: the target assertion fails, the control is green, the passage does require that result, the starting state can happen in real use, and the real code ran. Otherwise treat it as not run |
| Green | read the test before trusting it: an expected value copied from the code, a helper tested instead of the real path, or an added step gets one retry. Otherwise « non reproduit » |
| Not run, or red for another reason | one retry with the error message, then « non reproduit » |

- « prouvé »: fix, then replay the same test unchanged. It must turn green and the control stay green. Still red: compare the test with the passage before touching the code again. When the test asks for more than the passage, it proved nothing: relabel « non reproduit », and never bend the code to satisfy it.
- « non reproduit »: reread the code. Confirmed there, fix it and keep the label. Contradicted, drop it with the reason. Undecidable, report it without fixing. A green test alone never drops a defect: it may miss the scenario.

## Screens

Logic behind a screen gets a test like any other. A visual or interaction defect is shown by the browser tester: the steps, a screenshot and the observed state on the reviewed version, then the same steps after the fix. Without a browser, the code alone does not prove what is displayed: mark the validation incomplete. A clean run refutes nothing.

## The test files

Put them beside the existing tests, note their paths, and never stage them. Once a defect is fixed and replayed, dropped, or reported without a fix, move its test to a private folder outside the repository. In every case, none remains before any `git add`, patch, commit or stop. They are proof, not delivered tests: the caller's own rule decides whether one is kept. Without a test runner in the project, use a short script outside the repository; install nothing.

## In the report

One label per defect: « prouvé », « non reproduit » or « non testable ».
