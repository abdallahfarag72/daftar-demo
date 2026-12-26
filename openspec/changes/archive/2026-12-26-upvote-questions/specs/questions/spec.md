# Spec Delta

## ADDED Requirements

### Requirement: Upvote a question
The system SHALL show each question's vote count and SHALL let each device give an open question asked from another device one vote, and take it back, without an account. The board SHALL NOT let a device upvote its own question.

#### Scenario: Vote is added
- **WHEN** someone upvotes another person's open question that they have not voted for
- **THEN** its count goes up by one and the button shows that they voted

#### Scenario: Vote is taken back
- **WHEN** someone presses the button again on a question they voted for
- **THEN** their vote is removed and the button no longer shows as voted

#### Scenario: Returning to the board
- **WHEN** someone reloads the board after voting
- **THEN** the questions they voted for still show as voted

#### Scenario: Own question
- **WHEN** someone views a question asked from their own device
- **THEN** its count is shown and its vote button cannot be used

#### Scenario: Answered question
- **WHEN** a question is marked as answered
- **THEN** its count is still shown and its vote button cannot be used

#### Scenario: Pressed twice quickly
- **WHEN** someone presses the button again while their vote is still being saved
- **THEN** nothing more is sent

#### Scenario: Voting fails
- **WHEN** a vote cannot be saved
- **THEN** the reason is shown on that question, and its count and button stay as they were

## MODIFIED Requirements

### Requirement: Show questions
The system SHALL show every visible question with its author and time, and SHALL pick up changes from other people within a few seconds without a reload.

#### Scenario: Order
- **WHEN** the board has open and answered questions
- **THEN** open questions come first, and each group has the most votes first

#### Scenario: Equal votes
- **WHEN** two questions in the same group have the same number of votes
- **THEN** the newer one comes first

#### Scenario: Votes from other people
- **WHEN** other people's votes change which question has the most
- **THEN** the counts and order update within a few seconds without a reload

#### Scenario: No name given
- **WHEN** a question was posted without a name
- **THEN** its author is shown as "Anonymous"

#### Scenario: Board is empty
- **WHEN** there are no questions
- **THEN** the board invites people to ask the first one
