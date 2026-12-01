import assert from 'node:assert/strict'
import test from 'node:test'
import { examples, predict, predictRow, trainOne } from './predict'
import { basics } from './first'

test('conditional counts use matching evidence and preserve the unseen prefix', () => {
  assert.deepEqual(examples(0, 2).counts, [3, 3])
  assert.deepEqual(examples(1, 2).counts, [1, 3])
  assert.deepEqual(examples(2, 2), { samples: [], counts: [0, 0] })
  const f = basics.examples.frames([2, 4], (s) => s)
  assert.equal(f[2].figure.kind, 'table')
  assert.deepEqual(f[3].figure, {
    kind: 'bars',
    label: 'Chance after adding one to each count',
    labels: ['naps', 'runs'],
    values: [0.5, 0.5],
  })
})
test('each shared weight produces valid probabilities, including a closed gate', () => {
  for (const w of [-1, 0, 1, 3])
    for (const b of [-1, 0, 1])
      for (const noun of [0, 1, 2]) {
        const { sum, hidden, p } = predict(noun, w, b)
        assert.equal(hidden, Math.max(0, sum))
        assert.ok(Math.abs(p[0] + p[1] - 1) < 1e-12)
        if (sum <= 0) assert.deepEqual(p, [0.5, 0.5])
      }
})
test('backprop matches independent finite differences and recomputation for both target words', () => {
  for (const target of [0, 1])
    for (const w of [-0.5, 1, 2]) {
      const run = trainOne(0, w, target, 0.4)
      const d = 1e-5
      const loss = (v: number) => -Math.log(predict(0, v, 0).p[target])
      assert.ok(
        Math.abs(run.gradient - (loss(w + d) - loss(w - d)) / (2 * d)) < 1e-8,
      )
      assert.equal(run.lossAfter, loss(w - 0.4 * run.gradient))
      assert.ok(run.lossAfter <= run.lossBefore + 1e-12)
      assert.equal(trainOne(0, w, target, 0).nextWeight, w)
    }
})

test('the embedding experiment applies the chain rule to each input coordinate with the classifier frozen', () => {
  const step = 0.1,
    delta = 1e-5
  const run = trainOne(0, 1, 1, step)
  const row = [0.75, 0.25]
  for (let i = 0; i < 2; i++) {
    const loss = (d: number) =>
      -Math.log(
        predictRow(
          row.map((v, j) => v + (i === j ? d : 0)),
          1,
          0,
        ).p[1],
      )
    const expected = (loss(delta) - loss(-delta)) / (2 * delta)
    assert.ok(Math.abs((row[i] - run.rowAfter[i]) / step - expected) < 1e-8)
  }
  assert.deepEqual(run.rowPrediction, predictRow(run.rowAfter, 1, 0))
})
