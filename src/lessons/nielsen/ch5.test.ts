// @Author: XieBaoBin

import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ch5,
  deepChain1D,
  obstaclesSimulation,
  wideJacobian2x2,
} from './ch5.ts'
import { type Figure, type Translate, type Unit } from './types.ts'

const en: Translate = (english) => english
const zh: Translate = (_english, chinese) => chinese
const CJK_RE = /[\u4e00-\u9fff]/

function assertClose(
  actual: number,
  expected: number,
  eps = 1e-6,
  label = '',
): void {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${label ? `${label}: ` : ''}expected ${actual} within ${eps} of ${expected}`,
  )
}

function assertFigureValid(fig: Figure, slug: string): void {
  if (fig.kind === 'lines') {
    assert.ok(fig.x.length > 0, `${slug}: empty x`)
    for (const s of fig.series) {
      assert.equal(
        s.values.length,
        fig.x.length,
        `${slug}: series ${s.name} mismatch`,
      )
      assert.ok(s.values.every(Number.isFinite))
    }
    if (fig.focus !== undefined) {
      assert.ok(
        fig.focus >= 0 && fig.focus < fig.x.length,
        `${slug}: focus out of range`,
      )
    }
  } else if (fig.kind === 'bars') {
    assert.equal(fig.labels.length, fig.values.length)
    assert.ok(fig.values.every(Number.isFinite))
  } else if (fig.kind === 'grid') {
    assert.ok(fig.values.length > 0)
    const cols = fig.values[0].length
    for (const row of fig.values) {
      assert.equal(row.length, cols)
      assert.ok(row.every(Number.isFinite))
    }
  } else if (fig.kind === 'table') {
    assert.ok(fig.rows.length > 0)
    for (const row of fig.rows) assert.equal(row.length, fig.head.length)
    if (fig.highlight !== undefined) {
      assert.ok(fig.highlight >= 0 && fig.highlight < fig.rows.length)
    }
  } else if (fig.kind === 'network') {
    assert.ok(fig.layers.length >= 2)
    if (fig.activeLayer !== undefined) {
      assert.ok(fig.activeLayer >= 0 && fig.activeLayer < fig.layers.length)
    }
  }
}

const ALLOWED_LATIN_IN_ZH = new Set([
  'Sigmoid',
  'sigmoid',
  'Tanh',
  'tanh',
  'ReLU',
  'Glorot',
  'Bengio',
  'LeCun',
  'Sutskever',
  'log',
  'std',
  'exp',
  'et',
  'al',
])

function assertNoEnglishProseInZh(text: string, context: string): void {
  const tokens = text.match(/[A-Za-z][A-Za-z0-9]*/g) ?? []
  for (const tok of tokens) {
    if (tok.length <= 2) continue
    if (ALLOWED_LATIN_IN_ZH.has(tok)) continue
    assert.fail(`${context}: unexpected English word "${tok}" in zh-CN text: ${text}`)
  }
}

function assertUnitStructureAndBilingual(units: Unit[]): void {
  const slugs = new Set<string>()
  for (const unit of units) {
    assert.ok(!slugs.has(unit.slug), `duplicate slug ${unit.slug}`)
    slugs.add(unit.slug)
    assert.equal(unit.chapter, 5)
    assert.ok(!CJK_RE.test(unit.title[0]))
    assert.ok(!CJK_RE.test(unit.intro[0]))
    assert.ok(!CJK_RE.test(unit.challenge[0]))
    assert.ok(!CJK_RE.test(unit.answer[0]))

    const paramSets = [
      unit.controls.map((c) => c.min),
      unit.controls.map((c) => c.initial),
      unit.controls.map((c) => c.max),
      [-500, 500, NaN],
    ]
    for (const params of paramSets) {
      const enFrames = unit.frames(params, en)
      const zhFrames = unit.frames(params, zh)
      assert.equal(enFrames.length, 4)
      assert.equal(zhFrames.length, 4)
      enFrames.forEach((f, idx) => {
        assert.ok(
          f.title.length > 0 && f.body.length > 0 && f.formula.length > 0,
        )
        assert.ok(
          !CJK_RE.test(f.title),
          `${unit.slug}#${idx} EN title CJK leak`,
        )
        assert.ok(!CJK_RE.test(f.body), `${unit.slug}#${idx} EN body CJK leak`)
        assert.ok(
          !CJK_RE.test(f.formula),
          `${unit.slug}#${idx} EN formula CJK leak`,
        )
        assertFigureValid(f.figure, `${unit.slug}#${idx}(en)`)
      })
      zhFrames.forEach((f, idx) => {
        assertNoEnglishProseInZh(f.title, `${unit.slug}#${idx}(zh.title)`)
        assertNoEnglishProseInZh(f.body, `${unit.slug}#${idx}(zh.body)`)
        assertNoEnglishProseInZh(f.formula, `${unit.slug}#${idx}(zh.formula)`)
        const fig = f.figure
        if (fig.kind === 'bars' || fig.kind === 'grid' || fig.kind === 'network') {
          assertNoEnglishProseInZh(fig.label, `${unit.slug}#${idx}(zh.fig.label)`)
        }
        if (fig.kind === 'bars') {
          fig.labels.forEach((lbl) =>
            assertNoEnglishProseInZh(lbl, `${unit.slug}#${idx}(zh.bars.lbl)`),
          )
        } else if (fig.kind === 'lines') {
          assertNoEnglishProseInZh(fig.xLabel, `${unit.slug}#${idx}(zh.xLabel)`)
          assertNoEnglishProseInZh(fig.yLabel, `${unit.slug}#${idx}(zh.yLabel)`)
          fig.series.forEach((s) =>
            assertNoEnglishProseInZh(s.name, `${unit.slug}#${idx}(zh.series)`),
          )
        } else if (fig.kind === 'table') {
          fig.head.forEach((h) =>
            assertNoEnglishProseInZh(h, `${unit.slug}#${idx}(zh.head)`),
          )
          fig.rows.forEach((row) =>
            row.forEach((cell) => {
              if (typeof cell === 'string') {
                assertNoEnglishProseInZh(cell, `${unit.slug}#${idx}(zh.cell)`)
              }
            }),
          )
        }
        assertFigureValid(f.figure, `${unit.slug}#${idx}(zh)`)
      })
    }

    const base = JSON.stringify(
      unit.frames(
        unit.controls.map((c) => c.initial),
        en,
      ),
    )
    const changed = JSON.stringify(
      unit.frames(
        unit.controls.map((c) => (c.initial === c.max ? c.min : c.max)),
        en,
      ),
    )
    assert.notEqual(base, changed, `${unit.slug} should react to controls`)
  }
}

test('ch5 covers all 4 chap5.html anchors and passes schema & bilingual invariants', () => {
  assert.equal(ch5.length, 3)
  assertUnitStructureAndBilingual(ch5)

  const expectedAnchors = [
    'the_vanishing_gradient_problem',
    "what's_causing_the_vanishing_gradient_problem_unstable_gradients_in_deep_neural_nets",
    'unstable_gradients_in_more_complex_networks',
    'other_obstacles_to_deep_learning',
  ]
  assert.deepEqual(
    ch5.flatMap((u) => u.sections),
    expectedAnchors,
  )
})

test('deepChain1D matches finite difference and reproduces vanishing, saturation, and explosion regimes', () => {
  // Check exact finite difference for dC/db1 on depth 4
  const depth = 4
  const w = 6
  const b = -3
  const eps = 1e-6
  const res = deepChain1D(depth, w, b)
  const forwardWithB1 = (deltaB1: number) => {
    let prev = 0.5
    for (let l = 0; l < depth; l += 1) {
      const z = w * prev + b + (l === 0 ? deltaB1 : 0)
      prev = 1 / (1 + Math.exp(-z))
    }
    return 0.5 * prev * prev
  }
  const fdB1 = (forwardWithB1(eps) - forwardWithB1(-eps)) / (2 * eps)
  assertClose(res.layers[0].delta, fdB1, 1e-7, 'dC/db1 finite diff')

  // Classic regimes:
  // 1) w = 1, b = 0: vanishes <= 0.25^(L-1)
  const unitW = deepChain1D(5, 1, 0)
  assert.ok(
    unitW.ratioLayer1ToLast <= 0.25 ** 4 + 1e-12,
    'w=1 vanishes exponentially',
  )

  // 2) w = 6, b = 0: bias-free large positive weight saturates and STILL vanishes
  const sat = deepChain1D(5, 6, 0)
  assert.ok(sat.ratioLayer1ToLast < 0.01, 'w=6, b=0 saturates and vanishes')

  // 3) w = 6, b = -3: bias keeps active zone around 0 so gradient explodes
  const explode = deepChain1D(5, 6, -3)
  assert.ok(
    explode.ratioLayer1ToLast > 2.0,
    'w=6, b=-3 explodes toward shallow layer',
  )
})

test('wideJacobian2x2 matches numerical d(a^L)/d(b^1)^T and separates orthogonal modes', () => {
  const depth = 4
  const scale = 2.5
  const angle = 30
  const eps = 1e-6
  const res = wideJacobian2x2(depth, scale, angle)

  const plus0 = wideJacobian2x2(depth, scale, angle, [-0.2 + eps, 0.2])
    .activations[depth]
  const minus0 = wideJacobian2x2(depth, scale, angle, [-0.2 - eps, 0.2])
    .activations[depth]
  const daLdb10 = [
    (plus0[0] - minus0[0]) / (2 * eps),
    (plus0[1] - minus0[1]) / (2 * eps),
  ]

  // J_{1}[row=0] equals d(a^L_k)/d(b^1_0) across k = 0, 1
  assertClose(res.jacobianToLayer1[0][0], daLdb10[0], 1e-6, 'J1[0][0]')
  assertClose(res.jacobianToLayer1[0][1], daLdb10[1], 1e-6, 'J1[0][1]')
  const spread = Math.max(res.anisotropyRatio, 1 / res.anisotropyRatio)
  assert.ok(spread > 1.5, 'anisotropic directions should diverge across depth')
})

test('obstaclesSimulation reflects signed-input ReLU < 1 mean slope, tanh large-scale saturation, and momentum advantage', () => {
  const sig = obstaclesSimulation('sigmoid', 1.0, 0.7)
  const relu = obstaclesSimulation('relu', 1.0, 0.7)
  const tanhSmall = obstaclesSimulation('tanh', 0.6, 0.7)
  const tanhLarge = obstaclesSimulation('tanh', 2.6, 0.7)

  assert.ok(sig.layerDerivs[3] <= 0.25 + 1e-12, 'sigmoid derivative never exceeds 0.25')
  assert.ok(
    relu.layerDerivs[3] > sig.layerDerivs[3] && relu.layerDerivs[3] < 0.9,
    'ReLU across signed inputs has mean slope ~0.5 (zeroed on negative branch) yet exceeds sigmoid',
  )
  assert.ok(
    tanhLarge.layerDerivs[3] < tanhSmall.layerDerivs[3],
    'tanh DOES saturate when init scale is pushed large',
  )
  assert.ok(
    sig.finalLossGood <= sig.finalLossPoor,
    'momentum helps over zero-momentum poor baseline',
  )
})

test('the backward pass uses the same four weights as the forward pass', () => {
  // With identical positive ReLU weights and zero momentum all four derivatives agree.
  let weight = 1
  for (let step = 0; step < 5; ++step) {
    const error = 0.9 * weight ** 4 - 0.25
    weight -= 0.04 * error * 0.9 * weight ** 3
  }
  const expected = 0.5 * (0.9 * weight ** 4 - 0.25) ** 2
  assertClose(obstaclesSimulation('relu', 1, 0).goodLossCurve[1], expected, 0.00005)
  const unchanged = ch5[0].frames([4, -2, 5], en)
  assert.match(unchanged[1].formula, /similar size/)
})
