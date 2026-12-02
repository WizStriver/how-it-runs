import assert from 'node:assert/strict'
import test from 'node:test'
import { adamSteps, beamTrace, corpusBleu, learningRate, spanScore } from './experimental-math'

test('warmup increases linearly and inverse-square-root decay halves at four times the peak step', () => {
  assert.ok(Math.abs(learningRate(2000) * 2 - learningRate(4000)) < 1e-15)
  assert.ok(Math.abs(learningRate(16000) * 2 - learningRate(4000)) < 1e-15)
})

test('Adam uses bias-corrected moments, with a different second update after a reversal', () => {
  const [first, second] = adamSteps([1, -1], 0.1)
  assert.ok(Math.abs(first.weight + 0.1) < 1e-8)
  assert.ok(Math.abs(second.mean + 1 / 19) < 1e-12)
  assert.ok(Math.abs(second.square - 1) < 1e-12)
  assert.ok(second.weight < 0 && second.weight > first.weight)
})

test('beam width changes the winning complete path', () => {
  assert.deepEqual(beamTrace(1).winner, { text: 'he runs', chance: 0.306 })
  assert.deepEqual(beamTrace(2).winner, { text: 'it runs', chance: 0.38 })
})

test('BLEU clips per reference sentence and penalizes an otherwise exact short candidate', () => {
  const reference = 'the black bird flies home'.split(' ')
  const clipped = corpusBleu([{ candidate: 'the black bird flies flies'.split(' '), reference }])
  assert.deepEqual(clipped.matches, [4, 3, 2, 1])
  assert.equal(clipped.bp, 1)
  const short = corpusBleu([{ candidate: reference.slice(0, 4), reference }])
  assert.ok(Math.abs(short.score - 100 * Math.exp(-0.25)) < 1e-10)
  assert.equal(corpusBleu([{ candidate: reference, reference }]).score, 100)
  assert.equal(corpusBleu([{ candidate: ['bird'], reference }]).score, 0)
  assert.equal(corpusBleu([
    { candidate: [], reference },
    { candidate: reference, reference: [] },
  ]).score, 0)
})

test('bracket scoring requires both the label and the boundaries', () => {
  const actual = spanScore(['NP:1-2', 'ADJP:3-4', 'NP:4-4'], ['NP:1-2', 'VP:3-4'])
  assert.equal(actual.precision, 1 / 3)
  assert.equal(actual.recall, 1 / 2)
  assert.equal(actual.f1, 2 / 5)
})
