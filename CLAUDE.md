# Rules for the agent

You run unattended. Nobody can answer questions during a run.

- Application code and tests live in `playground/`. Do not change anything else,
  except the files of the OpenSpec change you were given.
- While proposing, write only planning files. Where the idea leaves something open,
  choose the simplest sensible answer and list it under "Assumptions" in the proposal.
- While applying, build exactly what the approved files say. In them, change only the
  checkboxes in `tasks.md`, ticking each task as soon as it is done.
- Cover every scenario with a test, and run the tests with exactly `npm test`.
- If the approved files contradict each other, stop and say so.
- Run one plain command at a time: no `cd`, pipes, redirects or `&&`.
- Do not use git or archive the change. The runner does both.
