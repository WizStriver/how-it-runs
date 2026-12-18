# Designing and reviewing a lesson for a first-time reader

**English** · [简体中文](eli5-review.zh-CN.md) · [Choose a visualization](lesson-design.md) · [Build a lesson](../CONTRIBUTING.md) · [PR template](../.github/PULL_REQUEST_TEMPLATE.md)

Apply this standard to each new lesson, prerequisite experiment and change to the teaching material. **Skip the opening prediction. Can a reader explain why the next step follows, trace the result back to its inputs and apply the rule to a fresh case?** Start the review from the direct link. Try it before reading the source code or the author's answer.

## Rehearse the lesson on paper

Write a question in everyday language. Choose a small input, change one thing and predict the result before animating it. Give each frame one main question. When two unfamiliar operations appear together, unpack the first one before using its result.

| Design question | Find the first 2 in three cards |
| --- | --- |
| Who supplied the numbers? | The cards from left to right are 7, 2 and 9. The reader chooses 2 as the target. |
| What can we do now? | Turn over one card at a time. The first card shows 7. It differs from 2, so cross it out. |
| What decides the next step? | The second card shows 2. Stop here. Leave the mark on the first card visible. |
| What work did we save? | We never compared 9. Even if the last card also showed 2, the first match would still be the second card. |
| Can the reader explain a new run? | Look for 9 and find it on the third comparison. Look for 4 and check the same three cards, this time with no match. |

Once the reader can explain “check one at a time and stop at the first match,” name the method *linear search*. For a non-numeric decision, show the condition, the alternatives it eliminates and the stopping rule. For a paper result, link the original table, name the conditions and limits of the comparison, and identify any teaching simulation.

## Start where the numbers come from

In the [encoder experiment](https://wizstriver.github.io/how-it-runs/#concept/encoder-to-index), a single line such as `rich → [1,0,0] → [1,0]` can make the last step look like dropping a zero. Show the two operations separately.

1. **Count.** Label three slots rich, cocoa and berry. Reading one rich adds 1 to its slot. Reverse the columns and the counts become `[0,0,1]`. The word is unchanged.
2. **Look up the card.** Each word card has a separate pair of starting numbers chosen by hand to plot a point. The rich card holds `[1,0]`. Move the cards with their column labels. The 1 still selects the same card. Distinguish the input, the counts and the chosen starting point.
3. **Show where the rule came from.** Multiply matching positions and add. Cocoa scores `1×0 + 0×1 = 0`. Berry scores `1×0.5 + 0×0.5 = 0.5`. A human labeled cocoa more relevant. This example requires cocoa to lead by at least 0.5. One 0.5 is a computed score. The other is a design choice.
4. **Ask how much is missing.** Cocoa needs at least `0.5 + 0.5 = 1`. It has 0, so it falls short by 1. Once it meets the target the shortfall is zero. Now write `max(0, required score − current score)` and name this shortfall the loss. Check a hypothetical score exactly at the target.
5. **Return to the question.** If the obstacle is how to multiply two pairs, take that question to the [dot product experiment](https://wizstriver.github.io/how-it-runs/#transformer-paper/dot). Restore the input, frame and selection on return. Recompute cocoa's score using the rule and explain why the cards need an update.

Follow one concrete question at each descent. Reuse an [existing experiment](knowledge-audit.md) where possible. If the smaller example uses different numbers, show which rule transfers. Resolve the question at every level on the way back. [Register a question and return check](content-architecture.md) · [Cross-language return test](../tests/knowledge-return.spec.ts)

## Show cause and effect in the animation

| Failure found during review | Design and acceptance check |
| --- | --- |
| [Graph search](../tests/vector-derivations.spec.ts) makes the length of a traversed edge look like the score | Draw the discovery link and the measuring line separately. Identify where each starts, which cup enters the ranking, which leaves and why. |
| [The reader selects V1 but the highlight stays on Q0](../tests/language-derivations.spec.ts) | Drive the diagram, text, calculation and highlight from one frame and selected ID. Check after switching word, column, head or language. |
| [Translation hides terms multiplied by zero](../tests/lesson-variants.spec.ts), or convolution jumps straight to the sum | Trace one output to every input. Show nine products, three row sums and the output. Keep zero terms, units, denominators and signs. Calculate at full precision and mark approximations with ≈. Make long calculations readable both line by line and in full. |
| [The text still says to add after switching off the residual](../tests/lesson-variants.spec.ts), or a learning rate changes while a curve stays frozen | Check each discrete choice. Try both ends and an interior setting for a continuous control. Identify what should remain fixed. Recompute the animation, values and explanation from the new input. |
| The next step leaves the explanation above the screen | Bring the start of the explanation into view on manual steps in either direction. Keep the page still on autoplay and scrubbing. Pause for inspection and allow replay. Convey changes with text or shape as well as color and motion. |

## Before merging

**Authors** supply evidence for each affected route. **Reviewers** try the example independently, then compare notes. If a step relies on guessing, cannot be checked or gives a stale explanation after a change, fix it and replay that path.

1. Open each localized view from a direct link. Try both answers, reload and skip the opening. At every step cover the formula and explain what was available, what changed and why the next action follows. Uncover it and check every new number or decision.
2. Compare the default, one changed input and a boundary such as no match, a tie, an empty sample or an exhausted budget. Work out a key intermediate value or decision independently before observing the result. Add a lesson test that would catch the error. Keep the expected result independent of the function under test.
3. Take a question to a prerequisite from a non-default input. Give a wrong answer and check that feedback points to the evidence. Change language. On return check the original input, frame, selection and answer. Explain when no prerequisite is needed.
4. Check both languages on desktop and at 320 px. Tap, step by keyboard, go back, replay, scrub and inspect a value during playback. Verify labels, focus and accessible descriptions in both themes and with reduced motion. A tall calculation may scroll vertically. Keep controls clear and the page within its width.
5. Record expected and observed outcomes per lesson in the [pull request](../.github/PULL_REQUEST_TEMPLATE.md). Include key frames or a short recording for visual changes. Here is a sample review of the [three-card tutorial](../CONTRIBUTING.md).

> `#linear-search`, step 2. For 2, I saw `2 = 2` and the search stopped after 2/3 of the cards. For 9, I expected the second comparison to fail and saw the search stop at card three. For 4, it made the same three comparisons and reported no match. To answer “How much have we checked?” I used four counters to learn the rule “count checked divided by total.” Back on the three cards I got 3/3. One step back should give 2/3 with the target still set to 4.

## What the repository checks

Install dependencies and Chromium as described in [Contributing](../CONTRIBUTING.md). Run these commands from the repository root and rebuild after editing the source.

```sh
npm test
npm run build
npm run test:eli5
```

- The [frame walk](../tests/eli5.spec.ts) discovers each lesson and prerequisite by its `href` in the generated graph. It uses touch and reduced motion at 320 × 667 in English and 360 × 740 in Chinese. It checks the title and two unselected choices, taps from step one to the end and returns one step at a time. It checks explanation text, first-line position after taps, page width, invalid numeric output, script errors and restored explanations. To focus on one lesson, run `npx playwright test tests/eli5.spec.ts --grep vector-search`.
- Wrap the explanation and `Playback` in one `data-experiment`. Mark only the current explanation with `data-step-cue`. An illustration can show a loading status alongside the explanation. Target the marker to keep that status out of the assertion. [Player](../src/player/Playback.tsx) · [Regression test](../tests/lesson-variants.spec.ts)
- Run `npm run test:e2e` before submitting. It includes the frame walk. [CI](../.github/workflows/ci.yml) runs the full suite before deployment and the `@published` cases against the public site afterwards. **The walk checks interface behavior on default inputs.** Use lesson-specific tests and independent review to assess other inputs and the reasoning. State whether first-time learners actually tried the lesson.
