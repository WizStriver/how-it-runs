import assert from 'node:assert/strict'
import test from 'node:test'
import { traceAnnotation } from './bidirectional'
import { graphEntries } from './metadata'
import { getConcept } from './catalog'
import {
  readingFrame,
  readingId,
  readingQuestions,
  samples,
  stopForQuestion,
  stops,
} from '../lessons/reading/route'

test('changing a neighbor changes only the corresponding coordinate of a bidirectional annotation', () => {
  const base = traceAnnotation(0),
    next = traceAnnotation(1),
    previous = traceAnnotation(2)
  assert.equal(base.middle[0], next.middle[0])
  assert.notEqual(base.middle[1], next.middle[1])
  assert.notEqual(base.middle[0], previous.middle[0])
  assert.equal(base.middle[1], previous.middle[1])
  assert.equal(base.middle[0], Math.tanh(0.2 + 0.5 * Math.tanh(1)))
  assert.equal(base.middle[1], Math.tanh(0.2 + 0.5 * Math.tanh(0.8)))
})

test('every paper-reading question resolves to its active paper, source, target step and working lab', async () => {
  const reached = new Set<string>()
  for (const [sample, pair] of samples.entries()) {
    for (let i = 0; i <= pair.target.length; i++) {
      const frame = readingFrame(sample, i)
      assert.deepEqual(frame.decoderInputs, ['BOS', ...pair.target.slice(0, i)])
      assert.equal(frame.next, i === pair.target.length ? 'EOS' : pair.target[i])
      for (const stop of stops.keys()) {
        for (const q of readingQuestions(stop, sample, i)) {
          reached.add(q.id)
          assert.ok(await getConcept(q.id))
          assert.equal(stopForQuestion(q.id), stop)
          for (const lang of [0, 1]) {
            assert.equal(new Set(q.check.answers.map((a) => a[lang])).size, q.check.answers.length)
            assert.ok(q.check.reason[lang] && q.check.question[lang])
          }
          if (q.id === 'seq2seq-chain')
            assert.equal(q.check.answers[q.check.correct][0], String(pair.target.length + 1))
          if (q.id === 'attention-mask-probe')
            assert.equal(q.check.answers[q.check.correct][0], frame.decoderInputs.join(' · '))
        }
      }
    }
  }
  assert.deepEqual([...reached].sort(), graphEntries.find(entry => entry.id === 'lesson/' + readingId)!.needs.map(edge => edge.id.slice('concept/'.length)).sort())
})
