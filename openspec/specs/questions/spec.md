# questions Specification

## Purpose
Lets everyone in a session ask questions from their own phone, and lets the host work through them.

## Requirements

### Requirement: Ask a question
The system SHALL let anyone post a question of 1 to 280 characters without an account. A name of up to 40 characters is optional.

#### Scenario: Question is posted
- **WHEN** someone writes a question and sends it
- **THEN** it appears on the board and the question box is emptied

#### Scenario: Question is empty
- **WHEN** the question is empty or only spaces
- **THEN** it cannot be sent

#### Scenario: Sending fails
- **WHEN** a question cannot be saved
- **THEN** the reason is shown and the text stays in the box

#### Scenario: Too many questions
- **WHEN** one device sends a sixth question within a minute
- **THEN** it is refused with a request to wait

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

### Requirement: Host manages questions
The system SHALL let only the signed-in host mark questions as answered or open, hide a question, and clear the board.

#### Scenario: Question is answered
- **WHEN** the host marks a question as answered
- **THEN** everyone sees it labelled "Answered", below the open questions

#### Scenario: Question is hidden
- **WHEN** the host hides a question
- **THEN** it disappears for everyone

#### Scenario: Audience member
- **WHEN** someone who is not the host opens the board
- **THEN** they see no host actions

### Requirement: Show the number of open questions
The system SHALL show everyone how many visible questions are not marked as answered.

#### Scenario: Several open questions
- **WHEN** the board has two open questions and one answered question
- **THEN** it shows "2 open questions"

#### Scenario: One open question
- **WHEN** the board has exactly one open question
- **THEN** it shows "1 open question"

#### Scenario: Board is empty
- **WHEN** there are no questions
- **THEN** it shows "0 open questions"

#### Scenario: All questions answered
- **WHEN** every question on the board is answered
- **THEN** it shows "0 open questions"

#### Scenario: Board changes
- **WHEN** a question is asked, answered, reopened, hidden or cleared, on this device or another
- **THEN** the number updates within a few seconds without a reload

#### Scenario: Still loading
- **WHEN** the questions have not loaded yet, including when the first load fails
- **THEN** no number is shown

#### Scenario: Later refresh fails
- **WHEN** the questions have loaded and a later refresh fails
- **THEN** the last known number stays beside the error message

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
