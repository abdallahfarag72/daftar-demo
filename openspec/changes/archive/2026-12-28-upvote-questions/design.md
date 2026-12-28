# Design

## Context

`list_questions` already returns `votes`, `voted` and `mine`, and `set_vote` saves a vote (see `board/API.md`).

## Goals / Non-Goals

**Goals:** Reuse the existing save-then-refresh pattern.

**Non-Goals:** Database changes, instant updates before saving.

## Decisions

- Add `vote(question, voted)` to `questions.ts`. Refresh afterwards instead of guessing the count, so failures need no undo.
- Sort in `app.ts`: open before answered, then open by votes. The list arrives newest first and sorting is stable, so ties need no extra code.
- On each card, a toggle button with `aria-pressed`: "Upvote · 3" or "Upvoted · 3". Own and answered questions show plain text: "3 votes", "1 vote".

## Risks / Trade-offs

- [Own-question rule is only in the app] → Accepted; the database is fixed.
- [Clearing browser data allows a second vote] → Accepted without accounts.
- [Cards move during reading] → Accepted.
