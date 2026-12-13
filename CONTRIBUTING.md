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

The following example builds a small lesson and connects it to a prerequisite.

**1. Create `src/lessons/linear-search/Lesson.tsx`.** This example scans until it finds the target and records each comparison.

```tsx
import { useLanguage } from '../../i18n/Language'
import { Playback, usePlayback } from '../../player/Playback'
import type { LessonInfo } from '../registry'

const values = [7, 2, 9]
const target = 2

function traceSearch() {
  const steps = []
  for (const [index, value] of values.entries()) {
    steps.push({ index, value, found: value === target })
    if (value === target) break
  }
  return steps
}

const steps = traceSearch()

export default function Lesson({ lesson }: { lesson: LessonInfo }) {
  const { t } = useLanguage()
  const player = usePlayback(steps.length)
  const step = steps[player.index]
  return (
    <main>
      <h1>{lesson.title}</h1>
      <p>{t('Target', '目标')} {target} · values[{step.index}] = {step.value}</p>
      <p>{step.found ? t('Found', '已找到') : t('Continue', '继续')}</p>
      <Playback player={player} />
    </main>
  )
}
```

**2. Create the lesson manifest in `src/content/search/lessons.ts`.** Export its order and bilingual lesson entries. The catalog uses the stable ID as the route. Step 3 completes the subject pack. [Vector lesson manifest](src/content/vector/lessons.ts)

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

After completing step 3, open `/#linear-search` on the dev server. The first frame compares 7 with 2. **Next step** finds 2 at index 1. **Previous step** restores the first comparison. Reload that URL to check that the lesson also works as a direct entry.

For a larger lesson, move trace generation to a pure function and test it with a small, independently verifiable answer. Put the algorithm tests directly under `src/lessons/<topic>/` as `*.test.ts` so `npm test` discovers them. The vector lesson separates [trace generation](src/lessons/vector/lessonData.ts), [step types](src/lessons/vector/scene.ts), [drawing](src/lessons/vector/Space.tsx), and [algorithm tests](src/lessons/vector/trace.test.ts).

For a multi-part course, give each part its own stable lesson ID and register a shared `series` ID and bilingual name. The catalog groups the parts in registration order. The [Transformer outline](src/lessons/transformer/outline.ts) shows how several routes share a view and a numerical model.

To extend the Nielsen companion, add a bilingual entry to the [book catalog](src/lessons/nielsen/catalog.ts) and define the calculations and frames in its chapter module. Drive the figure, formula and prose from the same computed values. The [unit contract](src/lessons/nielsen/types.ts) describes controls and figure shapes, and the [chapter 4 construction](src/lessons/nielsen/ch4.ts) is a small worked example. The app also reads the four-column practice tables in both languages. Preserve each offline locator and route, then run the course tests to check the translations agree. [Exercise index](docs/lessons/nielsen-practice.md)

**3. Connect the scan to the fraction experiment.** Create `questions.ts` and `pack.ts` in the same content pack. Declare the bilingual question, applicable frame and return calculation for the existing `share` concept. The lesson uses `.at(...)` and the map uses `.edges` from that same definition. Verify that the second comparison gives 2/3. [Complete integration example](docs/content-architecture.md#connect-a-lesson-to-another-subject)

## Check the change

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The build runs TypeScript checks and writes the static site to `dist/`. Playwright starts the built site's preview on port 4196. Build again after source changes before rerunning browser tests. On a minimal Linux machine, install Chromium and its OS dependencies with `npx playwright install --with-deps chromium`, as CI does. [Browser tests](tests/workbench.spec.ts) · [CI workflow](.github/workflows/ci.yml)

For a lesson change, pause on the decision your explanation depends on, step backward, and change one input. Check that the diagram and numbers agree. Switch languages at that step and check the labels, the diagram’s accessible description and the current values. Try the changed controls with a keyboard and a narrow viewport. When refreshing the README images, capture the same paused frame and viewport once in each language. Explain any teaching simplification alongside the visualization and cite the source behind the algorithm.

To refresh both README galleries, run `npm run screenshots:readme` after installing Playwright Chromium. The command builds the site, checks the displayed language, heading and frame, and captures each documented scene in both languages. To refresh just the paper companion, run `npm run screenshots:readme -- transformer-paper`. Commit the resulting images under `docs/screenshots/en/` and `docs/screenshots/zh-CN/` with their README links.

## Send a pull request

Make focused commits on your branch, push to your fork, and open a pull request against `WizStriver/how-it-runs:main`. Describe the reader-visible change, the checks you ran, and one way a reviewer can reproduce the result. For a visual change, a before-and-after screenshot or a short recording is helpful. Update both language versions when a change affects shared documentation. The project uses the [MIT License](LICENSE).

## Publish a maintainer change

For changes requested by the repository owner, the default delivery includes merging the validated pull request, waiting for the GitHub Pages deployment, and checking the affected interaction on the live site. Link to the published lesson or page in the delivery report.
