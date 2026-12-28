# Spec Delta

## MODIFIED Requirements

### Requirement: Show questions
The system SHALL show every visible question with its author and time, and SHALL pick up changes from other people within a few seconds without a reload.

#### Scenario: Order
- **WHEN** the board has open and answered questions
- **THEN** open questions come first, ordered by most votes, and answered questions follow, newest first

#### Scenario: Equal votes
- **WHEN** two open questions have the same number of votes
- **THEN** the newer one comes first

#### Scenario: No name given
- **WHEN** a question was posted without a name
- **THEN** its author is shown as "Anonymous"

#### Scenario: Board is empty
- **WHEN** there are no questions
- **THEN** the board invites people to ask the first one

## ADDED Requirements

### Requirement: Upvote questions
The system SHALL show the vote count of every visible question, and SHALL let each device give one vote, without an account, to any open question asked from another device, and take it back.

#### Scenario: Question is upvoted
- **WHEN** someone upvotes an open question
- **THEN** its count goes up by one, it is shown as upvoted by them, and it moves to its place in the order

#### Scenario: Vote is taken back
- **WHEN** someone presses the control on a question they have upvoted
- **THEN** their vote is removed and the question is no longer shown as upvoted by them

#### Scenario: Returning later
- **WHEN** someone reloads the board on the same device
- **THEN** the questions they upvoted are still shown as upvoted

#### Scenario: Votes from other people
- **WHEN** other people add or remove votes
- **THEN** counts and order update within a few seconds without a reload

#### Scenario: Own question
- **WHEN** someone looks at a question asked from their device
- **THEN** they see its count but cannot upvote it

#### Scenario: Answered question
- **WHEN** a question is marked as answered
- **THEN** its count is shown but votes cannot be added or removed

#### Scenario: Reopened question
- **WHEN** an answered question is marked as open again
- **THEN** it keeps its votes and can be voted on again

#### Scenario: One vote or none
- **WHEN** a question has exactly one vote, or none
- **THEN** its count reads as 1 or 0, with correct wording

#### Scenario: Voting fails
- **WHEN** a vote cannot be saved
- **THEN** the reason is shown on that question and its count does not change
