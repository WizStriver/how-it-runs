// @Author: XieBaoBin

import assert from 'node:assert/strict'
import test from 'node:test'
import { allNodes as paperNodes } from '../lessons/attention-paper/course'
import {
  ALIGNMENT_ANNOTATIONS,
  ALIGNMENT_SOURCE_TOKENS,
  ALIGNMENT_WA, ALIGNMENT_UA, ALIGNMENT_BA,
} from '../lessons/foundations/history'
import {
  alignmentPaperNodes,
  computeBahdanauCredit,
  computeLuongGlobal,
  LUONG_HS,
  LUONG_HT,
} from './alignment-papers'
import { languageNodes } from './language'
import type { PaperNode } from './types'

const CJK_RE = /[\u4e00-\u9fff]/
const BAD_RE = /NaN|undefined|Infinity/

const availableNodes = new Map<string, PaperNode>(
  [...paperNodes, ...languageNodes, ...alignmentPaperNodes].map((n) => [n.id, n]),
)

function assertClose(actual: number, expected: number, eps = 1e-6, label = '') {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${label}: expected ${actual} ≈ ${expected} (tol ${eps})`,
  )
}

test('alignmentPaperNodes contract, paper citations, and strict DAG acyclicity', () => {
  assert.deepEqual(
    alignmentPaperNodes.map((n) => n.id),
    ['bahdanau-credit', 'luong-global'],
  )

  const bNode = alignmentPaperNodes[0]
  assert.ok(/Bahdanau/.test(bNode.section) && /2015/.test(bNode.section))
  assert.ok(/ICLR 2015/.test(bNode.intro[0]) && /ICLR 2015/.test(bNode.intro[1]))

  const lNode = alignmentPaperNodes[1]
  assert.ok(/Luong/.test(lNode.section) && /2015/.test(lNode.section))
  assert.ok(/EMNLP 2015/.test(lNode.intro[0]) && /EMNLP 2015/.test(lNode.intro[1]))

  const color = new Map<string, 'visiting' | 'visited'>()
  function dfs(id: string) {
    const st = color.get(id)
    assert.notEqual(st, 'visiting', `Cycle at ${id}`)
    if (st === 'visited') return
    color.set(id, 'visiting')
    const node = availableNodes.get(id)
    assert.ok(node, `Missing dependency node ${id}`)
    for (const edge of node.needs) dfs(edge.id)
    color.set(id, 'visited')
  }
  for (const node of alignmentPaperNodes) {
    assert.ok(node.options.length >= 2)
    dfs(node.id)
  }
})

test('both nodes satisfy bilingual hygiene, heatmaps, clamping, and dynamic apply()', () => {
  for (const node of alignmentPaperNodes) {
    assert.ok(node.title[0] && !CJK_RE.test(node.title[0]), `${node.id} title EN`)
    assert.ok(CJK_RE.test(node.title[1]), `${node.id} title ZH`)
    assert.ok(node.intro[0] && !CJK_RE.test(node.intro[0]), `${node.id} intro EN`)
    assert.ok(CJK_RE.test(node.intro[1]), `${node.id} intro ZH`)

    const runs = node.options.map((_, i) => node.run(i))
    for (const [cIdx, run] of runs.entries()) {
      assert.ok(run.frames.length >= 2 && run.frames.length <= 4, `${node.id}(${cIdx}) frames`)
      assert.ok(run.correct >= 0 && run.correct < run.answers.length)
      assert.ok(!BAD_RE.test(JSON.stringify(run)), `${node.id}(${cIdx}) NaN/undefined`)
      assert.ok(!CJK_RE.test(run.question[0]) && CJK_RE.test(run.question[1]))
      assert.ok(!CJK_RE.test(run.reason[0]) && CJK_RE.test(run.reason[1]))

      for (const locale of [0, 1] as const) {
        assert.equal(
          new Set(run.answers.map((a) => a[locale])).size,
          run.answers.length,
          `${node.id}(${cIdx}) duplicate answers locale=${locale}`,
        )
        assert.ok(run.answers.every((a) => a[locale].trim().length > 0))
      }
      assert.ok(!CJK_RE.test(run.answers.map((a) => a[0]).join(' ')), `${node.id} answer EN CJK`)
      assert.ok(run.answers.every((a) => CJK_RE.test(a[1])), `${node.id} answer ZH CJK`)

      for (const frame of run.frames) {
        assert.ok(!CJK_RE.test(frame.title[0]) && CJK_RE.test(frame.title[1]))
        assert.ok(!CJK_RE.test(frame.detail[0]) && CJK_RE.test(frame.detail[1]))
        assert.ok(frame.rows.length > 0)
        for (const r of frame.rows) {
          assert.ok(!CJK_RE.test(r.label[0]) && CJK_RE.test(r.label[1]))
          assert.ok(r.value.trim().length > 0)
          if (r.magnitude !== undefined) {
            assert.ok(r.magnitude >= 0 && r.magnitude <= 1, `${node.id} mag=${r.magnitude}`)
          }
        }
        if (frame.heatmap) {
          assert.equal(frame.heatmap.cells.length, frame.heatmap.rows.length)
          for (const row of frame.heatmap.cells) {
            assert.equal(row.length, frame.heatmap.columns.length)
            assertClose(row.reduce<number>((a, b) => a + b!, 0), 1, 1e-6, `${node.id} heatmap sum`)
          }
        }
      }
    }

    assert.notDeepEqual(runs[0].frames, runs[1].frames)

    for (const bad of [-1, 99, Number.NaN]) {
      const clamped = node.run(bad)
      assert.ok(clamped.frames.length >= 2 && !BAD_RE.test(JSON.stringify(clamped)))
    }

    for (const edge of node.needs) {
      assert.ok(!CJK_RE.test(edge.ask[0]) && CJK_RE.test(edge.ask[1]))
      assert.ok(edge.apply, `${node.id}->${edge.id} missing apply()`)
      const target = availableNodes.get(edge.id)!
      const outputs: [string, string][] = []
      for (const c of node.options.keys()) {
        const preset = edge.choiceFor ? edge.choiceFor(c) : 0
        assert.ok(
          Number.isInteger(preset) && preset >= 0 && preset < target.options.length,
          `${node.id}->${edge.id} bad choiceFor(${c})=${preset}`,
        )
        const applied = edge.apply(c)
        assert.ok(applied[0].length > 20 && /\d/.test(applied[0]))
        assert.ok(applied[1].length > 20 && /\d/.test(applied[1]))
        assert.ok(!BAD_RE.test(applied[0]) && !BAD_RE.test(applied[1]))
        assert.ok(!CJK_RE.test(applied[0]) && CJK_RE.test(applied[1]))
        outputs.push([applied[0], applied[1]])
      }
      assert.notEqual(outputs[0][0], outputs[1][0], `${node.id}->${edge.id} EN boilerplate`)
      assert.notEqual(outputs[0][1], outputs[1][1], `${node.id}->${edge.id} ZH boilerplate`)
    }
  }
})

test('independent math & finite-difference gradient check for bahdanau-credit and luong-global', () => {
  // 1. Bahdanau exact analytic gradient vs numerical central difference at v_a = 0
  const eps = 1e-5
  const softmaxInd = (xs: number[]) => {
    const m = Math.max(...xs)
    const exps = xs.map((x) => Math.exp(x - m))
    const tot = exps.reduce((a, b) => a + b, 0)
    return exps.map((e) => e / tot)
  }
  const readoutW = [
    [1.0, -1.0],
    [-1.0, 1.0],
    [-1.2, -1.2],
  ]

  for (const c of [0, 1, 2]) {
    const r = computeBahdanauCredit(c)
    // Untrained v_a = 0 always starts uniform
    for (const w of r.before.weights) assertClose(w, 1 / 3, 1e-12)

    const additive = ALIGNMENT_ANNOTATIONS.map(h => ALIGNMENT_WA.reduce((sum,w,k) => {
      const u = ALIGNMENT_UA[k]
      return sum + Math.tanh(w[0]*r.sPrev[0] + w[1]*r.sPrev[1] + u[0]*h[0] + u[1]*h[1] + ALIGNMENT_BA[k])
    },0))
    additive.forEach((value,i) => assertClose(r.features[i],value,1e-12))
    const lossAt = (va: number) => {
      const weights = softmaxInd(additive.map((u) => va * u))
      const ctx = [
        weights.reduce((s, w, i) => s + w * ALIGNMENT_ANNOTATIONS[i][0], 0),
        weights.reduce((s, w, i) => s + w * ALIGNMENT_ANNOTATIONS[i][1], 0),
      ]
      const probs = softmaxInd(readoutW.map((row) => row[0] * ctx[0] + row[1] * ctx[1]))
      return -Math.log(probs[r.cond.targetIdx])
    }
    const fdGrad = (lossAt(eps) - lossAt(-eps)) / (2 * eps)
    assertClose(r.gradVa, fdGrad, 1e-6, `bahdanau fdGrad choice=${c}`)
    assert.ok(r.after.loss < r.before.loss, `bahdanau choice=${c} must drop target loss`)
  }

  // Condition 0 ("black" + s1) lifts v_a > 0 and peaks on "noir";
  // Condition 1 ("cat" + s2) lifts v_a > 0 and peaks on "chat";
  // Condition 2 ("black" + mismatched s2) flips v_a < 0 yet still moves weight to "noir"!
  const b0 = computeBahdanauCredit(0)
  const b1 = computeBahdanauCredit(1)
  const b2 = computeBahdanauCredit(2)
  assert.ok(b0.va1 > 0 && ALIGNMENT_SOURCE_TOKENS[b0.topAfterIdx] === 'noir')
  assert.ok(b1.va1 > 0 && ALIGNMENT_SOURCE_TOKENS[b1.topAfterIdx] === 'chat')
  assert.ok(b2.va1 < 0 && ALIGNMENT_SOURCE_TOKENS[b2.topAfterIdx] === 'noir')

  // 2. Luong global: fixed identical h_t & h̄_s diverge cleanly across dot / general / concat
  const lDot = computeLuongGlobal(0)
  const lGen = computeLuongGlobal(1)
  const lCat = computeLuongGlobal(2)
  assert.deepEqual(lDot.ht, LUONG_HT)
  assert.deepEqual(lGen.ht, LUONG_HT)
  assert.deepEqual(lCat.ht, LUONG_HT)

  // dot misaligns to "le" while general uses bilinear W_a to recover "noir"
  assert.equal(lDot.topSource, 'le')
  assertClose(lDot.scores[0], LUONG_HT[0] * LUONG_HS[0][0] + LUONG_HT[1] * LUONG_HS[0][1], 1e-12)
  assert.equal(lGen.topSource, 'noir')
  assertClose(lGen.weights.reduce((a, b) => a + b, 0), 1, 1e-12)
  assert.ok(lGen.weights[2] > 0.7)
  const global = alignmentPaperNodes.find(node => node.id === 'luong-global')!
  assert.deepEqual(global.run(1).frames[1].heatmap?.cells, [lDot.weights, lGen.weights, computeLuongGlobal(2).weights])
})
