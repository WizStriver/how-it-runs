// @Author: XieBaoBin

import assert from 'node:assert/strict'
import test from 'node:test'
import { allNodes } from '../lessons/attention-paper/course'
import { measurementNodes } from '../lessons/attention-paper/measurement'
import {
  buildExperiment,
  defaultBudget,
  queriesFor,
} from '../lessons/vector/lessonData'
import { sameProblem } from './studyHistory'
import type { ConceptNode } from './model'
import {
  computeVecAnnRecall,
  computeVecDistance,
  computeVecDocPooling,
  computeVecEmbedLearn,
  computeVecExactVsGraph,
  computeVecSameEncoder,
  computeVecVocab,
  liveVectorQuestions,
  vectorQuestionFrame,
  vectorEdges,
  vectorNodes,
} from './vector'

const CJK_RE = /[\u4e00-\u9fff]/
const BAD_RE = /NaN|undefined|Infinity/

const EXPECTED_VEC_IDS = [
  'vec-vocab',
  'vec-doc-pooling',
  'vec-embed-learn',
  'vec-same-encoder',
  'vec-distance',
  'vec-exact-vs-graph',
  'vec-ann-recall',
] as const

const EXPECTED_EDGE_IDS = ['encoder-to-index', ...EXPECTED_VEC_IDS] as const

const availableNodes = new Map<string, ConceptNode>(
  [...allNodes, ...measurementNodes, ...vectorNodes].map((n) => [n.id, n]),
)

function assertClose(actual: number, expected: number, eps = 1e-9, label = '') {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${label}: expected ${actual} ≈ ${expected}`,
  )
}

test('export contract: 7 vec-* IDs, resolvable needs, and strict DAG acyclicity', () => {
  const actualIds = vectorNodes.map((n) => n.id)
  assert.deepEqual(actualIds, [...EXPECTED_VEC_IDS])
  assert.equal(new Set(actualIds).size, EXPECTED_VEC_IDS.length)
  assert.ok(actualIds.every((id) => id.startsWith('vec-')), 'every vector node id must start with vec-')

  for (const node of vectorNodes) {
    assert.ok(node.options.length >= 2, `${node.id}: options < 2`)
    assert.ok(node.section.trim().length > 0, `${node.id}: empty section`)
    for (const need of node.needs) {
      assert.ok(availableNodes.has(need.id), `${node.id} missing target ${need.id}`)
    }
  }

  // 3-color DFS across availableNodes verifies no cycles
  const color = new Map<string, 'visiting' | 'visited'>()
  function dfs(id: string) {
    const st = color.get(id)
    assert.notEqual(st, 'visiting', `Cycle detected at ${id}`)
    if (st === 'visited') return
    color.set(id, 'visiting')
    for (const edge of availableNodes.get(id)?.needs ?? []) {
      dfs(edge.id)
    }
    color.set(id, 'visited')
  }
  for (const id of actualIds) dfs(id)
})

test('all 7 vec-* nodes satisfy schema, reactivity, heatmaps, bilingual hygiene, and dynamic apply()', () => {
  for (const node of vectorNodes) {
    assert.ok(node.title[0] && !CJK_RE.test(node.title[0]), `${node.id} title EN invalid`)
    assert.ok(CJK_RE.test(node.title[1]), `${node.id} title ZH missing CJK`)
    assert.ok(node.intro[0] && !CJK_RE.test(node.intro[0]), `${node.id} intro EN invalid`)
    assert.ok(CJK_RE.test(node.intro[1]), `${node.id} intro ZH missing CJK`)

    const runs = node.options.map((_, i) => node.run(i))
    for (const [choiceIdx, run] of runs.entries()) {
      assert.ok(run.frames.length >= 2 && run.frames.length <= 4, `${node.id}(${choiceIdx}) frames`)
      assert.ok(run.correct >= 0 && run.correct < run.answers.length, `${node.id}(${choiceIdx}) correct out of bounds`)
      assert.ok(!BAD_RE.test(run.reason[0]) && !BAD_RE.test(run.reason[1]), `${node.id}(${choiceIdx}) bad reason token`)
      assert.ok(!CJK_RE.test(run.question[0]) && CJK_RE.test(run.question[1]), `${node.id}(${choiceIdx}) question bilingual`)
      assert.ok(!CJK_RE.test(run.reason[0]) && CJK_RE.test(run.reason[1]), `${node.id}(${choiceIdx}) reason bilingual`)

      for (const locale of [0, 1] as const) {
        assert.equal(
          new Set(run.answers.map((a) => a[locale])).size,
          run.answers.length,
          `${node.id}(${choiceIdx}) duplicate answers locale=${locale}`,
        )
        for (const ans of run.answers) {
          assert.ok(ans[locale].trim().length > 0 && !BAD_RE.test(ans[locale]), `${node.id}(${choiceIdx}) bad answer`)
        }
      }
      assert.ok(!CJK_RE.test(run.answers.map((a) => a[0]).join(' ')), `${node.id}(${choiceIdx}) answer EN CJK`)
      assert.ok(run.answers.every((a) => CJK_RE.test(a[1])), `${node.id}(${choiceIdx}) answer ZH missing CJK`)

      for (const [fIdx, frame] of run.frames.entries()) {
        assert.ok(frame.title[0] && !CJK_RE.test(frame.title[0]), `${node.id}(${choiceIdx}).f${fIdx} title EN`)
        assert.ok(CJK_RE.test(frame.title[1]), `${node.id}(${choiceIdx}).f${fIdx} title ZH`)
        assert.ok(frame.detail[0] && !CJK_RE.test(frame.detail[0]), `${node.id}(${choiceIdx}).f${fIdx} detail EN`)
        assert.ok(CJK_RE.test(frame.detail[1]), `${node.id}(${choiceIdx}).f${fIdx} detail ZH`)
        assert.ok(frame.rows.length > 0, `${node.id}(${choiceIdx}).f${fIdx} empty rows`)
        for (const r of frame.rows) {
          assert.ok(r.label[0] && !CJK_RE.test(r.label[0]), `${node.id}(${choiceIdx}).f${fIdx} row EN: ${r.label[0]}`)
          assert.ok(CJK_RE.test(r.label[1]), `${node.id}(${choiceIdx}).f${fIdx} row ZH missing CJK: ${r.label[1]}`)
          assert.ok(r.value.trim().length > 0 && !BAD_RE.test(r.value), `${node.id} bad value ${r.value}`)
          if (r.magnitude !== undefined) {
            assert.ok(r.magnitude >= 0 && r.magnitude <= 1, `${node.id} mag=${r.magnitude}`)
          }
        }
      }
    }

    assert.ok(
      runs[0].reason[0] !== runs[1].reason[0] ||
        runs[0].correct !== runs[1].correct ||
        JSON.stringify(runs[0].frames) !== JSON.stringify(runs[1].frames),
      `${node.id} did not change between choice 0 and 1`,
    )

    for (const bad of [-1, 99, Number.NaN]) {
      const clamped = node.run(bad)
      assert.ok(clamped.frames.length >= 2 && !BAD_RE.test(JSON.stringify(clamped)), `${node.id} badChoice ${bad}`)
    }

    for (const edge of node.needs) {
      assert.ok(!CJK_RE.test(edge.ask[0]) && CJK_RE.test(edge.ask[1]), `${node.id}->${edge.id} ask bilingual`)
      assert.ok(edge.apply, `${node.id}->${edge.id} missing apply()`)
      const child = availableNodes.get(edge.id)!
      const vals: [string, string][] = []
      for (const choice of node.options.keys()) {
        const preset = edge.choiceFor ? edge.choiceFor(choice) : 0
        assert.ok(
          Number.isInteger(preset) && preset >= 0 && preset < child.options.length,
          `${node.id}->${edge.id} invalid choiceFor(${choice})=${preset}`,
        )
        const applied = edge.apply(choice)
        assert.ok(applied[0].length > 20 && /\d/.test(applied[0]), `${node.id}->${edge.id} apply EN weak`)
        assert.ok(applied[1].length > 20 && /\d/.test(applied[1]), `${node.id}->${edge.id} apply ZH weak`)
        assert.ok(!BAD_RE.test(applied[0]) && !BAD_RE.test(applied[1]), `${node.id}->${edge.id} bad token`)
        assert.ok(!CJK_RE.test(applied[0]) && CJK_RE.test(applied[1]), `${node.id}->${edge.id} apply bilingual`)
        vals.push([applied[0], applied[1]])
      }
      assert.notEqual(vals[0][0], vals[1][0], `${node.id}->${edge.id} EN boilerplate`)
      assert.notEqual(vals[0][1], vals[1][1], `${node.id}->${edge.id} ZH boilerplate`)
    }
  }

  // #674 checks: dual-tower / compatible space note & overlap-counts edge on vec-ann-recall
  const sameNode = availableNodes.get('vec-same-encoder')!
  assert.ok(/compatible/i.test(sameNode.intro[0]) && /dual-tower/i.test(sameNode.intro[0]))
  assert.ok(sameNode.intro[1].includes('兼容') && sameNode.intro[1].includes('双塔'))

  const recallNode = availableNodes.get('vec-ann-recall')!
  const overlapEdge = recallNode.needs.find((n) => n.id === 'overlap-counts')!
  assert.ok(overlapEdge, 'vec-ann-recall must link to overlap-counts')
  assert.equal(overlapEdge.choiceFor!(0), 0)
  assert.equal(overlapEdge.choiceFor!(2), 2)
  assert.ok(overlapEdge.apply!(1)[0].includes('2 hits'))
  assert.ok(overlapEdge.apply!(2)[0].includes('3 hits'))
})

test('vectorEdges and liveVectorQuestions cover all 8 bridges cleanly without CJK leakage in EN', () => {
  const bridges = vectorEdges['vector-search']
  assert.ok(Array.isArray(bridges) && bridges.length === EXPECTED_EDGE_IDS.length, 'expected 8 bridges')
  assert.equal(bridges[0].id, 'encoder-to-index')
  assert.equal(bridges[0].ask[1], '向量数据库里存的向量是怎么来的？')
  const bridgeMap = new Map(bridges.map((b) => [b.id, b]))
  for (const id of EXPECTED_EDGE_IDS) {
    assert.ok(bridgeMap.has(id), `Missing vectorEdges bridge ${id}`)
  }

  for (const locale of ['en', 'zh-CN'] as const) {
    const queries = [...queriesFor(locale), locale === 'en' ? 'apple and tea' : '苹果和茶感', 'creamy']
    for (const query of queries) {
      for (const budget of [5, defaultBudget, 12]) {
        const run = buildExperiment(query, budget, locale)
        const seenIds = new Set<string>()
        // Opening encode frame prioritizes encoder-to-index and locate resolves to frame 0
        assert.equal(liveVectorQuestions(run, run.frames[0])[0].id, 'encoder-to-index')
        assert.equal(vectorQuestionFrame(run, 'encoder-to-index'), 0)
        assert.equal(vectorQuestionFrame(run, 'unknown-concept'), -1)
        const firstFrame = new Map<string, number>()
        for (const [frameIndex, frame] of run.frames.entries()) {
          const qs = liveVectorQuestions(run, frame)
          assert.ok(qs.length >= 1 && qs.length <= 3, `frame ${frame.phase} qs.length=${qs.length}`)
          for (const q of qs) {
            seenIds.add(q.id)
            if (!firstFrame.has(q.id)) firstFrame.set(q.id, frameIndex)
            assert.equal(vectorQuestionFrame(run, q.id), firstFrame.get(q.id))
            const expectedBridge = bridgeMap.get(q.id)!
            assert.ok(expectedBridge, `Unknown bridge ${q.id}`)
            assert.deepEqual(q.ask, expectedBridge.ask)
            const child = availableNodes.get(q.id)
            if (child && q.choice !== undefined) {
              assert.ok(q.choice >= 0 && q.choice < child.options.length, `bad choice ${q.choice} for ${q.id}`)
            }
            const { check } = q
            assert.ok(check.correct >= 0 && check.correct < check.answers.length, `bad correct on ${q.id}`)
            assert.ok(!CJK_RE.test(check.question[0]) && CJK_RE.test(check.question[1]), `question leak on ${q.id} (${query})`)
            assert.ok(!CJK_RE.test(check.reason[0]) && CJK_RE.test(check.reason[1]), `reason leak on ${q.id} (${query})`)
            assert.ok(!BAD_RE.test(JSON.stringify(check)), `bad token in ${q.id}`)
            assert.equal(new Set(check.answers.map((a) => a[0])).size, check.answers.length, `${q.id} dup EN answers for ${query}`)
            assert.equal(new Set(check.answers.map((a) => a[1])).size, check.answers.length, `${q.id} dup ZH answers for ${query}`)
            assert.ok(check.answers.every((a) => !CJK_RE.test(a[0]) && CJK_RE.test(a[1])), `${q.id} answer leak on ${query}`)
          }
        }
        assert.deepEqual(
          [...seenIds].sort(),
          [...EXPECTED_EDGE_IDS].sort(),
          `Single run (${locale}, "${query}", b=${budget}) missed static vectorEdges`,
        )
      }
    }
  }

  const orderedRun = buildExperiment(queriesFor('en')[1], 6, 'en')
  const phaseOrder = (phase: 'exact' | 'graph' | 'compare') =>
    liveVectorQuestions(orderedRun, orderedRun.frames.find(f => f.phase === phase)!).map(q => q.id)
  assert.deepEqual(phaseOrder('exact'), ['vec-exact-vs-graph', 'vec-distance'])
  assert.deepEqual(phaseOrder('graph'), ['vec-exact-vs-graph', 'vec-ann-recall'])
  assert.deepEqual(phaseOrder('compare'), ['vec-ann-recall', 'vec-exact-vs-graph'])

  // Condition reactivity check on live parent checks across budgets and queries
  const lowRun = buildExperiment(queriesFor('en')[0], 5, 'en')
  const fullRun = buildExperiment(queriesFor('en')[0], 12, 'en')
  const qLow = liveVectorQuestions(lowRun, lowRun.frames.at(-1)!).find((x) => x.id === 'vec-ann-recall')!
  const qFull = liveVectorQuestions(fullRun, fullRun.frames.at(-1)!).find((x) => x.id === 'vec-ann-recall')!
  assert.notEqual(qLow.check.answers[0][0], qFull.check.answers[0][0])
  assert.notEqual(qLow.check.reason[0], qFull.check.reason[0])

  // #676 check: switching UI locale (zh-CN <-> en) with a non-default custom query preserves exact sameProblem receipt identity
  for (const [zhCustom, enCustom] of [
    ['苹果和茶感', '苹果和茶感'],
    ['apple and tea', 'apple and tea'],
    ['citrus, citrus', 'citrus, citrus'],
  ]) {
    const runZh = buildExperiment(zhCustom, 5, 'zh-CN')
    const runEn = buildExperiment(enCustom, 5, 'en')
    assert.equal(runZh.frames.length, runEn.frames.length)
    for (let fIdx = 0; fIdx < runZh.frames.length; fIdx += 1) {
      const qsZh = liveVectorQuestions(runZh, runZh.frames[fIdx])
      const qsEn = liveVectorQuestions(runEn, runEn.frames[fIdx])
      assert.equal(qsZh.length, qsEn.length)
      for (let qIdx = 0; qIdx < qsZh.length; qIdx += 1) {
        assert.ok(
          sameProblem(qsZh[qIdx], qsEn[qIdx]),
          `sameProblem mismatch across locales on custom "${zhCustom}" frame ${fIdx} q ${qsZh[qIdx].id}`,
        )
      }
    }
  }

  // #676 check: vec-vocab choice 0 & 1 (no skipped words) do not falsely claim "no" was ignored
  const vocabNode = availableNodes.get('vec-vocab')!
  assert.ok(!vocabNode.run(0).reason[0].includes('"no"'))
  assert.ok(!vocabNode.run(1).reason[0].includes('"no"'))
  assert.ok(vocabNode.run(2).reason[0].includes('"no"'))
})

test('independent math verification of all 7 vec-* compute helpers and pooling heatmap', () => {
  // 1. vec-vocab: OOV & negation blind spot
  const v0 = computeVecVocab(0)
  const v1 = computeVecVocab(1)
  const v2 = computeVecVocab(2)
  assertClose(v0.point[0], (9 + 10 + 7) / 3)
  assertClose(v1.point[0], (9 + 9 + 7) / 3)
  assert.equal(v2.matchedCount, 2)
  assert.equal(v2.skippedCount, 3)
  assert.deepEqual(v2.point, [4.5, 6])

  // 2. vec-distance: Euclidean/Cosine pick G while Dot picks B due to norm
  assert.equal(computeVecDistance(0).winner.id, 'G')
  assert.equal(computeVecDistance(1).winner.id, 'G')
  assert.equal(computeVecDistance(2).winner.id, 'B')

  // 3. vec-embed-learn: positive pull decreases distance, label swap reverses winner
  const e0 = computeVecEmbedLearn(0)
  const e2 = computeVecEmbedLearn(2)
  assert.ok(e0.distB1 < e0.distB0 && e0.distC1 > e0.distC0, 'pull B must reduce d(q, B)')
  assert.ok(e2.distC1 < e2.distC0 && e2.distB1 > e2.distB0, 'swap label must reduce d(q, C)')

  // 4. vec-same-encoder: swapped axes collapse overlap to 0/3
  const se0 = computeVecSameEncoder(0)
  const se1 = computeVecSameEncoder(1)
  assert.equal(se0.overlap, 3)
  assert.equal(se0.top1.id, 'B')
  assert.equal(se1.overlap, 0)
  assert.equal(se1.top1.id, 'H')

  // 5. vec-doc-pooling (#673): mask ON [8, 1.5], mask OFF [4, 0.75], contextual [3, 6] + null heatmap
  const p0 = computeVecDocPooling(0)
  const p1 = computeVecDocPooling(1)
  const p2 = computeVecDocPooling(2)
  assert.deepEqual(p0.docVec, [8, 1.5])
  assert.equal(p0.nearest.id, 'B')
  assert.deepEqual(p1.docVec, [4, 0.75])
  assert.notEqual(p1.nearest.id, 'B')
  assert.deepEqual(p2.docVec, [3, 6])
  assert.notEqual(p2.nearest.id, 'B')

  const poolingNode = availableNodes.get('vec-doc-pooling')!
  const mapOn = poolingNode.run(0).frames[0].heatmap!
  assert.deepEqual(mapOn.cells[0], [0.5, 0.5, null, null])
  const mapOff = poolingNode.run(1).frames[0].heatmap!
  assert.deepEqual(mapOff.cells[0], [0.25, 0.25, 0.25, 0.25])

  // 6 & 7. vec-exact-vs-graph & vec-ann-recall
  for (const presetIdx of [0, 1, 2]) {
    const live = buildExperiment(queriesFor('en')[presetIdx], defaultBudget, 'en')
    const expectedOverlap = live.approx.filter((a) => live.exact.some((e) => e.id === a.id)).length
    assert.equal(computeVecExactVsGraph(presetIdx).matches, expectedOverlap)
  }

  const r8 = computeVecAnnRecall(1)
  const r12 = computeVecAnnRecall(2)
  assert.equal(r8.matches, 2)
  assert.deepEqual(r8.missed, ['D'])
  assert.deepEqual(r8.nextEdge, ['B', 'D'])
  assert.equal(r12.matches, 3)
  assert.equal(r12.recall, 1)
})

test('swapped axes and padding report the winner at the transformed query even when it stays first', () => {
  for (const [query, winnerChanges] of [['creamy', false], ['citrus', true]] as const) {
    const run = buildExperiment(query, defaultBudget, 'en')
    const mean = run.frames.find(frame => frame.phase === 'encode' && frame.mean)!
    const questions = liveVectorQuestions(run, mean)
    const space = questions.find(q => q.id === 'vec-same-encoder')!.check
    const pooling = questions.find(q => q.id === 'vec-doc-pooling')!.check
    // Reference ranking uses the plotted document points directly.
    const closest = ([x, y]: number[]) => [...run.docs].sort((a, b) =>
      Math.hypot(a.point[0] - x, a.point[1] - y) - Math.hypot(b.point[0] - x, b.point[1] - y),
    )[0]
    const [x, y] = run.queryPoint
    const swapped = closest([y, x]), padded = closest([x / 2, y / 2])
    assert.equal(swapped.id !== run.exact[0].id, winnerChanges)
    assert.equal(padded.id !== run.exact[0].id, winnerChanges)
    assert.ok(space.reason[0].includes(swapped.name))
    assert.ok(pooling.answers[pooling.correct][0].includes(padded.name))
    assert.ok(pooling.reason[0].includes(padded.name))
    if (!winnerChanges) {
      assert.match(space.reason[0], /same coffee still ranks first/)
      assert.match(space.reason[1], /第一名仍是同一款咖啡/)
      assert.match(pooling.reason[0], /remains/)
      assert.match(pooling.reason[1], /最近的咖啡仍是/)
    }
  }
})

