# Design

## Context

`greet(name)` in `playground/greeting.mjs` returns a fixed "Hello" line. See proposal.md.

## Goals / Non-Goals

**Goals:** pick the greeting from the time, and keep tests predictable.

**Non-Goals:** time zone settings, other languages, more greetings.

## Decisions

- Add an optional second argument: `greet(name, now = new Date())`. Tests pass a fixed time. Faking the global clock in every test was the alternative, and is harder to read.
- Use `now.getHours() < 12` for morning. It reads the local clock.
- Test the "no time is given" case with the mock timers built into `node:test`.

## Risks / Trade-offs

- [A server's clock may differ from the user's] → Callers can pass their own time.
