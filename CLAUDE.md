# Rules for the agent

You run unattended. Nobody can answer questions during a run.

- Application code and tests live in `board/src/`. Do not change anything else,
  except the files of the OpenSpec change you were given.
- The database is fixed. `board/API.md` lists what it can do.
- While proposing, write only planning files. Where the idea leaves something open,
  choose the simplest sensible answer and list it under "Assumptions" in the proposal.
- While applying, build exactly what the approved files say. In them, change only the
  checkboxes in `tasks.md`, ticking each task as soon as it is done.
- Cover every scenario with a test, and run the tests with exactly `npm test`.
- If the approved files contradict each other, stop and say so.
- Run one plain command at a time: no `cd`, pipes, redirects or `&&`.
- Do not use git or archive the change. The runner does both.

## Angular style

- Standalone components with inline templates, signals, `input()`, `inject()`, `@if` and `@for`.
- Data and database calls go in `questions.ts`; components stay small.
- Test through the page in `app.spec.ts` using `FakeApi`, the way the existing tests do.
- It is used on phones and a projector: buttons at least 44px high, readable text,
  real `<button>` elements with clear labels, and `dir="auto"` on anything people typed.
- Add no dependencies.
