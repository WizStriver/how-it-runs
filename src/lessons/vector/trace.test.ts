import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildExperiment,
  queries,
  queriesFor,
  vocabularyFor,
  localizeQuery,
  defaultBudget,
  maxBudget,
  minBudget,
  tokenize,
} from './lessonData'
import { chapters } from './scene'

const hasCjk = (text: string) => /[\u4e00-\u9fff]/.test(text)

test('lookup, averaging and out-of-vocabulary input', () => {
  assert.deepEqual(tokenize('柑橘和柑橘'), [
    { word: '柑橘', point: [9, 2] },
    { word: '柑橘', point: [9, 2] },
  ])
  assert.deepEqual(buildExperiment('柑橘、烟熏', 8).queryPoint, [4.5, 6])
  assert.throws(() => buildExperiment('白开水', 8))
})

test('default budget misses a real neighbor and full budget recovers it', () => {
  const baseline = buildExperiment(queries[0], defaultBudget)
  assert.deepEqual(
    baseline.exact.map((r) => r.id),
    ['B', 'D', 'K'],
  )
  assert.deepEqual(
    baseline.approx.map((r) => r.id),
    ['B', 'K', 'I'],
  )
  assert.deepEqual(baseline.frames.at(-1)?.missed, ['D'])
  const full = buildExperiment(queries[0], maxBudget)
  assert.deepEqual(full.exact, full.approx)
})

test('all presets and budgets agree with independent distances, rankings and graph edges', () => {
  for (const q of [...queries, '苹果 苹果 茶感'])
    for (let budget = minBudget; budget <= maxBudget; budget++) {
      const run = buildExperiment(q, budget)
      const distances = new Map(
        run.docs.map((d) => [
          d.id,
          Math.hypot(
            run.queryPoint[0] - d.point[0],
            run.queryPoint[1] - d.point[1],
          ),
        ]),
      )
      const rank = (ids: string[]) =>
        ids
          .map((id) => ({ id, distance: distances.get(id)! }))
          .sort((a, b) => a.distance - b.distance || a.id.localeCompare(b.id))
          .slice(0, 3)
      assert.deepEqual(run.exact, rank([...distances.keys()]))
      assert.deepEqual(
        [...new Set(run.frames.map((f) => f.phase))],
        chapters.map((c) => c.id),
      )
      const trace = run.frames.filter((f) => f.phase === 'graph')
      for (const f of [
        ...trace,
        ...run.frames.filter((f) => f.phase === 'exact'),
      ]) {
        assert.deepEqual(f.best, rank(f.visited))
        assert.equal(new Set(f.visited).size, f.visited.length)
        for (const [a, b] of f.traversed ?? [])
          assert.ok(run.edges.some((e) => e.includes(a) && e.includes(b)))
      }
      assert.equal(trace.at(-1)!.visited.length, budget)
      assert.deepEqual(run.approx, trace.at(-1)!.best)
      assert.deepEqual(buildExperiment(q, budget), run)
    }
})

test('the next edge shown at a stop really is the first new discovery with one extra comparison', () => {
  for (const query of queries)
    for (let budget = minBudget; budget < maxBudget; budget++) {
      const stopped = buildExperiment(query, budget).frames.at(-2)!
      const next = buildExperiment(query, budget + 1).frames.find(
        (f) => f.phase === 'graph' && f.visited.length === budget + 1,
      )!
      assert.deepEqual(stopped.nextEdge, [next.from, next.active])
      assert.equal(stopped.frontier?.length! > 0, true)
    }
  assert.deepEqual(buildExperiment(queries[0], 8).frames.at(-1)!.nextEdge, [
    'B',
    'D',
  ])
})

test('bilingual vocabulary, cross-language tokenization and word boundaries', () => {
  assert.equal(queriesFor('en').length, 3)
  assert.equal(queriesFor('zh-CN').length, 3)
  assert.equal(vocabularyFor('en').length, 12)
  assert.equal(vocabularyFor('zh-CN').length, 12)
  assert.equal(
    vocabularyFor('en').every((term) => !hasCjk(term)),
    true,
  )

  assert.deepEqual(
    tokenize('citrus, berries, and floral notes', 'en'),
    tokenize('柑橘、莓果和花香', 'en'),
  )
  assert.deepEqual(
    tokenize('dark-chocolate, smoky, and tea notes', 'zh-CN'),
    [
      { word: '黑巧', point: [1, 9] },
      { word: '烟熏', point: [0, 10] },
      { word: '茶感', point: [5, 1] },
    ],
  )
  assert.deepEqual(tokenize('柑橘 and citrus'), [
    { word: '柑橘', point: [9, 2] },
    { word: 'citrus', point: [9, 2] },
  ])
  // English word boundaries must prevent false matches inside unrelated words.
  assert.deepEqual(tokenize('instead of steam in a minute, create walnuts'), [])
})

test('preset query mapping and custom query preservation across locales', () => {
  const zhPresets = queriesFor('zh-CN')
  const enPresets = queriesFor('en')
  for (let i = 0; i < zhPresets.length; i++) {
    assert.equal(localizeQuery(zhPresets[i], 'en'), enPresets[i])
    assert.equal(localizeQuery(enPresets[i], 'zh-CN'), zhPresets[i])
  }

  const customZh = '苹果和茶感'
  const customEn = 'apple and tea'
  assert.equal(localizeQuery(customZh, 'en'), customZh)
  assert.equal(localizeQuery(customEn, 'zh-CN'), customEn)

  const customRunOnEn = buildExperiment(customZh, defaultBudget, 'en')
  assert.equal(customRunOnEn.query, customZh)
  assert.deepEqual(customRunOnEn.terms, [
    { word: 'apple', point: [8, 4] },
    { word: 'tea', point: [5, 1] },
  ])
  assert.deepEqual(
    customRunOnEn.queryPoint,
    buildExperiment(customEn, defaultBudget, 'zh-CN').queryPoint,
  )
  assert.throws(
    () => buildExperiment('plain water', defaultBudget, 'en'),
    (err: Error) => !hasCjk(err.message) && err.message.length > 0,
  )
})

test('zh-CN and en experiments keep identical numbers, frame structure and no CJK leakage in English', () => {
  const zhPresets = queriesFor('zh-CN')
  const enPresets = queriesFor('en')
  for (let i = 0; i < zhPresets.length; i++) {
    for (let budget = minBudget; budget <= maxBudget; budget++) {
      const zhRun = buildExperiment(zhPresets[i], budget, 'zh-CN')
      const enFromZh = buildExperiment(zhPresets[i], budget, 'en')
      const enFromEn = buildExperiment(enPresets[i], budget, 'en')

      assert.deepEqual(enFromZh, enFromEn)
      assert.equal(enFromEn.query, enPresets[i])
      assert.deepEqual(enFromEn.queryPoint, zhRun.queryPoint)
      assert.deepEqual(enFromEn.exact, zhRun.exact)
      assert.deepEqual(enFromEn.approx, zhRun.approx)
      assert.equal(enFromEn.visits, zhRun.visits)
      assert.deepEqual(enFromEn.edges, zhRun.edges)
      assert.deepEqual(
        enFromEn.docs.map((d) => ({ id: d.id, point: d.point })),
        zhRun.docs.map((d) => ({ id: d.id, point: d.point })),
      )
      assert.equal(enFromEn.frames.length, zhRun.frames.length)

      assert.equal(hasCjk(enFromEn.query), false)
      assert.equal(
        enFromEn.axes.every((axis) => !hasCjk(axis)),
        true,
      )
      assert.equal(
        enFromEn.terms.every((t) => !hasCjk(t.word)),
        true,
      )
      assert.equal(
        enFromEn.docs.every((d) => !hasCjk(d.name) && !hasCjk(d.text)),
        true,
      )

      for (let f = 0; f < zhRun.frames.length; f++) {
        const zf = zhRun.frames[f]
        const ef = enFromEn.frames[f]
        assert.equal(hasCjk(ef.title), false, `CJK in English title: ${ef.title}`)
        assert.equal(
          hasCjk(ef.detail),
          false,
          `CJK in English detail: ${ef.detail}`,
        )
        assert.equal(ef.phase, zf.phase)
        assert.equal(ef.active, zf.active)
        assert.equal(ef.from, zf.from)
        assert.deepEqual(ef.mean, zf.mean)
        assert.deepEqual(ef.visited, zf.visited)
        assert.deepEqual(ef.best, zf.best)
        assert.deepEqual(ef.frontier, zf.frontier)
        assert.deepEqual(ef.nextEdge, zf.nextEdge)
        assert.deepEqual(ef.traversed, zf.traversed)
        assert.deepEqual(ef.missed, zf.missed)
        assert.equal(ef.terms?.length, zf.terms?.length)
      }
    }
  }
})
