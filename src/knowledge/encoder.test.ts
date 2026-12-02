import assert from 'node:assert/strict'
import test from 'node:test'
import {
  encodeText,
  encoderNode,
  initialTable,
  traceEncoder,
  traceTagCounts,
  trainingSignal,
  type Point,
} from './encoder'

test('encoding starts with actual normalized word counts and pools a held-out combination', () => {
  const sample = encodeText('  berry   cocoa COCOA ', initialTable)
  assert.deepEqual(sample.tokens, ['berry', 'cocoa', 'cocoa'])
  assert.deepEqual(sample.counts, [0, 2, 1])
  assert.deepEqual(sample.shares, [0, 2 / 3, 1 / 3])
  assert.ok(Math.abs(sample.vector[0] - 1 / 6) < 1e-12)
  assert.ok(Math.abs(sample.vector[1] - 5 / 6) < 1e-12)
  assert.throws(() => encodeText('tropical', initialTable), /outside/)
  assert.throws(() => encodeText('  ', initialTable), /at least one/)
})

test('each input word increments its named column and reordering keeps coordinates paired with words', () => {
  const trace = (n: number, reversed = false) => traceTagCounts('rich rich cocoa', n, reversed)
  for (const [n, counts] of [[0, [0, 0, 0]], [1, [1, 0, 0]], [2, [2, 0, 0]], [3, [2, 1, 0]]] as const)
    assert.deepEqual(trace(n).columns.map(col => col.count), counts)
  assert.equal(trace(0).vector, undefined)
  const reverse = trace(1, true)
  assert.deepEqual(reverse.columns.map(col => [col.word, col.count]), [['berry', 0], ['cocoa', 0], ['rich', 1]])
  assert.deepEqual(reverse.columns[2].point, initialTable[0])
  assert.deepEqual(reverse.vector, [1, 0])
  assert.deepEqual(trace(3, true).vector, [2 / 3, 1 / 3])
})

test('each of the six shared encoder gradients agrees with a numerical perturbation of the ranking loss', () => {
  const r = trainingSignal(initialTable),
    eps = 1e-5
  assert.equal(r.loss, 1)
  for (let i = 0; i < 3; i++)
    for (let axis = 0; axis < 2; axis++) {
      const shifted = (delta: number) =>
        initialTable.map(
          (v, j): Point => [
            v[0] + (j === i && axis === 0 ? delta : 0),
            v[1] + (j === i && axis === 1 ? delta : 0),
          ],
        )
      const derivative =
        (trainingSignal(shifted(eps)).loss - trainingSignal(shifted(-eps)).loss) / (2 * eps)
      assert.ok(Math.abs(derivative - r.gradient[i][axis]) < 1e-8)
    }
  assert.deepEqual(r.gradient.map(row => row.map(value => value + 0)), [
    [0.5, -0.5],
    [-1, 0],
    [1, 0],
  ])
  assert.deepEqual(traceEncoder(2).trained, [
    [0.75, 0.25],
    [0.5, 1],
    [0, 0.5],
  ])
})

test('same-size stale vectors yield a different ranking than re-encoding the documents with the trained encoder', () => {
  const old = traceEncoder(0),
    stale = traceEncoder(1),
    rebuilt = traceEncoder(2)
  assert.deepEqual(
    old.ranked.map((d) => [d.text, d.score]),
    [
      ['berry', 0.5],
      ['cocoa berry', 0.25],
      ['cocoa', 0],
    ],
  )
  assert.deepEqual(
    stale.ranked.map((d) => [d.text, d.score]),
    [
      ['berry', 0.5],
      ['cocoa berry', 0.375],
      ['cocoa', 0.25],
    ],
  )
  assert.deepEqual(
    rebuilt.ranked.map((d) => [d.text, d.score]),
    [
      ['cocoa', 0.625],
      ['cocoa berry', 0.375],
      ['berry', 0.125],
    ],
  )
  assert.equal(stale.after.loss, 0)
  assert.equal(rebuilt.after.loss, 0)
  assert.equal(rebuilt.after.positive - rebuilt.after.negative, 0.5)
  assert.deepEqual(stale.query.vector, rebuilt.query.vector)
  for (const choice of [0, 1, 2]) {
    const run = encoderNode.run(choice)
    const best = traceEncoder(choice).ranked[0]
    assert.equal(run.answers[run.correct][0], best.text + ' · ' + best.score)
    assert.equal(run.frames.length, 5)
    for (const edge of encoderNode.needs) assert.ok(edge.apply?.(choice)[1])
  }
})

test('an alternative initialization changes the lookup and feeds the same training and indexing rules', () => {
  const start = [[0, 1], [1, 0], [0.5, 0.5]] as const
  const original = traceEncoder(0, start)
  assert.deepEqual(original.query.counts, [1, 0, 0])
  assert.deepEqual(original.query.vector, start[0])
  assert.deepEqual(original.stored[0].vector, start[1])
  const trained = traceEncoder(2, start)
  assert.deepEqual(trained.query.vector, [0.25, 0.75])
  assert.deepEqual(trained.stored[0].vector, [1, 0.5])
  assert.deepEqual(traceEncoder(1, start).stored[0].vector, start[1])
  assert.deepEqual(traceEncoder(0).query.vector, [1, 0])
})
