import assert from 'node:assert/strict'
import test from 'node:test'
import { maskedPrefixStates, traceJourney } from './journey-model'

test('both source rows contribute contextual values and the French prefix stays fixed', () => {
  for (const choice of [0, 1] as const) {
    const run = traceJourney(choice)
    for (const row of [...run.encoded, run.decoder, run.cross]) {
      assert.ok(Math.abs(row.weights.reduce((a, b) => a + b, 0) - 1) < 1e-12)
    }
    assert.ok(run.encoded.every(row => row.weights.every(w => w > 0)))
    assert.notEqual(run.encoded[1].value[0], run.inputs[1][0])
  }
  assert.deepEqual(traceJourney(0).decoder, traceJourney(1).decoder)
  assert.notDeepEqual(traceJourney(0).cross.weights, traceJourney(1).cross.weights)
})

test('a future target cannot leak into an earlier decoder row', () => {
  const future = maskedPrefixStates([[0, 0], [0, 2], [9, -21]])
  const changed = maskedPrefixStates([[0, 0], [0, 2], [-25, 8]])
  assert.deepEqual(future.slice(0, 2), changed.slice(0, 2))
  assert.equal(future[1].weights[2], 0)
  assert.equal(future[0].weights[1], 0)
  assert.deepEqual(future[1].value, traceJourney(0).decoder.value)
})

test('the cross-attention mixture actually determines the greedy adjective', () => {
  const red = traceJourney(0)
  const blue = traceJourney(1)
  assert.equal(red.word, 'rouge')
  assert.equal(blue.word, 'bleue')
  for (const run of [red, blue]) {
    const sum = run.encoded.reduce((acc, row, i) => acc + row.value[0] * run.cross.weights[i], 0)
    assert.equal(run.logits[0], 3 * sum)
    assert.ok(Math.abs(run.chances[0] - 1 / (1 + Math.exp(-6 * sum))) < 1e-12)
    assert.ok(run.chances[run.winner] > 0.9)
  }
})
