# Proposal

## Why

"Hello" sounds the same all day. A greeting that fits the time of day feels friendlier.

## What Changes

- **BREAKING**: "Hello" is replaced by "Good morning" or "Good evening".
- **BREAKING**: When the name is empty or only spaces, the greeting says "user" instead of "guest", for example "Good morning, user!".

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `greeting`: the opening words now depend on the time of day, and an unknown name is replaced by "user".

## Impact

`playground/greeting.mjs` and its tests. No new dependencies.

## Assumptions

- Morning is 00:00 to 11:59. Evening is 12:00 to 23:59.
- There is no "Good afternoon" or "Good night", because the idea names only two greetings.
- The time is the local clock of the machine running the code.
- Callers may pass a time. If they do not, the current time is used.
