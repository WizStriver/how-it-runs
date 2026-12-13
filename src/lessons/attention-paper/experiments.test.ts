import assert from 'node:assert/strict'
import test from 'node:test'
import { experimentNodes } from './experiments'
import { adamSteps, beamTrace, corpusBleu, learningRate, pathFrontier, spanScore } from './experimental-math'

test('the graph frontier advances along the chain or broadcasts in one hop', () => {
  assert.deepEqual([0, 1, 2].map(i => pathFrontier(0, i)), [
    {hops: 0, reachable: 1}, {hops: 1, reachable: 2}, {hops: 7, reachable: 8},
  ])
  assert.deepEqual([0, 1, 2].map(i => pathFrontier(1, i)), [
    {hops: 0, reachable: 1}, {hops: 1, reachable: 8}, {hops: 1, reachable: 8},
  ])
})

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

test('every paper experiment returns finite readings and bilingual, applicable answers', () => {
  for (const node of experimentNodes) {
    for (const [choice] of node.options.entries()) {
      const run = node.run(choice)
      assert.ok(run.frames.length >= 2, node.id)
      assert.ok(run.answers[run.correct]?.every(Boolean), node.id)
      assert.ok(run.reason.every(Boolean), node.id)
      for (const { rows } of run.frames) {
        assert.ok(rows.length > 0, node.id)
        for (const { value, magnitude } of rows) {
          assert.doesNotMatch(value, /undefined|NaN|Infinity/, node.id)
          if (magnitude !== undefined) assert.ok(magnitude >= 0 && magnitude <= 1, node.id)
        }
      }
      for (const edge of node.needs) assert.ok(edge.apply?.(choice).every(Boolean), node.id+' → '+edge.id)
    }
  }
})

test('both paper editions and their evaluation splits are distinguished', () => {
  const find = (id: string) => experimentNodes.find(node => node.id === id)!
  const testSet = find('evidence')
  assert.match(testSet.run(1).reason[0], /41\.0 − 38\.1 = 2\.9/)
  assert.match(testSet.run(2).reason[0], /41\.8 − 38\.1 = 3\.7/)
  assert.match(testSet.run(1).frames[2].detail[0], /§6\.1 prose still gives 41\.0/)
  assert.match(find('ablations').run(3).reason[0], /newstest2013/)
  assert.match(find('parsing').section, /arXiv v7/)
})

test('the displayed BLEU answers are computed for the supplied candidate and reference', () => {
  const bleu = experimentNodes.find(node => node.id === 'bleu')!
  for (const [choice, candidate] of bleu.options.entries()) {
    const { score } = corpusBleu([{candidate: candidate[0].split(' '), reference: 'the black bird flies home'.split(' ')}])
    const run = bleu.run(choice)
    assert.equal(run.answers[run.correct][0], score.toFixed(1))
  }
})

test('each Table 3 comparison explains the selected setting in both languages', () => {
  const node = experimentNodes.find(item => item.id === 'ablations')!
  const clues = [
    ['One head', '单头'], ['Each key', '每个键'], ['feed-forward', '前馈网络'],
    ['dropout', '随机丢弃'], ['label smoothing', '标签平滑'], ['each position', '每个位置'],
  ]
  assert.equal(clues.length, node.options.length)
  for (const [i, clue] of clues.entries()) {
    const detail = node.run(i).frames[1].detail
    for (const lang of [0, 1] as const) {
      assert.ok(detail[lang].includes(clue[lang]), detail[lang])
      if (i) assert.doesNotMatch(detail[lang], /one.head|单头/i)
    }
  }
})
