# Content architecture

**English** · [简体中文](content-architecture.zh-CN.md) · [Contributor tutorial](../CONTRIBUTING.md#add-a-lesson)

## Where an addition belongs

| Contribution | Authoring location | What the site derives |
| --- | --- | --- |
| Another question in an existing lesson | The lesson’s `defineLessonQuestions` definitions | The map edge, visible question, deep-link frame and return check |
| A reusable experiment | A `ConceptNode` in its subject module, exported in the pack’s `nodes` | A stable concept URL and a loadable experiment for every referring subject |
| A new course or subject | `src/content/<subject>/pack.ts`; add `lessons.ts` when there are catalog entries | Subject discovery, ordered lesson navigation, ownership index and production chunks |
| An alternative view or source | Optional `view.figure`, `view.controls`, `view.scene` and `sources` on the node | The same reader renders the custom view on demand |

`lessons.ts` exports a numeric `order` and a `RegisteredLesson[]` named `lessons`. Keep the lesson view behind `lazy(() => import(...))`. Ties between packs sort by directory name. A concept-only pack can omit the lesson manifest. Moving an existing node between packs preserves links and history when its ID and public route stay the same. Preserve the meaning of existing input choices and frame numbers used by saved visits. [Vector pack](../src/content/vector/pack.ts) · [Lesson manifest](../src/content/vector/lessons.ts) · [Concept model](../src/knowledge/model.ts)

Keep bilingual predictions in the pack’s [firstLook.ts](../src/content/vector/firstLook.ts). Export `lessonLooks` keyed by lesson ID and `firstLooks` keyed by concept ID. Omit the unused collection in a single-purpose pack. For a lesson, render `<FirstGuess item={lessonLooks[lesson.id]} />` before the controls. For concepts, export `nodes = withFirstLooks(rawNodes, firstLooks)` so standalone visits and prerequisite detours open the same example. A notebook uses its first topic’s prediction once.

Each [FirstLook](../src/knowledge/firstLook.ts) has a bilingual `prompt`, two `choices`, a zero-based `correct` index and a bilingual `why`. The [coverage test](../src/knowledge/firstLook.test.ts) discovers each pack and checks its bindings. A concept can set `reviewFrame(choice)` to direct a missed checkpoint to an earlier clue. Custom animations with their own timeline supply `view.steps`.

Every top-level catalog topic can be expanded or collapsed, including topics with just one lesson. Opening the catalog reveals the current lesson. A lesson without a `series` uses its bilingual topic as the heading. To collect lessons under one topic, give them the same `series.id` and bilingual name. Use an optional `section` with a stable ID and bilingual name to group lessons within a series. Set `series.collapsibleSections` for chapter navigation, as in the [Nielsen manifest](../src/content/nielsen/lessons.ts). The catalog derives counts and preserves registration order within each section.

## Connect a lesson to another subject

Continue the [three-card search](../CONTRIBUTING.md#add-a-lesson). From the second comparison onward, readers can ask how much of the row they have checked. Reuse the [share experiment](../src/lessons/attention-paper/primitives.ts) to see why a fraction divides a count by the total. It uses four counters. Bring the rule back and apply it to the three cards.

```ts
// src/content/search/questions.ts
import { defineLessonQuestions } from '../../knowledge/lesson-questions'

type Scan = { target: number; compared: number }

export const scanQuestions = defineLessonQuestions<Scan>([{
  id: 'share',
  ask: ['What fraction of the three cards have we checked?', '三张牌已经检查了几分之几？'],
  when: ({ compared }) => compared >= 2,
  resolve: ({ target, compared }) => ({
    check: {
      question: [`How much of the row have we checked looking for ${target}?`,
        `为了找 ${target}，我们已检查了整排的几分之几？`],
      answers: [['1/3', '1/3'], ['2/3', '2/3'], ['3/3', '3/3']],
      correct: compared - 1,
      reason: [`Divide the ${compared} cards checked by all 3 cards to get ${compared}/3.`,
        `已检查 ${compared} 张，除以总数 3，得到 ${compared}/3。`],
    },
  }),
}])
```

```ts
// src/content/search/pack.ts
import type { PackMetadata } from '../../knowledge/content'
import { scanQuestions } from './questions'

export const nodes = [] as const
export default {
  group: ['Algorithms', '算法'],
  questions: { 'linear-search': scanQuestions.edges },
} satisfies PackMetadata
```

The map reads `.edges`. The lesson calls `.at(...)` with the current input to build the question and return check. For deep links, `.locate(...)` finds the first frame that satisfies `when`. Including the target in the check keeps answers specific to the search, even if two searches have checked the same number of cards. The three answers are in count order, starting at index 0, so two cards select index `2 − 1 = 1`.

Open `/#linear-search?study=share` in a fresh tab. The scan should be on the second card. In the default bag, three of the four counters are A. Choose `0.75` and **Return with this result**. The scan checked 7 and 2 out of three cards, so choose `2/3`. Change the target to `4` and ask again at the end. All three cards were checked, so choose `3/3`. Check the highlight, input and explanation on return using the [ELI5 review guide](eli5-review.md). [Working integration](../src/lessons/vector/Workbench.tsx)

## Choose the relationship

- **Prerequisite** means the reader needs an answer to proceed. The course declares a current-frame question and return check. A concept declares its child in `needs`, with the starting preset and an `apply` calculation using the parent’s input. Every prerequisite must lead toward a foundation. The build reports cycles and missing targets.
- **Topic** puts a chapter inside a course. List chapter IDs with bilingual labels in `topics[lessonId]`. A topic edge opens the chapter.
- **Related** links a comparison, evolution, analogy or extension. Put a namespaced source and target in `related` with a bilingual reason. The graph supports cycles and reverse discovery, so one declaration can explain the connection from both ends. The vector pack connects retrieval training to Bahdanau alignment. Follow a related link when you want a comparison. [Live example](https://wizstriver.github.io/how-it-runs/#knowledge-map/concept/vec-embed-learn)

Lesson and concept IDs use lowercase words separated by hyphens. The graph distinguishes `lesson/<id>` and `concept/<id>`. Choose an existing foundation by its stable ID and give each parent its own question. A concept becomes reachable through a course or prerequisite chain; a related link alone cannot provide that teaching path.

## Build and delivery

The indexer scans `src/content/*`, validates all references together and writes reproducible indexes under `src/knowledge/generated/`. The lesson manifest opens the site, a map link loads the hash bucket containing the selected node and its neighbors, and the owner lookup loads executable nodes by subject. Requests for the same pack share a promise; a failed load can be retried. The dev server regenerates the indexes on source changes. `npm test` and `npm run build` generate them before running. `npm run content:index` runs only discovery and validation. [Indexer](../scripts/generate-content.ts) · [Graph rules](../src/knowledge/graph.ts)

GitHub Actions tests and builds each change. On the main branch, a passing browser suite releases that tested static artifact to GitHub Pages. The builder splits crowded map buckets by the next digit of a stable hash. Each bucket holds up to 32 focus entries unless their full hashes collide. Opening a node loads its bucket with its incoming, outgoing and related links. Starting a search loads all searchable metadata in a Web Worker. Search preserves global ranking and returns a page of matches to the UI. Measure first-search download size and the neighborhood of popular concepts as the catalog grows. If either dominates on phones, partition the search index or page very large adjacency lists at build time. Course IDs and authored questions can stay stable. [Deployment workflow](../.github/workflows/ci.yml)
