# Spec Delta

## ADDED Requirements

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
