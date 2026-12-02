// @Author: XieBaoBin

import assert from 'node:assert/strict'
import test from 'node:test'
import { ch1 } from './ch1.ts'
import {
  classes,
  evaluateDigits,
  trainDigits,
  trainDigitsModel,
} from './digits.ts'

test('trainDigits preserves clean output baseline and immutable training-loss history across all single-pixel flips', () => {
  const sharedModel = trainDigitsModel(80)
  assert.equal(trainDigitsModel(80), sharedModel, 'same epochs reuses trained weights without retraining')

  for (const label of [0, 1, 2]) {
    const model = trainDigitsModel(80)
    const clean = trainDigits(80, label, 0)
    assert.deepEqual(clean.pixels, clean.cleanPixels)
    assert.deepEqual(clean.output, clean.cleanOutput)
    assert.deepEqual(clean.hidden, clean.cleanHidden)

    for (let flip = 1; flip <= 15; flip += 1) {
      const evaluated = evaluateDigits(model, label, flip)
      const flipped = trainDigits(80, label, flip)
      assert.deepEqual(evaluated, flipped)
      assert.deepEqual(flipped.cleanPixels, clean.cleanPixels)
      assert.deepEqual(
        flipped.cleanOutput,
        clean.output,
        `clean baseline output invariant for glyph ${classes[label]} flip=${flip}`,
      )
      assert.deepEqual(
        flipped.history,
        clean.history,
        `training-loss curve immutable under test flip=${flip} for glyph ${classes[label]}`,
      )
      flipped.pixels.forEach((bit, idx) => {
        if (idx === flip - 1) assert.equal(bit, 1 - clean.pixels[idx])
        else assert.equal(bit, clean.pixels[idx])
      })
    }
  }
})

test('digits unit reserves training-loss curve and explanation for Step 4 and Predict/Check', () => {
  const unit = ch1.find((u) => u.slug === 'digits')!
  assert.ok(unit)
  const en = (s: string) => s
  const zh = (_: string, s: string) => s

  for (const frames of [
    unit.frames([0, 80, 5], en),
    unit.frames([0, 80, 5], zh),
  ]) {
    assert.equal(frames.length, 4)
    for (let i = 0; i < 3; i += 1) {
      const combined = `${frames[i].title} ${frames[i].body} ${frames[i].formula}`
      assert.doesNotMatch(
        combined,
        /training[- ]loss|mean squared cost|训练损失|平均二次代价/i,
        `step ${i + 1} must not spoil training-loss reveal`,
      )
    }
    assert.equal(frames[3].figure.kind, 'lines')
    assert.match(`${frames[3].body} ${frames[3].formula}`, /C₀/)
  }
})
