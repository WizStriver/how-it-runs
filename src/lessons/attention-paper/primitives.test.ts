import assert from 'node:assert/strict'
import test from 'node:test'
import { primitiveNodes } from './primitives'

function lab(id: string, choice: number) {
  const node = primitiveNodes.find(node => node.id === id)
  assert.ok(node, id)
  return node.run(choice)
}

function answer(id: string, choice: number) {
  const run = lab(id, choice)
  return run.answers[run.correct][0]
}

test('pairs, vocabulary addresses, and learned table entries can change independently', () => {
  assert.deepEqual([0, 1, 2].map(i => answer('vector', i)), ['[2, 2]', '[1, 3]', '[1, 2]'])
  const reads = [0, 1, 2].map(i => lab('lookup', i).frames.at(-1)!.rows.map(r => r.value))
  assert.deepEqual(reads, [
    ['cat → 0', '[2, 1]'], ['ran → 1', '[1, 2]'], ['cat → 0', '[2.5, 1]'],
  ])
  assert.deepEqual(reads.map(r => r[1]), [0, 1, 2].map(i => answer('lookup', i)))
})

test('the products feed the softmax shares, which mix both coordinates of the same two values', () => {
  const expected = [
    { scores: [5, 4], winner: 'Card A', share: 1 / (1 + Math.exp(-1)), value: '[5.85, 3.08]' },
    { scores: [4, 5], winner: 'Card B', share: 1 / (1 + Math.exp(1)), value: '[2.15, 4.92]' },
    { scores: [3, 3], winner: 'Both tie', share: 0.5, value: '[4, 4]' },
  ]
  for (const [choice, event] of expected.entries()) {
    assert.deepEqual(lab('dot', choice).frames.at(-1)!.rows.map(r => Number(r.value)), event.scores)
    assert.equal(answer('dot', choice), event.winner)
    const softmax = lab('probability', choice)
    assert.equal(softmax.frames[0].rows[0].value, '[' + event.scores.join(', ') + ']')
    const weights = softmax.frames.at(-1)!.rows.map(r => r.magnitude!)
    assert.ok(Math.abs(weights[0] - event.share) < 1e-12)
    assert.ok(Math.abs(weights[0] + weights[1] - 1) < 1e-12)
    assert.equal(Number(answer('probability', choice)), Number(event.share.toFixed(2)))
    assert.deepEqual(lab('mix', choice).frames[0].rows.map(r => r.magnitude), weights)
    assert.equal(answer('mix', choice), event.value)
  }
})

test('the manual calculations include zero variance, a sign reversal, and nonzero affine biases', () => {
  assert.deepEqual([0, 1, 2].map(i => answer('share', i)), ['0.75', '0.25', '0.5'])
  assert.deepEqual([0, 1, 2].map(i => answer('affine', i)), ['[2, 5]', '[2, 3]', '[1, 3]'])
  assert.deepEqual([0, 1, 2].map(i => answer('spread', i)), ['[-1, 1]', '[1, -1]', '[0, 0]'])
  assert.equal(lab('spread', 2).frames[1].rows[1].value, '0')
  assert.ok(lab('spread', 2).frames.at(-1)!.rows[0].value.includes('0.00316'))
})

test('every available setting renders bilingual steps and distinct answers', () => {
  for (const node of primitiveNodes) {
    for (const choice of node.options.keys()) {
      const run = node.run(choice)
      assert.ok(run.reason.every(Boolean))
      for (const locale of [0, 1]) {
        assert.equal(new Set(run.answers.map(a => a[locale])).size, run.answers.length)
        assert.ok(run.question[locale] && run.reason[locale] && run.answers[run.correct][locale])
      }
      for (const frame of run.frames) {
        assert.ok(frame.title.every(Boolean) && frame.detail.every(Boolean) && frame.rows.length)
        for (const r of frame.rows) {
          assert.ok(r.label.every(Boolean) && r.value && !/NaN|undefined|Infinity/.test(r.value))
          if (r.magnitude !== undefined) assert.ok(r.magnitude >= 0 && r.magnitude <= 1)
        }
      }
    }
  }
})

test('taking a prerequisite result back applies the rule to the active parent input', () => {
  const index = new Map(primitiveNodes.map(node => [node.id, node]))
  for (const node of primitiveNodes) {
    for (const edge of node.needs) {
      const child = index.get(edge.id)!
      assert.ok(child && edge.apply)
      for (const choice of node.options.keys()) {
        const preset = edge.choiceFor?.(choice) ?? 0
        assert.ok(child.options[preset])
        assert.ok(edge.apply(choice).every(answer => answer.length > 20 && /\d/.test(answer)))
      }
    }
  }
  const mix = index.get('mix')!.needs[0]
  for (const [choice, scores] of ['[5, 4]', '[4, 5]', '[3, 3]'].entries()) {
    const child = lab(mix.id, mix.choiceFor!(choice))
    assert.equal(child.frames[0].rows[0].value, scores)
    const receipt = mix.apply!(choice)
    for (const text of receipt) {
      assert.ok(text.includes(scores))
      for (const w of child.frames.at(-1)!.rows) {
        assert.ok(text.includes(String(Number(w.magnitude!.toFixed(2)))))
      }
    }
  }
})

