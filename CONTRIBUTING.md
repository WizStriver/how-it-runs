# Contributing to How It Runs

**English** · [简体中文](CONTRIBUTING.zh-CN.md) · [Project overview](README.md)

A contribution can be a clearer sentence on a confusing frame, a counterexample that exposes an algorithm error, or a whole new lesson. Issues and pull requests are welcome in English or Simplified Chinese.

## Pick a starting point

- **An explanation or interaction is wrong.** Include the lesson ID, input, playback step, what you saw, and what you expected. [Report a problem](https://github.com/WizStriver/how-it-runs/issues/new?template=bug.yml)
- **You have a lesson in mind.** Give the question, a small input, and one decision the reader should be able to predict. A lesson on attention, for example, could let the reader change a mask and observe which tokens can influence the output. [Propose a lesson](https://github.com/WizStriver/how-it-runs/issues/new?template=lesson.yml)
- **You already have a focused fix.** Open a pull request directly. Check existing work to avoid duplicating it. [Open issues](https://github.com/WizStriver/how-it-runs/issues)

Start every lesson and prerequisite with an [ELI5 prediction](docs/lesson-design.md#eli5-comes-first) in both languages. Show the everyday clue before the technical term. Check both choices on a narrow screen. Then [skip the opening and review every frame](docs/lesson-design.md#review-the-experiment-with-the-opening-skipped). Include one independently checked calculation or a traceable source in your pull request.

For a new lesson, map each unfamiliar operation to a concrete prerequisite question. Declare its edge, show the runnable prerequisite and use the original inputs for the return check. Include one non-default round trip in your pull request. [Lesson design standard](docs/lesson-design.md#follow-a-question-down-then-rebuild-the-answer) · [Coverage inventory](docs/knowledge-audit.md)

## Set up your fork

Fork the repository on GitHub. Replace `YOUR-ACCOUNT` below with the owner of your fork. Use Node.js 22.12 or later and npm.

```sh
git clone https://github.com/YOUR-ACCOUNT/how-it-runs.git
cd how-it-runs
git remote add upstream https://github.com/WizStriver/how-it-runs.git
git switch -c my-change
npm ci
npm run dev
```

Open the local address printed by Vite. The first visit opens in English. Select **简体中文** in the header to try the same lesson in Chinese.

## Add a lesson

What should the reader be able to predict? Choose a small input and the operation that makes the answer visible. The design guide shows when a single view is enough, how to combine views and how to check the result, with 20 original works to explore. [Designing a visual lesson](docs/lesson-design.md)

A lesson owns its input, algorithm, steps, and visual representation. For a step-based lesson, the shared player controls playback speed and the current step index. The lesson supplies any simulated timestamps. Derive the diagram, explanation, and numbers from the same step so that rewinding restores the entire scene.

Use three cards. Why can we stop after two cards when looking for `2`, yet have to check all three for `4`? Write down both paths before coding. Check them frame by frame with the [ELI5 review guide](docs/eli5-review.md).

**1. Create `src/lessons/linear-search/Lesson.tsx`.** Compare one card per frame. Cross out earlier misses, mark the current card and give the comparison and next action in `data-step-cue`. Place that cue and the player in the same `data-experiment` so manual steps can bring the explanation into view. Restart at the first card when the target changes.

```tsx
import { lessonLooks } from '../../content/search/firstLook'
import { scanQuestions } from '../../content/search/questions'
import { useLanguage } from '../../i18n/Language'
import { KnowledgeLinks } from '../../knowledge/KnowledgeLinks'
import { useLessonState } from '../../knowledge/useLessonState'
import { Playback, usePlayback } from '../../player/Playback'
import { FirstGuess } from '../../ui/FirstGuess'
import type { LessonInfo } from '../definition'

const cards = [7, 2, 9]

function traceSearch(target: number) {
  const steps = []
  for (const [index, value] of cards.entries()) {
    const found = value === target
    steps.push({ index, value, found })
    if (found) break
  }
  return steps
}

export default function Lesson({ lesson }: { lesson: LessonInfo }) {
  const { t } = useLanguage()
  const [target, setTarget] = useLessonState('target', 2)
  const steps = traceSearch(target)
  const player = usePlayback(steps.length)
  const { index, value, found } = steps[player.index]
  const contextAt = (i: number) => ({ target, compared: i + 1 })
  const action = found
    ? t('Match. Stop here.', '找到了，就停在这里。')
    : index + 1 === cards.length
      ? t('No cards left. The number is missing.', '已经看完，找不到这个数。')
      : t('No match. Try the next card.', '不相等，接着看下一张。')

  return (
    <main>
      <h1>{lesson.title}</h1>
      <FirstGuess item={lessonLooks[lesson.id]} />
      <section data-experiment>
        <label>
          {t('Find', '要找的数')}
          <select value={target} onChange={event => {
            setTarget(Number(event.target.value))
            player.seek(0)
          }}>
            {[2, 9, 4].map(n => <option key={n}>{n}</option>)}
          </select>
        </label>
        <p>{cards.map((n, i) => (
          <span key={i}>
            {i < index ? <s>{n}</s> : i === index ? <mark>{n}</mark> : n}{' '}
          </span>
        ))}</p>
        <p data-step-cue>
          {t(`Card ${index + 1} of ${cards.length}`, `共 ${cards.length} 张，正看第 ${index + 1} 张`)}
          {' · '}{value} {found ? '=' : '≠'} {target}. {action}
        </p>
        <Playback player={player} />
      </section>
      <KnowledgeLinks origin={lesson.id} questions={scanQuestions.at(contextAt(index))}
        locate={id => {
          const frame = scanQuestions.locate(id, steps.length, contextAt)
          if (frame >= 0) player.seek(frame)
        }} />
    </main>
  )
}
```

**2. Write the opening in `src/content/search/firstLook.ts`.** Both choices reveal the reason. Readers who skip the question should still see why the scan stops.

```ts
import type { FirstLook } from '../../knowledge/firstLook'

export const lessonLooks: Record<string, FirstLook> = {
  'linear-search': {
    prompt: ['Find the first 2. You turn over 7, then 2. Do you need the last card?',
      '从左往右找第一张 2。依次翻出 7 和 2，还要翻最后一张吗？'],
    choices: [['Stop here', '停下来'], ['Turn it over', '继续翻']],
    correct: 0,
    why: ['The first card was 7. The second is already the first 2.',
      '第一张是 7，第二张已经是我们要找的第一张 2。'],
  },
}
```

**3. Register the lesson in `src/content/search/lessons.ts`.** The catalog sorts packs by `order` and uses the stable ID for the route. [Vector lesson manifest](src/content/vector/lessons.ts)

```tsx
import { lazy } from 'react'
import type { RegisteredLesson } from '../../lessons/definition'

export const order = 60
export const lessons: RegisteredLesson[] = [{
  id: 'linear-search',
  copy: {
    en: {
      category: 'Algorithms', topic: 'Search',
      title: 'When does a linear search stop?',
      summary: 'Follow a comparison through a short array.',
    },
    'zh-CN': {
      category: '算法', topic: '搜索',
      title: '线性查找在什么时候停止？',
      summary: '在一个短数组中观察每次比较。',
    },
  },
  View: lazy(() => import('../../lessons/linear-search/Lesson')),
}]
```

**4. Connect the scan to the fraction experiment.** Add `questions.ts` and `pack.ts` from the [integration example](docs/content-architecture.md#connect-a-lesson-to-another-subject) to `src/content/search/`. Starting on the second comparison, the reader can ask what fraction of the cards they have checked.

Open `/#linear-search`, skip the prediction and check the following by hand. Change only the target between runs.

| Target | Comparisons in order | Why stop? | Return answer on the last frame |
| --- | --- | --- | --- |
| 2 | 7 ≠ 2, 2 = 2 | The second card matches. Never compare 9. | 2/3 |
| 9 | 7 ≠ 9, 2 ≠ 9, 9 = 9 | The last card matches. | 3/3 |
| 4 | 7 ≠ 4, 2 ≠ 4, 9 ≠ 4 | No more cards. No match. | 3/3 |

While looking for `4`, step back once from the end. The second card should be highlighted again. The cue should explain why 2 ≠ 4 means to keep looking, and the return answer should be 2/3 again. Switch languages and check that the target and position stay put.

For a larger lesson, move trace generation to a pure function and test it with a small, independently verifiable answer. Put the algorithm tests directly under `src/lessons/<topic>/` as `*.test.ts` so `npm test` discovers them. The vector lesson separates [trace generation](src/lessons/vector/lessonData.ts), [step types](src/lessons/vector/scene.ts), [drawing](src/lessons/vector/Space.tsx), and [algorithm tests](src/lessons/vector/trace.test.ts).

For a multi-part course, give each part its own stable lesson ID and register a shared `series` ID and bilingual name. The catalog groups the parts in registration order. The [Transformer outline](src/lessons/transformer/outline.ts) shows how several routes share a view and a numerical model.

To extend the Nielsen companion, add a bilingual entry to the [book catalog](src/lessons/nielsen/catalog.ts) and define the calculations and frames in its chapter module. Drive the figure, formula and prose from the same computed values. The [unit contract](src/lessons/nielsen/types.ts) describes controls and figure shapes, and the [chapter 4 construction](src/lessons/nielsen/ch4.ts) is a small worked example. The app also reads the four-column practice tables in both languages. Preserve each offline locator and route, then run the course tests to check the translations agree. [Exercise index](docs/lessons/nielsen-practice.md)

## Check the change

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

After building, run `npm run test:eli5` for a focused frame check. Before submitting, run the full suite above and follow the [ELI5 review guide](docs/eli5-review.md) to check that each step makes sense to a newcomer.

The build runs TypeScript checks and writes the static site to `dist/`. Playwright starts the built site's preview on port 4196. Build again after source changes before rerunning browser tests. On a minimal Linux machine, install Chromium and its OS dependencies with `npx playwright install --with-deps chromium`, as CI does. [Browser tests](tests/workbench.spec.ts) · [CI workflow](.github/workflows/ci.yml)

For a lesson change, pause on the decision your explanation depends on, step backward, and change one input. Check that the diagram and numbers agree. Switch languages at that step and check the labels, the diagram’s accessible description and the current values. Try the changed controls with a keyboard and a narrow viewport. When refreshing the README images, capture the same paused frame and viewport once in each language. Explain any teaching simplification alongside the visualization and cite the source behind the algorithm.

To refresh both README galleries, run `npm run screenshots:readme` after installing Playwright Chromium. The command builds the site, checks the displayed language, heading and frame, and captures each documented scene in both languages. To refresh just the paper companion, run `npm run screenshots:readme -- transformer-paper`. Commit the resulting images under `docs/screenshots/en/` and `docs/screenshots/zh-CN/` with their README links.

## Send a pull request

Make focused commits on your branch, push to your fork, and open a pull request against `WizStriver/how-it-runs:main`. Describe the reader-visible change, the checks you ran, and one way a reviewer can reproduce the result. For a visual change, a before-and-after screenshot or a short recording is helpful. Update both language versions when a change affects shared documentation. The project uses the [MIT License](LICENSE).

## Publish a maintainer change

For changes requested by the repository owner, the default delivery includes merging the validated pull request, waiting for the GitHub Pages deployment, and checking the affected interaction on the live site. Link to the published lesson or page in the delivery report.
