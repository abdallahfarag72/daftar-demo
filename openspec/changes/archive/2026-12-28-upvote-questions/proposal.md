# Proposal

## Why

The host cannot tell which questions the room cares about most, because the board orders them only by age.

## What Changes

- Each question shows its number of votes.
- People can upvote an open question, and take the vote back.
- Open questions with the most votes move to the top.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `questions`: adds upvoting and changes the order of open questions.

## Impact

App code and tests in `board/src/app`. No database changes and no new dependencies.

## Assumptions

- One vote per question per device, with no account. There is no limit on how many questions you can vote for.
- A vote can be taken back.
- There are no downvotes.
- You cannot upvote your own question. Only the app enforces this; the database does not.
- Answered questions keep their vote count but cannot be voted on.
- Open questions with equal votes are newest first.
- Answered questions stay newest first, whatever their votes.
- The host votes like anyone else.
- The list may reorder while people are reading it, as votes arrive.
