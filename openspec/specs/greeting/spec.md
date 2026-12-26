# greeting Specification

## Purpose
Greets a person by name, and still reads well when the name is unknown.

## Requirements

### Requirement: Greet by name
The system SHALL greet a person with "Good morning, <name>!" in the morning and "Good evening, <name>!" in the evening.

#### Scenario: Name is known
- **WHEN** the name is "Mona" and the local time is 09:00
- **THEN** the greeting is "Good morning, Mona!"

#### Scenario: Name is known in the evening
- **WHEN** the name is "Mona" and the local time is 19:00
- **THEN** the greeting is "Good evening, Mona!"

### Requirement: Greet a guest
The system SHALL use "user" in place of the name when the name is empty or only spaces.

#### Scenario: Name is empty
- **WHEN** the name is empty and the local time is 09:00
- **THEN** the greeting is "Good morning, user!"

#### Scenario: Name is only spaces
- **WHEN** the name is three spaces and the local time is 19:00
- **THEN** the greeting is "Good evening, user!"

### Requirement: Choose the greeting by time of day
The system SHALL treat 00:00 to 11:59 local time as morning and 12:00 to 23:59 as evening. When no time is given, it SHALL use the current time.

#### Scenario: Midnight
- **WHEN** the local time is 00:00
- **THEN** the greeting starts with "Good morning"

#### Scenario: Just before noon
- **WHEN** the local time is 11:59
- **THEN** the greeting starts with "Good morning"

#### Scenario: Noon
- **WHEN** the local time is 12:00
- **THEN** the greeting starts with "Good evening"

#### Scenario: End of the day
- **WHEN** the local time is 23:59
- **THEN** the greeting starts with "Good evening"

#### Scenario: No time is given
- **WHEN** no time is given and the current local time is 09:00
- **THEN** the greeting starts with "Good morning"
