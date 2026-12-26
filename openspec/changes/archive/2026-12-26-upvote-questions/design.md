# Design

## Context

`list_questions` returns `votes`, `voted` and `mine`; `set_vote` adds or removes a vote (`board/API.md`).

## Goals / Non-Goals

**Goals:** Reuse the existing refresh and error handling.

**Non-Goals:** Database changes.

## Decisions

- `Questions` gets the vote call, then refreshes.
- Sort in `app.ts`: open first, then votes. Ties keep the newest-first order.
- The button in `question-card.ts` uses `aria-pressed`; disabled while saving, when answered, or when `mine`.
- Block own votes in the app only: `set_vote` does not check who asked.
- Show server counts only; guessing would need undo logic.

## Risks / Trade-offs

- Cards can move under a finger → accepted; tracking by ID keeps each button with its question.
- Clearing browser storage allows a second or own vote → accepted without accounts.
- A direct `set_vote` call can add an own vote → accepted; the database is fixed.
