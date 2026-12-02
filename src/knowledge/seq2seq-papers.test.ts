import assert from 'node:assert/strict'
import test from 'node:test'
import { nextSequenceRow, seq2seqPaperNodes, traceLstm, traceSeq2seq } from './seq2seq-papers'

function near(a: number, b: number) {
  assert.ok(Math.abs(a - b) < 1e-12, `${a} vs ${b}`)
}

test('variable-length model defines total mass one across complete sequences of either source', () => {
  for (const source of ['viens vite', 'viens'] as const) {
    const visit = (prefix: string[], mass: number): number => {
      if (prefix.at(-1) === 'EOS') return mass
      const branches = nextSequenceRow(source, prefix)
      near(
        Object.values(branches).reduce((s, p) => s + p, 0),
        1,
      )
      return Object.entries(branches).reduce(
        (sum, [word, p]) => sum + visit([...prefix, word], mass * p),
        0,
      )
    }
    near(visit([], 1), 1)
    assert.throws(() => nextSequenceRow(source, ['come', 'EOS']))
  }
})
test('teacher-forced and generated prefixes select new suffix factors; EOS has a cost', () => {
  const [ref, generated, changed, short] = [0, 1, 2, 3].map(traceSeq2seq)
  assert.deepEqual(
    ref.steps.map((s) => s.factor),
    [0.45, 0.75, 0.8],
  )
  assert.deepEqual(
    changed.steps.map((s) => s.factor),
    [0.55, 0.2, 0.5],
  )
  near(ref.score, 0.27)
  near(changed.score, 0.055)
  assert.deepEqual(generated.tokens, ['hurry', 'EOS'])
  near(generated.score, 0.44)
  assert.deepEqual(short.tokens, ['come', 'EOS'])
  near(short.score, 0.6)
  for (const t of [ref, generated, changed, short]) {
    assert.equal(t.tokens.filter((w) => w === 'EOS').length, 1)
    near(
      -Math.log(t.score),
      t.steps.reduce((sum, s) => sum - Math.log(s.factor), 0),
    )
  }
})
test('separate cell and exposed output follow the three gates and feed the next tick', () => {
  const [keep, forget, write, read] = [0, 1, 2, 3].map(traceLstm)
  const base = keep.second
  near(keep.first.c, 0.6)
  near(base.c, 0.75 * 0.6 + 0.25 * Math.tanh(-Math.log(3) + 0.5 * (0.75 * Math.tanh(0.6))))
  near(base.h, 0.75 * Math.tanh(base.c))
  near(base.kept - forget.second.kept, 0.5 * 0.6)
  near(base.c - forget.second.c, 0.5 * 0.6)
  near(write.second.c - base.c, 0.5 * base.candidate)
  near(read.second.c, base.c)
  near(read.second.h, base.h / 3)
  near(read.third.c, 0.75 * base.c + 0.25 * Math.tanh(0.5 * read.second.h))
  assert.ok(read.third.c < keep.third.c)
  for (const r of [keep, forget, write, read]) {
    assert.deepEqual(r.first, keep.first)
    near(r.second.candidate, base.candidate)
  }
})
test('all presets give distinct localized answer options and numerical applications for each prerequisite', () => {
  for (const node of seq2seqPaperNodes) {
    for (const i of node.options.keys()) {
      const run = node.run(i)
      assert.ok(
        run.frames.length >= 4 &&
          run.frames.some((f) => f.rows.some((r) => r.magnitude !== undefined)),
      )
      for (const locale of [0, 1]) {
        assert.equal(new Set(run.answers.map((a) => a[locale])).size, run.answers.length)
        assert.ok(run.answers[run.correct][locale] && run.reason[locale])
        for (const edge of node.needs) assert.match(edge.apply!(i)[locale], /\d/)
      }
    }
  }
})
