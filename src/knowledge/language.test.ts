import assert from 'node:assert/strict'
import test from 'node:test'
import { languageEdges, languageNodes } from './language'
import { outcomeAt } from './language-sampling'
import { foundationQuestions, foundationQuestionSets } from '../lessons/foundations/questions'
import { basics } from '../lessons/foundations/first'
import {
  historyLessons,
  runTranslation,
  runRecurrent,
  runAlignment,
  SEQ2SEQ_TARGET_CANDIDATES,
} from '../lessons/foundations/history'
import { outline as foundations, routeFor as foundationRoute } from '../lessons/foundations/catalog'
import { transformerQuestions, transformerQuestionSets } from '../lessons/transformer/questions'
import { defaultPrompts, forward } from '../lessons/transformer/model'
import {
  outline as transformer,
  routeFor as transformerRoute,
} from '../lessons/transformer/outline'
import { stories } from '../lessons/transformer/story'
import type { LiveQuestion } from './types'
import type { defineLessonQuestions } from './lesson-questions'

function verifyLocations<C>(
  set: ReturnType<typeof defineLessonQuestions<C>>,
  length: number,
  contextAt: (frame: number) => C,
) {
  const frames = Array.from({ length }, (_, i) => set.at(contextAt(i)))
  for (const edge of set.edges) {
    const first = frames.findIndex((questions) => questions.some((q) => q.id === edge.id))
    assert.notEqual(first, -1, edge.id)
    assert.equal(set.locate(edge.id, length, contextAt), first)
  }
}

function verify(origin: string, seen: Set<string>, launched: LiveQuestion[]) {
  assert.ok(launched.length > 0, origin)
  for (const live of launched) {
    assert.ok(
      languageEdges[origin].some(
        (e) => e.id === live.id && e.ask[0] === live.ask[0] && e.ask[1] === live.ask[1],
      ),
    )
    const { question, answers, correct, reason } = live.check
    assert.ok(answers.length >= 2 && Number.isInteger(correct) && answers[correct])
    for (const locale of [0, 1])
      assert.equal(new Set(answers.map((a) => a[locale])).size, answers.length)
    for (const pair of [live.ask, question, ...answers, reason]) {
      assert.ok(pair[0].trim() && pair[1].trim())
      assert.doesNotMatch(pair[0] + pair[1], /NaN|undefined|\[object Object\]/)
      assert.doesNotMatch(pair[0], /\p{Script=Han}/u)
    }
    seen.add(live.id)
  }
}

test('all seven foundation experiments expose the advertised questions for both ends of every control', () => {
  for (const { slug } of foundations) {
    const exp = { ...basics, ...historyLessons }[slug]
    const seen = new Set<string>(),
      route = foundationRoute(slug)
    for (const k of ['min', 'initial', 'max'] as const) {
      const values = exp.controls.map((control) => control[k])
      const frames = exp.frames(values, (en) => en)
      verifyLocations(foundationQuestionSets[slug], frames.length, (step) => ({
        step,
        params: values,
        memoryPosition: 2,
      }))
      for (const [i] of frames.entries()) verify(route, seen, foundationQuestions(slug, i, values))
    }
    assert.deepEqual([...seen].sort(), languageEdges[route].map((e) => e.id).sort())
  }
})

test('eight Transformer lessons rebuild checks for the selected token, head, key and decoding settings', () => {
  for (const { slug } of transformer) {
    const seen = new Set<string>(),
      route = transformerRoute(slug)
    for (const [index, example] of defaultPrompts.entries()) {
      const tokens = [...example],
        run = forward(tokens, index !== 1)
      const contextAt = (step: number) => ({
        topic: slug,
        run,
        tokens,
        step,
        row: index,
        head: index % 2,
        keyIndex: 2 - index,
        target: index + 1,
        temperature: [0.25, 1, 2][index],
        sampling: index !== 0,
        draw: index * 0.45,
        rate: index * 0.75,
      })
      const frames = stories[slug].steps
      verifyLocations(transformerQuestionSets[slug], frames.length, contextAt)
      for (const [step] of frames.entries())
        verify(route, seen, transformerQuestions(contextAt(step)))
    }
    assert.deepEqual([...seen].sort(), languageEdges[route].map((e) => e.id).sort())
  }
})

test('concrete return results use actual observations, gate position, probability mass and causal mask', () => {
  const answer = (q: LiveQuestion) => q.check.answers[q.check.correct][0]
  assert.equal(answer(foundationQuestions('examples', 2, [0, 2])[0]), '50%')
  assert.equal(answer(foundationQuestions('examples', 2, [2, 4])[0]), 'No estimate')
  assert.equal(answer(foundationQuestions('examples', 3, [2, 4])[0]), '50%')
  const tokens = ['cat', 'the', 'sat'],
    run = forward(tokens)
  const input = {
    topic: 'attention' as const,
    run,
    tokens,
    step: 1,
    row: 1,
    head: 0,
    keyIndex: 0,
    temperature: 1,
    sampling: true,
    draw: 0.5,
    target: 3,
    rate: 0.5,
  }
  assert.equal(answer(transformerQuestions(input)[0]), '2')
  assert.equal(answer(transformerQuestions({ ...input, row: 0 })[0]), '1')
  assert.equal(outcomeAt([0.2, 0.5, 0.3], 0.1999), 0)
  assert.equal(outcomeAt([0.2, 0.5, 0.3], 0.2), 1)
  assert.equal(outcomeAt([0.2, 0.5, 0.3], 0.7), 2)
  assert.equal(answer(foundationQuestions('network', 1, [0, 0, -1])[0]), '0')
})

test('each new language probe has a prediction, multiple experiments and an application for each return', () => {
  for (const node of languageNodes) {
    assert.ok(node.options.length >= 2)
    const results = new Set<string>()
    for (const i of node.options.keys()) {
      const run = node.run(i)
      assert.ok(run.frames.length >= 2 && run.frames.every((frame) => frame.rows.length))
      assert.ok(run.answers[run.correct])
      results.add(run.answers[run.correct][0])
      for (const edge of node.needs) assert.ok(edge.apply?.(i).every((s) => s.trim()))
    }
    assert.ok(results.size >= 2, node.id)
  }
})

test('a recurrent detour answers for the exact word selected in the trace', () => {
  const first = foundationQuestions('recurrent', 1, [0, 0.6, 0.2], 1)[0]
  const last = foundationQuestions('recurrent', 1, [0, 0.6, 0.2], 3)[0]
  assert.equal(first.id, 'lang-squash')
  assert.match(first.check.question[0], /dog/)
  assert.match(last.check.question[0], /cat/)
  assert.equal(
    first.check.answers[first.check.correct][0],
    String(Number(Math.tanh(-1).toFixed(3))),
  )
  assert.notEqual(
    first.check.answers[first.check.correct][0],
    last.check.answers[last.check.correct][0],
  )
})

test('historical paper returns use the actual parent path, cell coordinate and alignment scores', () => {
  const selected = (qs: LiveQuestion[], id: string) => {
    const check = qs.find((q) => q.id === id)!.check
    return Number(check.answers[check.correct][0])
  }
  const rounded = (n: number) => Number(n.toFixed(3))
  for (const mode of [0, 1])
    for (const source of [0, 1, 2]) {
      const run = runTranslation(source, 0.5)
      let score = 1
      for (const s of run.steps) {
        const token = mode === 0 ? s.goldToken : s.predFree
        score *= (mode === 0 ? s.probsTeacher : s.probsFree)[
          SEQ2SEQ_TARGET_CANDIDATES.indexOf(token)
        ]
        if (token === '<end>') break
      }
      assert.equal(
        selected(foundationQuestions('translation', 1, [source, mode, 0.5]), 'seq2seq-chain'),
        rounded(score),
      )
    }
  const hidden = runRecurrent(['dog', 'bites', 'cat'], 0.6)
  for (const position of [1, 2, 3])
    assert.equal(
      selected(foundationQuestions('recurrent', 1, [0, 0.6, 0.2], position), 'lstm-memory'),
      rounded(0.25 * Math.tanh(hidden.states[position][0])),
    )
  for (const position of [0, 1, 2]) {
    const model = runAlignment(1.5, 0.8),
      state = model.steps[position],
      n = model.annotations[2]
    assert.equal(
      selected(foundationQuestions('alignment', 0, [position, 1.5, 0.8]), 'luong-global'),
      rounded(n[0] * state.decoderState[0] + n[1] * state.decoderState[1]),
    )
    const mix = (delta: number) => {
      const mass = state.scores.map((s, i) => Math.exp(s + (i === 2 ? delta : 0)))
      return (
        mass.reduce((v, m, i) => v + m * model.annotations[i][0], 0) /
        mass.reduce((v, m) => v + m, 0)
      )
    }
    const eps = 1e-5
    assert.equal(
      selected(foundationQuestions('alignment', 2, [position, 1.5, 0.8]), 'bahdanau-credit'),
      rounded((mix(eps) - mix(-eps)) / (2 * eps)),
    )
  }
})
