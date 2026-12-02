import assert from 'node:assert/strict'
import test from 'node:test'
import { nodes } from './course'
import { descend, takeEvidenceBack, visit } from './notebook'
import { compareNormOrder, normalizeRow } from './normalization-model'

function close(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-9, `expected ${expected}, received ${actual}`)
}

test('identical inputs, nonlinear update and affine parameters produce distinct middle outputs', () => {
  const a = compareNormOrder(0)
  assert.deepEqual(a.postSum, [4, 2, -.5])
  close(a.post.mean, 11 / 6)
  close(a.post.variance, 61 / 18)
  close(a.post.result[1], 2 * (1 / 6) / Math.sqrt(61 / 18 + 1e-6) - .5)
  const normalizedFirst = (2 - 2 / 3) / Math.sqrt(14 / 9 + 1e-6)
  close(a.preSum[1], 1 + Math.max(0, normalizedFirst - 1))

  const b = compareNormOrder(1)
  assert.deepEqual(b.postSum, [3, 2, -.5])
  close(b.post.result[1], 2 * .5 / Math.sqrt(13 / 6 + 1e-6) - .5)
  assert.equal(b.preSum[1], 2)
})

test('zeroing only the update isolates the identity skip and the downstream normalization', () => {
  const zero = compareNormOrder(2)
  assert.deepEqual(zero.postUpdate, [0, 0, 0])
  assert.deepEqual(zero.preUpdate, [0, 0, 0])
  assert.deepEqual(zero.preSum, zero.input)
  assert.deepEqual(zero.postSum, zero.input)
  close(zero.post.result[1], 2 * (1 / 3) / Math.sqrt(14 / 9 + 1e-6) - .5)
})

test('per-feature gains and shifts leave the neighboring features unchanged', () => {
  const row = [4, 2, -.5]
  const base = normalizeRow(row, [1, 1, 1], [0, 0, 0])
  const calibrated = normalizeRow(row, [1, 2, 1], [0, -.5, 0])
  assert.deepEqual(calibrated.standardized, base.standardized)
  assert.equal(calibrated.result[0], base.result[0])
  assert.equal(calibrated.result[2], base.result[2])
  close(calibrated.result[1], 2 * base.result[1] - .5)
})

test('a detour may change its own input and must still apply the result to its parent’s saved row', () => {
  const order = nodes.get('norm-order')!
  const affine = nodes.get('norm-affine')!
  const parent = { ...visit(order.id), choice: 1, frame: 2 }
  const edge = order.needs.find(e => e.id === affine.id)!
  const trail = descend([parent], affine.id, edge.ask, edge.apply!(1), edge.choiceFor!(1))
  assert.equal(trail[1].choice, 1)
  trail[1].choice = 3
  trail[1].answer = affine.run(3).correct
  const [restored] = takeEvidenceBack(trail, nodes)
  assert.equal(restored.choice, 1)
  assert.equal(restored.frame, 2)
  assert.equal(restored.evidence[0].choice, 3)
  assert.match(restored.evidence[0].application![0], /\[3, 2, -0\.5\].*0\.179/)
  assert.match(restored.evidence[0].application![1], /\[3, 2, -0\.5\].*0\.179/)
})

