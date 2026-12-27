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
