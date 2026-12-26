# Design

## Context

`Questions` already holds every visible question, refreshed every 3 seconds, and whether the first load has succeeded. Each question has an `answered` flag.

## Goals / Non-Goals

**Goals:** Show the count using data already on the page.

**Non-Goals:** Database changes, or counts of answered or total questions.

## Decisions

- Work out the number in `app.ts` as a computed value from the questions list. A new database call is unnecessary, and a separate component is too much for one line.
- Show it only once `loaded` is true, as a line of normal-sized text above the list, readable on a projector.

## Risks / Trade-offs

- The number can lag other people's changes → the existing 3-second refresh keeps this short.
