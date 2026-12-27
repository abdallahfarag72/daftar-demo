# Tasks

## 1. Upvoting

- [x] 1.1 Add `votes`, `voted` and `mine` to `Question` and the test data, and add the vote call in `questions.ts`. Verify existing tests pass with `npm test`.
- [x] 1.2 Add the count and vote button to `question-card.ts`. Test in `app.spec.ts`: adding a vote, taking it back, showing an earlier vote, own question (count shown, button disabled, nothing sent), answered question, double press and a failed vote. Verify with `npm test`.
- [x] 1.3 Order each group by votes in `app.ts`. Test in `app.spec.ts`: open before answered, most votes first, equal votes newest first, and new counts arriving on refresh. Verify with `npm test`.
