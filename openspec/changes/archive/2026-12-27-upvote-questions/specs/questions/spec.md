# Spec Delta

## ADDED Requirements

### Requirement: Upvote a question
The system SHALL let each device give one vote to each open question asked from another device, and take it back. Every visible question SHALL show everyone its number of votes.

#### Scenario: Upvote
- **WHEN** someone upvotes a question
- **THEN** its count goes up by one and the button shows that they voted

#### Scenario: Vote taken back
- **WHEN** someone presses the button again on a question they voted for
- **THEN** their vote is removed and the count goes down by one

#### Scenario: Returning later
- **WHEN** someone reloads the board after voting
- **THEN** their vote still shows as given

#### Scenario: No votes yet
- **WHEN** a question has no votes
- **THEN** it shows a count of 0

#### Scenario: Own question
- **WHEN** someone views a question asked from their device
- **THEN** they see its count but cannot vote on it

#### Scenario: Answered question
- **WHEN** a question is marked as answered
- **THEN** its count stays visible but no one can add or remove a vote

#### Scenario: Question reopened
- **WHEN** an answered question is marked as open again
- **THEN** it keeps its votes and can be voted on again

#### Scenario: Votes from others
- **WHEN** someone on another device votes
- **THEN** the count and order update within a few seconds without a reload

#### Scenario: Voting fails
- **WHEN** a vote cannot be saved
- **THEN** the reason is shown on that question and the count and button stay as they were

## MODIFIED Requirements

### Requirement: Show questions
The system SHALL show every visible question with its author and time, and SHALL pick up changes from other people within a few seconds without a reload.

#### Scenario: Order
- **WHEN** the board has open and answered questions
- **THEN** open questions come first, and each group is ordered by most votes

#### Scenario: Equal votes
- **WHEN** two questions in the same group have the same number of votes
- **THEN** the newer one comes first

#### Scenario: No name given
- **WHEN** a question was posted without a name
- **THEN** its author is shown as "Anonymous"

#### Scenario: Board is empty
- **WHEN** there are no questions
- **THEN** the board invites people to ask the first one
