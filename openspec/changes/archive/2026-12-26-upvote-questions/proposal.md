# Proposal

## Why

The host sees questions newest first, so popular ones get buried. Upvotes let the room decide what gets answered next.

## What Changes

- Each question shows its vote count and an Upvote button.
- People cannot upvote their own question.
- Tapping again takes a vote back.
- Open questions are ordered by votes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `questions`: adds upvoting and changes the order.

## Impact

`board/src/app` and its tests. No database changes.

## Assumptions

- One vote per device per question, which can be taken back.
- "Own" means asked from this device. Its count shows, but its button is disabled.
- Only the app blocks own votes; the fixed database still accepts one sent directly.
- No downvotes or per-person vote limit.
- Equal votes stay newest first.
- Answered questions stay below open ones, ordered the same way, with votes frozen.
- The host sees what everyone else sees.
- Reordering is immediate, without animation.
