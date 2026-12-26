# greeting Specification

## Purpose
Greets a person by name, and still reads well when the name is unknown.

## Requirements

### Requirement: Greet by name
The system SHALL greet a person with "Hello, <name>!".

#### Scenario: Name is known
- **WHEN** the name is "Mona"
- **THEN** the greeting is "Hello, Mona!"

### Requirement: Greet a guest
The system SHALL greet with "Hello, guest!" when the name is empty or only spaces.

#### Scenario: Name is empty
- **WHEN** the name is empty
- **THEN** the greeting is "Hello, guest!"

#### Scenario: Name is only spaces
- **WHEN** the name is three spaces
- **THEN** the greeting is "Hello, guest!"
