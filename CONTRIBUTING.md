# Contributing to How It Runs

**English** · [简体中文](CONTRIBUTING.zh-CN.md) · [Project overview](README.md)

A contribution can be a clearer sentence on a confusing frame, a counterexample that exposes an algorithm error, or a whole new lesson. Issues and pull requests are welcome in English or Simplified Chinese.

## Pick a starting point

- **An explanation or interaction is wrong.** Include the lesson ID, input, playback step, what you saw, and what you expected. [Report a problem](https://github.com/WizStriver/how-it-runs/issues/new?template=bug.yml)
- **You have a lesson in mind.** Give the question, a small input, and one decision the reader should be able to predict. A lesson on attention, for example, could let the reader change a mask and observe which tokens can influence the output. [Propose a lesson](https://github.com/WizStriver/how-it-runs/issues/new?template=lesson.yml)
- **You already have a focused fix.** Open a pull request directly. Check existing work to avoid duplicating it. [Open issues](https://github.com/WizStriver/how-it-runs/issues)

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

Open the address printed by Vite. The app runs locally in your browser. The current lesson and player controls are in Simplified Chinese.

## Add a lesson

A lesson owns its input, algorithm, steps, and visual representation. The shared player owns the clock and the current step index. Derive the diagram, explanation, and numbers from the same step so that rewinding restores the entire scene.

The following two edits make a minimal lesson you can run locally. It is a worked example for contributors.

**1. Create `src/lessons/linear-search/Lesson.tsx`.** This example scans until it finds the target and records each comparison.

```tsx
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
  const player = usePlayback(steps.length)
  const step = steps[player.index]
  return (
    <main>
      <h1>{lesson.title}</h1>
      <p>Target {target} · values[{step.index}] = {step.value}</p>
      <p>{step.found ? 'Found' : 'Continue'}</p>
      <Playback player={player} />
    </main>
  )
}
```

**2. Append the following entry to the `lessons` array.** The ID becomes part of the URL, so keep it unique and stable. The catalog and the direct route both use this registration. [Lesson registry](src/lessons/registry.ts)

```tsx
{
  id: 'linear-search',
  category: 'Algorithms',
  topic: 'Search',
  title: 'When does a linear search stop?',
  summary: 'Follow a comparison through a short array.',
  View: lazy(() => import('./linear-search/Lesson')),
},
```

Open `/#linear-search` on the dev server. The first frame compares 7 with 2. **下一步** (Next) finds 2 at index 1. **上一步** (Previous) restores the first comparison. Reload that URL to check that the lesson also works as a direct entry.

For a larger lesson, move trace generation to a pure function and test it with a small, independently verifiable answer. Put the algorithm tests directly under `src/lessons/<topic>/` as `*.test.ts` so `npm test` discovers them. The vector lesson separates [trace generation](src/lessons/vector/lessonData.ts), [step types](src/lessons/vector/scene.ts), [drawing](src/lessons/vector/Space.tsx), and [algorithm tests](src/lessons/vector/trace.test.ts).

## Check the change

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The build runs TypeScript checks and writes the static site to `dist/`. Playwright starts the built site's preview on port 4196. Build again after source changes before rerunning browser tests. On a minimal Linux machine, install Chromium and its OS dependencies with `npx playwright install --with-deps chromium`, as CI does. [Browser tests](tests/workbench.spec.ts) · [CI workflow](.github/workflows/ci.yml)

For a lesson change, pause on the decision your explanation depends on, step backward, and change one input. Check that the diagram and numbers agree. Try the changed controls with a keyboard and a narrow viewport. Explain any teaching simplification alongside the visualization and cite the source behind the algorithm.

## Send a pull request

Make focused commits on your branch, push to your fork, and open a pull request against `WizStriver/how-it-runs:main`. Describe the reader-visible change, the checks you ran, and one way a reviewer can reproduce the result. For a visual change, a before-and-after screenshot or a short recording is helpful. Update both language versions when a change affects shared documentation. The project uses the [MIT License](LICENSE).
