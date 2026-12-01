// @Author: XieBaoBin

import assert from 'node:assert/strict'
import test from 'node:test'
import {
  defaultPrompts,
  forward,
  probabilities,
  queryColumn,
  trainBias,
  vocab,
} from './model.ts'

function assertClose(actual: number, expected: number, eps = 1e-6, label = ''): void {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${label ? `${label}: ` : ''}expected ${actual} to be within ${eps} of ${expected}`,
  )
}

function dot(a: readonly number[], b: readonly number[]): number {
  return a.reduce((sum, val, idx) => sum + val * b[idx], 0)
}

test('vocab, defaultPrompts, and queryColumn contract and validation', () => {
  assert.deepEqual(vocab, ['the', 'cat', 'dog', 'sat', 'ran', 'home'])
  assert.deepEqual(defaultPrompts, [
    ['the', 'cat', 'sat'],
    ['the', 'dog', 'ran'],
    ['cat', 'the', 'sat'],
  ])

  assert.deepEqual(queryColumn(0), [0.5, -1, 0.5, 0])
  assert.deepEqual(queryColumn(1), [0, 1, -0.5, -0.5])
  assert.throws(() => queryColumn(-1), RangeError)
  assert.throws(() => queryColumn(2), RangeError)
  assert.throws(() => queryColumn(0.5), RangeError)

  assert.throws(() => forward([]), RangeError)
  assert.throws(() => forward(['the', 'unknown']), RangeError)
})

test('queryColumn matches q[i][0] dot product without bias', () => {
  const trace = forward(['the', 'cat', 'sat'], true)
  for (let head = 0; head < 2; head += 1) {
    const col = queryColumn(head)
    trace.input.forEach((row, pos) => {
      assertClose(dot(row, col), trace.heads[head].q[pos][0], 1e-12, `head ${head} pos ${pos}`)
    })
  }
  assertClose(trace.heads[0].q[2][0], 2.25, 1e-9, 'last token Q0[0]')
  assertClose(trace.heads[1].q[2][0], -1.5, 1e-9, 'last token Q1[0]')
})

test('forward trace shapes remain consistent across sequence lengths', () => {
  for (const tokens of [['the'], ['the', 'cat', 'sat'], ['the', 'cat', 'sat', 'home']]) {
    const n = tokens.length
    const trace = forward(tokens, true)
    assert.equal(trace.ids.length, n)
    assert.equal(trace.embeddings.length, n)
    assert.equal(trace.positions.length, n)
    assert.equal(trace.input.length, n)
    assert.equal(trace.heads.length, 2)
    for (const head of trace.heads) {
      assert.equal(head.q.length, n)
      assert.equal(head.k.length, n)
      assert.equal(head.v.length, n)
      assert.equal(head.scores.length, n)
      assert.equal(head.weights.length, n)
      assert.equal(head.output.length, n)
      for (let i = 0; i < n; i += 1) {
        assert.equal(head.q[i].length, 2)
        assert.equal(head.k[i].length, 2)
        assert.equal(head.v[i].length, 2)
        assert.equal(head.scores[i].length, n)
        assert.equal(head.weights[i].length, n)
        assert.equal(head.output[i].length, 2)
      }
    }
    for (const mat of [
      trace.embeddings,
      trace.positions,
      trace.input,
      trace.concat,
      trace.projected,
      trace.residual,
      trace.norm1,
      trace.ff,
      trace.residual2,
      trace.output,
    ]) {
      assert.equal(mat.length, n)
      mat.forEach((row) => assert.equal(row.length, 4))
    }
    assert.equal(trace.hidden.length, n)
    trace.hidden.forEach((row) => assert.equal(row.length, 6))
    assert.equal(trace.logits.length, vocab.length)
  }
})

test('causal attention preserves pre-mask scores and masks future weights', () => {
  const trace = forward(['the', 'cat', 'sat'], true)
  for (const head of trace.heads) {
    for (let i = 0; i < head.scores.length; i += 1) {
      let rowWeightSum = 0
      for (let j = 0; j < head.scores[i].length; j += 1) {
        const expectedScore = dot(head.q[i], head.k[j]) / Math.SQRT2
        assertClose(head.scores[i][j], expectedScore, 1e-12, `score[${i}][${j}]`)
        if (j > i) {
          assert.equal(head.weights[i][j], 0)
        } else {
          assert.ok(head.weights[i][j] > 0)
        }
        rowWeightSum += head.weights[i][j]
      }
      assertClose(rowWeightSum, 1, 1e-12, `weight row ${i} sum`)
    }
  }
  // Pre-mask scores contain finite non-zero future entries before masking
  assert.notEqual(trace.heads[0].scores[0][1], 0)
})

test('Post-Norm rows standardize and ReLU FFN stays non-negative and sparse', () => {
  const trace = forward(['the', 'cat', 'sat'], true)
  for (const matrix of [trace.norm1, trace.output]) {
    for (const row of matrix) {
      const mean = row.reduce((a, b) => a + b, 0) / row.length
      const variance = row.reduce((a, b) => a + (b - mean) ** 2, 0) / row.length
      assertClose(mean, 0, 1e-6, 'LayerNorm mean')
      assertClose(variance, 1, 1e-4, 'LayerNorm variance')
    }
  }

  for (const row of trace.hidden) {
    for (const val of row) {
      assert.ok(val >= 0, `expected ReLU output >= 0, got ${val}`)
    }
  }
  // Last token of "the cat sat" lights up only the "sat" slot (index 3)
  const lastHidden = trace.hidden[2]
  assert.ok(lastHidden[3] > 4)
  assert.deepEqual(
    lastHidden.map((v, idx) => (idx === 3 ? true : v === 0)),
    [true, true, true, true, true, true],
  )
})

test('interpretable attention heads and next-token predictions across prompts', () => {
  const catSat = forward(['the', 'cat', 'sat'], true)
  const dogRan = forward(['the', 'dog', 'ran'], true)
  const catFirst = forward(['cat', 'the', 'sat'], true)

  // Head 0 selects subject, Head 1 selects determiner "the"
  assert.ok(catSat.heads[0].weights[2][1] > 0.9)
  assert.ok(catSat.heads[1].weights[2][0] > 0.85)
  assert.ok(dogRan.heads[0].weights[2][1] > 0.85)
  assert.ok(dogRan.heads[1].weights[2][0] > 0.9)
  assert.ok(catFirst.heads[0].weights[2][0] > 0.9)
  assert.ok(catFirst.heads[1].weights[2][1] > 0.75)

  const probsCatSat = probabilities(catSat.logits, 1)
  const probsDogRan = probabilities(dogRan.logits, 1)
  const probsCatFirst = probabilities(catFirst.logits, 1)

  const argmax = (xs: readonly number[]) => xs.indexOf(Math.max(...xs))
  assert.equal(vocab[argmax(probsCatSat)], 'home')
  assert.equal(vocab[argmax(probsDogRan)], 'home')
  assert.equal(vocab[argmax(probsCatFirst)], 'sat')
})

test('turning off positions collapses word order only at the shared prefix final row', () => {
  const aNoPos = forward(['the', 'cat', 'sat'], false)
  const bNoPos = forward(['cat', 'the', 'sat'], false)

  for (const row of aNoPos.positions) {
    assert.deepEqual(row, [0, 0, 0, 0])
  }

  for (let d = 0; d < 4; d += 1) {
    assertClose(aNoPos.output[2][d], bNoPos.output[2][d], 1e-12, `last output[${d}]`)
  }
  for (let v = 0; v < vocab.length; v += 1) {
    assertClose(aNoPos.logits[v], bNoPos.logits[v], 1e-12, `logit[${v}]`)
  }

  // Earlier causal rows still differ because prefix length 1 vs 2 sees different tokens
  assert.ok(
    aNoPos.output[0].some((val, idx) => Math.abs(val - bNoPos.output[0][idx]) > 1e-3),
  )
  assert.ok(
    aNoPos.output[1].some((val, idx) => Math.abs(val - bNoPos.output[1][idx]) > 1e-3),
  )
})

test('probabilities handles temperature scaling, greedy T=0 ties, and validation', () => {
  const { logits } = forward(['the', 'cat', 'sat'], true)
  const cold = probabilities(logits, 0.4)
  const unit = probabilities(logits, 1.0)
  const hot = probabilities(logits, 2.0)

  for (const dist of [cold, unit, hot]) {
    assertClose(
      dist.reduce((a, b) => a + b, 0),
      1,
      1e-12,
      'probability sum',
    )
  }

  const topIdx = logits.indexOf(Math.max(...logits))
  assert.ok(cold[topIdx] > unit[topIdx] && unit[topIdx] > hot[topIdx])

  assert.deepEqual(probabilities([1, 3, 2], 0), [0, 1, 0])
  assert.deepEqual(probabilities([2, 2, 1], 0), [0.5, 0.5, 0])

  assert.throws(() => probabilities([], 1), RangeError)
  assert.throws(() => probabilities([0, NaN], 1), RangeError)
  assert.throws(() => probabilities(logits, -0.1), RangeError)
  assert.throws(() => probabilities(logits, Infinity), RangeError)
})

test('trainBias computes exact softmax cross-entropy gradient and reduces target loss', () => {
  const { logits } = forward(['the', 'cat', 'sat'], true)

  const zeroStep = trainBias(logits, 1, 0)
  assert.deepEqual(zeroStep.bias, [0, 0, 0, 0, 0, 0])
  assertClose(zeroStep.lossAfter, zeroStep.lossBefore, 1e-12)

  for (let target = 0; target < vocab.length; target += 1) {
    const step = trainBias(logits, target, 0.5)
    for (let i = 0; i < vocab.length; i += 1) {
      const expectedGrad = step.before[i] - (i === target ? 1 : 0)
      assertClose(step.gradient[i], expectedGrad, 1e-12, `grad[${i}]`)
      assertClose(step.bias[i], -0.5 * expectedGrad, 1e-12, `bias[${i}]`)
    }
    assert.ok(step.after[target] > step.before[target], `target ${target} probability increases`)
    assert.ok(step.lossAfter < step.lossBefore, `target ${target} loss decreases`)
  }

  assert.throws(() => trainBias([], 0, 0.5), RangeError)
  assert.throws(() => trainBias(logits, -1, 0.5), RangeError)
  assert.throws(() => trainBias(logits, vocab.length, 0.5), RangeError)
  assert.throws(() => trainBias(logits, 0.5, 0.5), RangeError)
  assert.throws(() => trainBias(logits, 0, -0.1), RangeError)
  assert.throws(() => trainBias(logits, 0, Infinity), RangeError)
})
