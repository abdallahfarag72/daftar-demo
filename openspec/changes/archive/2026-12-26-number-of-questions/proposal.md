# Proposal

## Why

People in the room and the host cannot see how many questions are still waiting without counting them.

## What Changes

- The board shows the number of open questions above the list.
- The number follows the board as questions are asked, answered, hidden or cleared.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `questions`: adds a requirement to show the number of open questions.

## Impact

The board page and its tests in `board/src/app`. No database changes or new dependencies.

## Assumptions

- "Open" means visible and not marked as answered.
- Everyone sees the number, both audience and host.
- It appears as plain text between the question form and the list.
- The wording is "1 open question", otherwise "N open questions".
- Zero is shown as "0 open questions", including on an empty board.
- Nothing is shown until the questions have first loaded, so a wrong zero never appears.
