import assert from 'node:assert/strict'
import test from 'node:test'
import { trainDigits, pixelsFor } from './digits'
import { staircase, tower } from './ch4'
import { convolve, convUpdate, edges, pooling, stroke } from './convolution'

test('learning the three glyphs reduces training loss; flipping a probe leaves training unchanged', () => {
  for (let i = 0; i < 3; i++) {
    const trained = trainDigits(80, i, 0),
      flipped = trainDigits(80, i, 3)
    assert.equal(trained.output.indexOf(Math.max(...trained.output)), i)
    assert.ok(trained.history.at(-1)! < trained.history[0] / 10)
    assert.deepEqual(flipped.history, trained.history)
    assert.equal(
      pixelsFor(i, 0).filter((x, k) => x !== flipped.pixels[k]).length,
      1,
    )
  }
})
test('the smooth constructions localize in two dimensions and approximate the target', () => {
  assert.ok(tower(0.5, 0.5, 64) > 0.99)
  assert.ok(tower(0.1, 0.5, 64) < 0.01)
  let worst = 0
  for (let i = 0; i <= 100; i++) {
    const x = i / 100
    worst = Math.max(
      worst,
      Math.abs(staircase(x, 14, 90) - (0.5 + 0.28 * Math.sin(2 * Math.PI * x))),
    )
  }
  assert.ok(worst < 0.08)
})
test('the shared filter and pool obey a hand-calculated vertical edge', () => {
  const matrix = convolve(stroke(0), edges[0])
  assert.deepEqual(matrix[0], [3, 0, -3, 0])
  assert.deepEqual(
    pooling(matrix.map((row) => row.map((x) => Math.max(x, 0)))),
    [
      [3, 0],
      [3, 0],
    ],
  )
})
test('an actual gradient step improves the chosen stroke and zero step is an identity', () => {
  for (const shape of [0, 1]) {
    const changed = convUpdate(shape, 0.2),
      fixed = convUpdate(shape, 0)
    assert.ok(changed.after.loss < changed.before.loss)
    assert.ok(changed.kernelGrad.flat(2).some((g) => Math.abs(g) > 1e-6))
    assert.deepEqual(fixed.before, fixed.after)
  }
})
