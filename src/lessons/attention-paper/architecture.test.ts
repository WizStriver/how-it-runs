// @Author: XieBaoBin

import assert from 'node:assert/strict'
import test from 'node:test'
import { blueprint } from './blueprint'
import { phase } from './phase'
import { attentionProbeNode } from '../../knowledge/attention-probe'
import { normNodes } from './normalization'
import { primitiveNodes } from './primitives'
import type { PaperNode } from './types'
import {
  architectureNodes,
  computeCausalAttention,
  computeCausalAttentionMatrix,
  computeCrossAttention,
  computeCrossAttentionMatrix,
  computeFfnPostNorm,
  computeMultiHead,
  computePositionalEncoding,
  computeScalingRun,
  computeSelfAttention,
  computeSelfAttentionMatrix,
  computeWeightTying,
  SELF_TOKENS,
  TIED_VOCAB,
} from './architecture'

const CJK_RE = /[\u4e00-\u9fff]/
const BAD_TOKEN_RE = /NaN|undefined|Infinity/

const EXPECTED_IDS = [
  'architecture',
  'self-attention',
  'causal-attention',
  'cross-attention',
  'scaling',
  'multi-head',
  'positional-encoding',
  'ffn-postnorm',
  'weight-tying',
] as const

const allAvailableNodes = new Map<string, PaperNode>(
  [...architectureNodes, ...primitiveNodes, phase, blueprint, ...normNodes, attentionProbeNode].map((n) => [n.id, n]),
)

function independentSoftmax(logits: readonly number[]): number[] {
  const maxLogit = Math.max(...logits)
  const exps = logits.map((x) => Math.exp(x - maxLogit))
  const total = exps.reduce((a, b) => a + b, 0)
  return exps.map((e) => e / total)
}

function assertClose(actual: number, expected: number, eps = 1e-9, label = '') {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${label}: expected ${actual} to equal ${expected} within ${eps}`,
  )
}

test('export contract: exact node IDs, resolvable needs, and strict DAG acyclicity', () => {
  const actualIds = architectureNodes.map((n) => n.id)
  assert.deepEqual(actualIds, [...EXPECTED_IDS])
  assert.equal(new Set(actualIds).size, EXPECTED_IDS.length)
  assert.equal(architectureNodes[0].id, 'architecture')

  for (const node of architectureNodes) {
    assert.ok(node.section.trim().length > 0, `${node.id}: missing section`)
    assert.ok(node.options.length >= 2, `${node.id}: needs at least 2 options`)
    for (const need of node.needs) {
      assert.ok(
        allAvailableNodes.has(need.id),
        `${node.id} depends on unknown node "${need.id}"`,
      )
    }
  }

  // 3-color DFS across architectureNodes to verify strict DAG acyclicity
  const archMap = new Map(architectureNodes.map((n) => [n.id, n]))
  const color = new Map<string, 'visiting' | 'visited'>()
  function dfs(id: string) {
    const state = color.get(id)
    assert.notEqual(state, 'visiting', `Cycle detected at ${id}`)
    if (state === 'visited') return
    color.set(id, 'visiting')
    const node = archMap.get(id)
    if (node) {
      for (const need of node.needs) {
        if (archMap.has(need.id)) dfs(need.id)
      }
    }
    color.set(id, 'visited')
  }
  for (const id of actualIds) dfs(id)
})

test('all 9 nodes satisfy schema, reactivity, bilingual hygiene, and edge clamping', () => {
  for (const node of architectureNodes) {
    assert.ok(node.title[0] && !CJK_RE.test(node.title[0]), `${node.id} title EN invalid`)
    assert.ok(CJK_RE.test(node.title[1]), `${node.id} title ZH missing CJK`)
    assert.ok(node.intro[0] && !CJK_RE.test(node.intro[0]), `${node.id} intro EN invalid`)
    assert.ok(CJK_RE.test(node.intro[1]), `${node.id} intro ZH missing CJK`)

    const runs = node.options.map((_, i) => node.run(i))
    for (const [choiceIdx, run] of runs.entries()) {
      assert.ok(
        run.frames.length >= 2 && run.frames.length <= 4,
        `${node.id}(${choiceIdx}): frames.length=${run.frames.length}`,
      )
      assert.ok(run.correct >= 0 && run.correct < run.answers.length)
      assert.ok(!BAD_TOKEN_RE.test(run.reason[0]) && !BAD_TOKEN_RE.test(run.reason[1]))
      assert.ok(!CJK_RE.test(run.question[0]) && CJK_RE.test(run.question[1]))
      assert.ok(!CJK_RE.test(run.reason[0]) && CJK_RE.test(run.reason[1]))

      for (const locale of [0, 1] as const) {
        assert.equal(
          new Set(run.answers.map((a) => a[locale])).size,
          run.answers.length,
          `${node.id}(${choiceIdx}) duplicate answers in locale ${locale}`,
        )
        for (const ans of run.answers) {
          assert.ok(ans[locale].trim().length > 0 && !BAD_TOKEN_RE.test(ans[locale]))
        }
      }
      assert.ok(!CJK_RE.test(run.answers.map((a) => a[0]).join(' ')), `${node.id}(${choiceIdx}) answer EN CJK`)
      assert.ok(run.answers.every((a) => CJK_RE.test(a[1])), `${node.id}(${choiceIdx}) answer ZH missing CJK`)

      for (const frame of run.frames) {
        assert.ok(frame.title[0] && !CJK_RE.test(frame.title[0]))
        assert.ok(CJK_RE.test(frame.title[1]))
        assert.ok(frame.detail[0] && !CJK_RE.test(frame.detail[0]))
        assert.ok(CJK_RE.test(frame.detail[1]))
        assert.ok(frame.rows.length > 0)
        for (const r of frame.rows) {
          assert.ok(r.label[0] && !CJK_RE.test(r.label[0]))
          assert.ok(CJK_RE.test(r.label[1]))
          assert.ok(r.value.trim().length > 0 && !BAD_TOKEN_RE.test(r.value))
          if (r.magnitude !== undefined) {
            assert.ok(r.magnitude >= 0 && r.magnitude <= 1, `${node.id} magnitude=${r.magnitude}`)
          }
        }
      }
    }

    // Condition reactivity: choice 0 and choice 1 must differ visibly
    const differs =
      runs[0].reason[0] !== runs[1].reason[0] ||
      runs[0].correct !== runs[1].correct ||
      JSON.stringify(runs[0].frames) !== JSON.stringify(runs[1].frames)
    assert.ok(differs, `${node.id}: run(0) did not change for run(1)`)

    // Out-of-range / NaN inputs clamp cleanly
    for (const badChoice of [-1, 99, Number.NaN]) {
      const clampedRun = node.run(badChoice)
      assert.ok(clampedRun.frames.length >= 2 && clampedRun.frames.length <= 4)
      assert.ok(!BAD_TOKEN_RE.test(JSON.stringify(clampedRun)))
    }
  }
})

test('delivery #661 & #662: every needs edge defines valid choiceFor and dynamic apply(parentChoice)', () => {
  for (const node of architectureNodes) {
    assert.ok(node.needs.length > 0, `${node.id}: expected needs`)
    for (const edge of node.needs) {
      assert.ok(!CJK_RE.test(edge.ask[0]) && CJK_RE.test(edge.ask[1]), `${node.id}->${edge.id} ask bilingual`)
      assert.ok(edge.apply, `${node.id}->${edge.id} missing apply()`)

      const child = allAvailableNodes.get(edge.id)!
      const results: [string, string][] = []
      for (const choice of node.options.keys()) {
        const preset = edge.choiceFor ? edge.choiceFor(choice) : 0
        assert.ok(
          Number.isInteger(preset) && preset >= 0 && preset < child.options.length,
          `${node.id}->${edge.id}: invalid choiceFor(${choice}) = ${preset}`,
        )
        const applied = edge.apply(choice)
        assert.ok(applied[0].length > 20 && /\d/.test(applied[0]), `${node.id}->${edge.id} apply EN weak`)
        assert.ok(applied[1].length > 20 && /\d/.test(applied[1]), `${node.id}->${edge.id} apply ZH weak`)
        assert.ok(!BAD_TOKEN_RE.test(applied[0]) && !BAD_TOKEN_RE.test(applied[1]))
        assert.ok(!CJK_RE.test(applied[0]) && CJK_RE.test(applied[1]))
        results.push([applied[0], applied[1]])
      }

      assert.notEqual(results[0][0], results[1][0], `${node.id}->${edge.id} apply EN identical across choices`)
      assert.notEqual(results[0][1], results[1][1], `${node.id}->${edge.id} apply ZH identical across choices`)
    }
  }

  // Verify positional-encoding -> phase link & already-scaled + dim-0 question alignment (#662)
  const peNode = allAvailableNodes.get('positional-encoding')!
  const phaseEdge = peNode.needs.find((n) => n.id === 'phase')!
  assert.ok(phaseEdge)
  for (const pos of [0, 1, 2]) {
    assert.equal(phaseEdge.choiceFor!(pos), pos)
    const note = phaseEdge.apply!(pos)
    const fastSin = Math.sin(pos).toFixed(3)
    const res = computePositionalEncoding(pos)
    assert.ok(note[0].includes(fastSin.replace(/\.?0+$/, '') === '-0' ? '0' : Number(Math.sin(pos).toFixed(3)).toString()))
    assert.ok(note[0].includes(String(Number(res.combined[0].toFixed(3)))))
    const run = peNode.run(pos)
    assert.ok(run.frames[0].title[0].includes('Already-scaled'))
    assert.ok(run.frames[0].title[1].includes('已缩放'))
    assert.ok(run.question[0].includes('dim 0') && run.question[1].includes('第 0 维'))
  }

  // Verify architecture snippets explicitly label dimensions (2D / 4D)
  const archNode = allAvailableNodes.get('architecture')!
  for (const route of [0, 1, 2]) {
    const run = archNode.run(route)
    for (const frame of run.frames) {
      assert.ok(/2D|4D/.test(frame.title[0]), `architecture route ${route} frame missing EN width tag`)
      assert.ok(/2 维|4 维/.test(frame.title[1]), `architecture route ${route} frame missing ZH width tag`)
    }
  }
})

test('delivery #660: dynamic heatmaps on self, causal, cross, and architecture nodes', () => {
  // self-attention: Frame 2 dynamic 1x3 & Frame 3 full 3x3
  const selfNode = allAvailableNodes.get('self-attention')!
  const rowSignatures: string[] = []
  for (const c of [0, 1, 2]) {
    const run = selfNode.run(c)
    const expected = computeSelfAttention(c)
    const map2 = run.frames[1].heatmap!
    assert.equal(map2.rows.length, 1)
    assert.equal(map2.columns.length, 3)
    assert.equal(map2.cells.length, 1)
    for (let j = 0; j < 3; j += 1) {
      assertClose(map2.cells[0][j]!, expected.weights[j], 1e-12)
    }
    rowSignatures.push(map2.cells[0].map((v) => v!.toFixed(4)).join(','))

    const map3 = run.frames[2].heatmap!
    assert.equal(map3.rows.length, 3)
    assert.equal(map3.columns.length, 3)
    for (let r = 0; r < 3; r += 1) {
      const sum = map3.cells[r].reduce<number>((acc, v) => acc + v!, 0)
      assertClose(sum, 1, 1e-9)
    }
    assert.ok(map3.rows[c][0].startsWith('▶ '))
  }
  assert.equal(new Set(rowSignatures).size, 3)

  // causal-attention: Frame 2 dynamic 3x3 toggles upper-right null cells
  const causalNode = allAvailableNodes.get('causal-attention')!
  const maskedRun = causalNode.run(0)
  const maskedMap = maskedRun.frames[1].heatmap!
  assert.equal(maskedMap.rows.length, 3)
  assert.equal(maskedMap.columns.length, 3)
  for (let r = 0; r < 3; r += 1) {
    let rowSum = 0
    for (let c = 0; c < 3; c += 1) {
      if (c > r) {
        assert.equal(maskedMap.cells[r][c], null)
      } else {
        assert.equal(typeof maskedMap.cells[r][c], 'number')
        rowSum += maskedMap.cells[r][c]!
      }
    }
    assertClose(rowSum, 1, 1e-9)
  }
  const causalOn = computeCausalAttention(true)
  assertClose(maskedMap.cells[1][0]!, causalOn.weights[0], 1e-12)
  assertClose(maskedMap.cells[1][1]!, causalOn.weights[1], 1e-12)

  const unmaskedRun = causalNode.run(1)
  const unmaskedMap = unmaskedRun.frames[1].heatmap!
  const causalOff = computeCausalAttention(false)
  for (let r = 0; r < 3; r += 1) {
    let rowSum = 0
    for (let c = 0; c < 3; c += 1) {
      assert.notEqual(unmaskedMap.cells[r][c], null)
      rowSum += unmaskedMap.cells[r][c]!
    }
    assertClose(rowSum, 1, 1e-9)
  }
  assertClose(unmaskedMap.cells[1][2]!, causalOff.weights[2], 1e-12)
  assert.ok(unmaskedMap.cells[1][2]! > 0.5)

  // cross-attention: Frame 2 flips argmax noir -> chat; Frame 3 is 2x3
  const crossNode = allAvailableNodes.get('cross-attention')!
  const blackMap = crossNode.run(0).frames[1].heatmap!
  const catMap = crossNode.run(1).frames[1].heatmap!
  assert.equal(blackMap.cells[0].indexOf(Math.max(...(blackMap.cells[0] as number[]))), 2) // noir
  assert.equal(catMap.cells[0].indexOf(Math.max(...(catMap.cells[0] as number[]))), 1) // chat
  const crossFull = crossNode.run(0).frames[2].heatmap!
  assert.equal(crossFull.rows.length, 2)
  assert.equal(crossFull.columns.length, 3)
  for (const row of crossFull.cells) {
    assertClose(row.reduce<number>((a, b) => a + b!, 0), 1, 1e-9)
  }

  // architecture overview heatmaps
  const archNode = allAvailableNodes.get('architecture')!
  assert.equal(archNode.run(0).frames[1].heatmap!.cells[0].length, 3)
  assert.equal(archNode.run(1).frames[0].heatmap!.cells[0][1], null)
  assert.equal(archNode.run(1).frames[1].heatmap!.cells.length, 2)
})

test('independent math verification across all 8 compute helpers', () => {
  // 1. Self-attention
  const bankSelf = computeSelfAttention(0)
  const bankExpectedWeights = independentSoftmax(
    SELF_TOKENS.map((t) => {
      const q = [1.6, 0.2]
      const kMap = { bank: [0.8, 0.4], river: [1.4, -0.2], boat: [1.1, 0.6] } as const
      const k = kMap[t]
      return (q[0] * k[0] + q[1] * k[1]) / Math.SQRT2
    }),
  )
  for (let i = 0; i < 3; i += 1) assertClose(bankSelf.weights[i], bankExpectedWeights[i], 1e-12)
  assert.equal(computeSelfAttentionMatrix().length, 3)

  // 2. Causal-attention matrix & masking
  const causalMOn = computeCausalAttentionMatrix(true)
  assert.equal(causalMOn[0][0], 1)
  assert.equal(causalMOn[0][1], null)
  assert.equal(computeCausalAttention(true).weights[2], 0)
  assert.ok(computeCausalAttention(false).weights[2] > 0.5)

  // 3. Cross-attention non-monotonic winners
  assert.equal(computeCrossAttention(0).topSourceIdx, 2) // black -> noir
  assert.equal(computeCrossAttention(1).topSourceIdx, 1) // cat -> chat
  assert.equal(computeCrossAttentionMatrix().length, 2)

  // 4. Scaling saturation vs recovery
  const s64Raw = computeScalingRun(1)
  const s64Scaled = computeScalingRun(2)
  assert.ok(s64Raw.weights[0] > 0.99 && s64Raw.gradScale < 0.01)
  assert.ok(s64Scaled.weights[0] < 0.6 && s64Scaled.gradScale > 0.2)

  // 5. Multi-head 4D concat projection
  const mh0 = computeMultiHead(0)
  const mh1 = computeMultiHead(1)
  assertClose(mh0.projected[0], 0.303 * 0.8 + 0.697 * 0.2, 1e-12)
  assertClose(mh1.projected[0], 0.303 * 0.8 + 0.697 * 0.2 + 0.88 * -0.3 + 0.12 * 0.6, 1e-12)
  assertClose(mh1.projected[1], 0.303 * -0.4 + 0.697 * 0.9 + 0.88 * 0.5 + 0.12 * 0.1, 1e-12)

  // 6. Positional encoding formula
  const pe2 = computePositionalEncoding(2)
  assertClose(pe2.pe[0], Math.sin(2), 1e-12)
  assertClose(pe2.pe[1], Math.cos(2), 1e-12)
  assertClose(pe2.pe[2], Math.sin(2 / 100), 1e-12)
  assertClose(pe2.pe[3], Math.cos(2 / 100), 1e-12)
  assertClose(pe2.combined[0], 0.8 + Math.sin(2), 1e-12)

  // 7. FFN + Post-Norm (4D, non-degenerate, zero mean & unit variance)
  const ffnOn = computeFfnPostNorm(true)
  const ffnOff = computeFfnPostNorm(false)
  assert.equal(ffnOn.activeReluCount, 3)
  assert.notEqual(ffnOn.normed[0].toFixed(3), ffnOff.normed[0].toFixed(3))
  const normedMean = ffnOn.normed.reduce((a, b) => a + b, 0) / 4
  const normedVar = ffnOn.normed.reduce((a, b) => a + (b - normedMean) ** 2, 0) / 4
  assertClose(normedMean, 0, 1e-9)
  assertClose(Math.sqrt(normedVar), 1, 1e-4)

  // 8. Weight tying norm ratios & output probabilities
  const tiedScaled = computeWeightTying(true)
  const tiedUnscaled = computeWeightTying(false)
  assert.ok(tiedScaled.ratio > 1 && tiedUnscaled.ratio < 1)
  assert.equal(TIED_VOCAB[tiedScaled.probs.indexOf(Math.max(...tiedScaled.probs))], 'naps')
  assertClose(tiedScaled.probs.reduce((a, b) => a + b, 0), 1, 1e-12)
})

test('switching off the residual also removes the addition from the instructions', () => {
  const node = architectureNodes.find(item => item.id === 'ffn-postnorm')!
  const on = node.run(0).frames[1]
  const off = node.run(1).frames[1]
  assert.match(on.detail[0], /1.2 \+ 0.94 = 2.14/)
  assert.match(on.detail[1], /先相加/)
  assert.match(off.detail[0], /0.94 alone/)
  assert.match(off.detail[1], /关闭了残差/)
  assert.doesNotMatch(off.detail.join(' '), /after the addition|先相加|Post-Norm/)
  assert.deepEqual(off.rows[1].label, ['LayerNorm of FFN(x) alone', '仅前馈输出归一化后的结果'])
  assert.match(off.rows[1].value, /0\.992/)
})
