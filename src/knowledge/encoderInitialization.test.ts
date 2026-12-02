// @Author: XieBaoBin

import assert from 'node:assert/strict'
import test from 'node:test'
import { encodeText, initialTable, traceEncoder } from './encoder'
import {
  encoderInitializationNode,
  initPresets,
  reusedTrainedTable,
  seededInitSeed,
  seededInitialTable,
  traceInitialization,
} from './encoderInitialization'

test('seeded random initialization is strictly reproducible and differs from hand-filled v0', () => {
  const first = seededInitialTable(seededInitSeed)
  const second = seededInitialTable(seededInitSeed)
  assert.deepEqual(first, second)
  assert.equal(first.length, 3)
  assert.ok(first.every((row) => row.length === 2))
  assert.notDeepEqual(first, initialTable)
})

test('identical rich count [1, 0, 0] looks up different coordinates and runs traceEncoder(2, startTable)', () => {
  assert.equal(encoderInitializationNode.id, 'encoder-initialization')
  assert.strictEqual(initPresets[0].table, initialTable)

  for (const [choice, preset] of initPresets.entries()) {
    const traced = traceInitialization(choice)
    const directLookup = encodeText('rich', preset.table)
    const directEncoder = traceEncoder(2, preset.table)

    assert.deepEqual(directLookup.counts, [1, 0, 0])
    assert.deepEqual(traced.lookup.vector, directLookup.vector)
    assert.deepEqual(traced.trace, directEncoder)
    assert.ok(traced.trace.after.loss <= traced.trace.before.loss)
  }

  const handRun = traceInitialization(0)
  const randRun = traceInitialization(1)
  const reusedRun = traceInitialization(2)
  assert.notDeepEqual(handRun.lookup.vector, randRun.lookup.vector)
  // A reader can substitute the displayed scores and recover the displayed loss.
  const rows = encoderInitializationNode.run(1).frames[1].rows
  const scores = rows.map((row) => Number(row.value.split(' = ').at(-1)))
  assert.ok(Math.abs(scores[2] - Math.max(0, 0.5 - scores[0] + scores[1])) < 1e-10)
  const axes = encoderInitializationNode.run(1).frames[0].rows[1]
  assert.ok(axes.value.includes('[-0.68, 0.53]') && axes.valueZh?.includes('[-0.68, 0.53]'))
  assert.ok(randRun.trace.before.loss > 0)
  assert.equal(randRun.trace.after.loss, 0)
  assert.equal(randRun.trace.ranked[0].text, 'cocoa')

  assert.deepEqual(reusedTrainedTable, traceEncoder(2).trained)
  assert.equal(reusedRun.trace.before.loss, 0)
  assert.equal(reusedRun.trace.after.loss, 0)
  assert.ok(Math.abs(reusedRun.trace.before.positive - 0.625) < 1e-12)
  assert.ok(Math.abs(reusedRun.trace.before.negative - 0.125) < 1e-12)
  assert.deepEqual(reusedRun.trace.trained, reusedTrainedTable)
})

test('concept node frames, bilingual metadata, and checkpoint answers stay complete and consistent', () => {
  const cjk = /\p{Script=Han}/u
  assert.equal(encoderInitializationNode.options.length, initPresets.length)
  assert.ok(encoderInitializationNode.title[0] && encoderInitializationNode.title[1])
  assert.ok(encoderInitializationNode.intro[0] && encoderInitializationNode.intro[1])
  assert.doesNotMatch(encoderInitializationNode.title[0], cjk)
  assert.doesNotMatch(encoderInitializationNode.intro[0], cjk)
  assert.doesNotMatch(encoderInitializationNode.control[0], cjk)
  for (const option of encoderInitializationNode.options) assert.doesNotMatch(option[0], cjk)

  for (const choice of [0, 1, 2]) {
    const run = encoderInitializationNode.run(choice)
    assert.equal(run.frames.length, 4)
    assert.equal(run.correct, choice)
    assert.equal(run.answers.length, initPresets.length)
    for (const frame of run.frames) {
      assert.ok(frame.title[0] && frame.title[1])
      assert.ok(frame.detail[0] && frame.detail[1])
      assert.doesNotMatch(frame.title[0], cjk)
      assert.doesNotMatch(frame.detail[0], cjk)
      assert.ok(frame.rows.length > 0)
      for (const r of frame.rows) {
        assert.doesNotMatch(r.label[0], cjk)
        assert.doesNotMatch(r.value, cjk)
      }
    }
    assert.doesNotMatch(run.question[0], cjk)
    for (const ans of run.answers) assert.doesNotMatch(ans[0], cjk)
    assert.doesNotMatch(run.reason[0], cjk)
    assert.ok(run.reason[0] && run.reason[1])
  }
})
