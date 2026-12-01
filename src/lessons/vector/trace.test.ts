import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildExperiment,
  queries,
  defaultBudget,
  maxBudget,
  minBudget,
  tokenize,
} from './lessonData'
import { chapters } from './scene'

test('lookup, averaging and out-of-vocabulary input', () => {
  assert.deepEqual(tokenize('柑橘和柑橘'), [
    { word: '柑橘', point: [9, 2] },
    { word: '柑橘', point: [9, 2] },
  ])
  assert.deepEqual(buildExperiment('柑橘、烟熏', 8).queryPoint, [4.5, 6])
  assert.throws(() => buildExperiment('白开水', 8))
})

test('default budget misses a real neighbor and full budget recovers it', () => {
  const baseline = buildExperiment(queries[0], defaultBudget)
  assert.deepEqual(
    baseline.exact.map((r) => r.id),
    ['B', 'D', 'K'],
  )
  assert.deepEqual(
    baseline.approx.map((r) => r.id),
    ['B', 'K', 'I'],
  )
  assert.deepEqual(baseline.frames.at(-1)?.missed, ['D'])
  const full = buildExperiment(queries[0], maxBudget)
  assert.deepEqual(full.exact, full.approx)
})

test('all presets and budgets agree with independent distances, rankings and graph edges', () => {
  for (const q of [...queries, '苹果 苹果 茶感'])
    for (let budget = minBudget; budget <= maxBudget; budget++) {
      const run = buildExperiment(q, budget)
      const distances = new Map(
        run.docs.map((d) => [
          d.id,
          Math.hypot(
            run.queryPoint[0] - d.point[0],
            run.queryPoint[1] - d.point[1],
          ),
        ]),
      )
      const rank = (ids: string[]) =>
        ids
          .map((id) => ({ id, distance: distances.get(id)! }))
          .sort((a, b) => a.distance - b.distance || a.id.localeCompare(b.id))
          .slice(0, 3)
      assert.deepEqual(run.exact, rank([...distances.keys()]))
      assert.deepEqual(
        [...new Set(run.frames.map((f) => f.phase))],
        chapters.map((c) => c.id),
      )
      const trace = run.frames.filter((f) => f.phase === 'graph')
      for (const f of [
        ...trace,
        ...run.frames.filter((f) => f.phase === 'exact'),
      ]) {
        assert.deepEqual(f.best, rank(f.visited))
        assert.equal(new Set(f.visited).size, f.visited.length)
        for (const [a, b] of f.traversed ?? [])
          assert.ok(run.edges.some((e) => e.includes(a) && e.includes(b)))
      }
      assert.equal(trace.at(-1)!.visited.length, budget)
      assert.deepEqual(run.approx, trace.at(-1)!.best)
      assert.deepEqual(buildExperiment(q, budget), run)
    }
})

test('the next edge shown at a stop really is the first new discovery with one extra comparison', () => {
  for (const query of queries)
    for (let budget = minBudget; budget < maxBudget; budget++) {
      const stopped = buildExperiment(query, budget).frames.at(-2)!
      const next = buildExperiment(query, budget + 1).frames.find(
        (f) => f.phase === 'graph' && f.visited.length === budget + 1,
      )!
      assert.deepEqual(stopped.nextEdge, [next.from, next.active])
      assert.equal(stopped.frontier?.length! > 0, true)
    }
  assert.deepEqual(buildExperiment(queries[0], 8).frames.at(-1)!.nextEdge, [
    'B',
    'D',
  ])
})
