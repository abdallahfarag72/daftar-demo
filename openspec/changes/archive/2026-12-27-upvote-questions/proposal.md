# Proposal

## Why

The host sees questions newest first, so good ones get buried. Upvotes let the audience show what to answer next.

## What Changes

- Each question shows its number of votes.
- People can upvote an open question, and take the vote back.
- Open questions are ordered by votes, then newest first.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `questions`: adds upvoting and changes the order of questions.

## Impact

App code and tests in `board/src/app`. Uses the existing `list_questions` and `set_vote` functions. No database or dependency changes.

## Assumptions

- One vote per question per device (the database rule). No limit on how many questions you can upvote.
- Pressing again removes the vote. There are no downvotes.
- You cannot upvote your own question. Only the app enforces this; the database does not.
- Answered questions keep their count but cannot be voted on.
- Answered questions stay below open ones, also ordered by votes.
- The host can vote like anyone else.
- The list reorders as soon as new counts arrive.
