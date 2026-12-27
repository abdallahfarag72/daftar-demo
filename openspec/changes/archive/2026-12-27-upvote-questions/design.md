# Design

## Context

`list_questions` already returns `votes`, `voted` and `mine`, but the app ignores them. `set_vote` adds or removes this device's vote.

## Goals / Non-Goals

**Goals:** voting on the existing card, using the existing refresh.

**Non-Goals:** database changes, live push, reorder animation.

## Decisions

- `Questions.setVote` calls `set_vote`, then refreshes, like other actions. Updating the count at once would need undo logic.
- One toggle button (`▲ 3`) with `aria-pressed` and a clear label. Own and answered questions show plain text.
- `App.sorted` orders by answered, then votes. Stable sorting keeps ties newest first.

## Risks / Trade-offs

- Cards can move while someone is tapping → cards are tracked by ID, so a button always votes for its own question.
- Own-question voting is blocked only in the app → accepted.
- The count waits for the server → accepted.
