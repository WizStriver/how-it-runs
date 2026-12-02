import assert from 'node:assert/strict'
import test from 'node:test'
import { allNodes as paperNodes } from '../attention-paper/course'
import { bookNodes, bookEdges } from '../../knowledge/book'
import { bookQuestions, bookQuestionFrame } from './knowledge'
import { bookUnits } from './units'
import { routeFor } from './catalog'
import { fitPolyRegularized, polyFeatures } from './ch3'

test('every book lesson offers reachable bilingual questions on the inputs and frame in use', () => {
  const concepts = new Set([...paperNodes, ...bookNodes].map((n) => n.id))
  assert.deepEqual(Object.keys(bookEdges).sort(), bookUnits.map((u) => routeFor(u.slug)).sort())
  for (const unit of bookUnits) {
    const id = routeFor(unit.slug),
      edges = bookEdges[id],
      seen = new Set<string>()
    const presets = [
      unit.controls.map((k) => k.initial),
      unit.controls.map((k) => k.min),
      unit.controls.map((k) => k.max),
    ]
    for (const params of presets) {
      const english = unit.frames(params, (en) => en),
        chinese = unit.frames(params, (_, zh) => zh)
      const firstFrame = new Map<string, number>()
      english.forEach((_, i) => {
        const qs = bookQuestions(id, params, english, i),
          localized = bookQuestions(id, params, chinese, i)
        assert.ok(qs.length > 0 && qs.length <= 3, id)
        assert.deepEqual(qs, localized, id + ' evidence depends on interface language')
        for (const q of qs) {
          assert.ok(concepts.has(q.id), id + ' missing ' + q.id)
          seen.add(q.id)
          if (!firstFrame.has(q.id)) firstFrame.set(q.id, i)
          assert.ok(edges.some((e) => e.id === q.id && e.ask[0] === q.ask[0]))
          assert.ok(q.check.answers[q.check.correct])
          for (const lang of [0, 1]) {
            assert.equal(new Set(q.check.answers.map((a) => a[lang])).size, q.check.answers.length, id)
            assert.doesNotMatch(
              q.check.question[lang] +
                ' ' +
                q.check.reason[lang] +
                ' ' +
                q.check.answers.map((a) => a[lang]).join(' '),
              /NaN|undefined|Infinity/,
              id,
            )
          }
          assert.match(q.check.reason[1], /\p{Script=Han}/u, id)
          assert.doesNotMatch(q.check.reason[0], /\p{Script=Han}/u, id)
          const sourceIndex = bookQuestionFrame(id, q.id, params, english)
          assert.equal(sourceIndex, firstFrame.get(q.id), id + ' chooses its first visible frame')
        }
      })
      assert.equal(bookQuestionFrame(id, 'unknown-concept', params, english), -1)
    }
    assert.equal(seen.size, edges.length, id + ' contains an unreachable question')
  }
})

test('new probes offer switchable calculations and a worked return on every dependency', () => {
  for (const node of bookNodes) {
    const runs = node.options.map((_, i) => node.run(i))
    assert.ok(runs.length >= 2)
    assert.ok(new Set(runs.map((run) => run.reason[0])).size > 1, node.id)
    runs.forEach((run, i) => {
      assert.ok(run.frames.length >= 2 && run.frames.every((f) => f.rows.length > 0), node.id)
      assert.ok(run.answers[run.correct])
      assert.match(run.reason[1], /\p{Script=Han}/u)
      for (const edge of node.needs) {
        assert.ok(edge.apply)
        assert.match(edge.apply(i)[1], /\p{Script=Han}/u)
      }
    })
  }
})

test('returns independently recompute a switched batch slope, signed filter and a flipped pixel', () => {
  const returned = (slug: string, params: number[], frame = 0) => {
    const unit = bookUnits.find((u) => u.slug === slug)!
    const q = bookQuestions(
      routeFor(slug),
      params,
      unit.frames(params, (en) => en),
      frame,
    )[0].check
    return { value: q.answers[q.correct][0], reason: q.reason[0] }
  }
  assert.equal(returned('descent', [2, 0.5, 0]).value, '0')
  assert.equal(returned('descent', [2, 0.5, 1]).value, '1.5')
  assert.equal(returned('descent', [2, 0.5, 1], 2).value, '1.25')
  assert.equal(returned('digits', [0, 0, 1]).value, '0') // glyph 0 begins with a 1, then flip slot 1
  assert.equal(returned('convolution', [0, 0, 0]).value, '3')
  assert.equal(returned('convolution', [0, 0, 0], 3).value, '3')
  assert.equal(returned('sequence-memory', [3, 0.8, 0.5]).value, '0.1')
  assert.equal(returned('ch3-momentum-neurons-stories', [0.5, 0.1, 1]).value, '-0.15')
})

test('reported validation MSE is the mean squared residual of the returned final fit', () => {
  const model = fitPolyRegularized('l2', 0.15, 0.25)
  let squared = 0
  for (let i = 0; i < 20; i++) {
    const x = -0.92 + (1.84 * i) / 19,
      target = 0.65 * Math.sin(Math.PI * x)
    const prediction = polyFeatures(x).reduce((sum, v, j) => sum + v * model.weights[j], 0)
    squared += (prediction - target) ** 2
  }
  assert.ok(Math.abs(model.valHistory.at(-1)! - squared / 20) <= 0.00005)
})
