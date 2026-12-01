// @Author: XieBaoBin

import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DEFAULT_B2,
  DEFAULT_B3,
  DEFAULT_W2,
  DEFAULT_W3,
  MINI_BATCH_POOL,
  backprop221,
  ch2,
  minibatchStep221,
  paramCountForMLP,
  pathSensitivityW211,
  type Mat2x2,
  type Vec2,
} from './ch2.ts'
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
    assert.ok(fig.x.length > 0, `${slug}: lines x must be non-empty`)
    for (const s of fig.series) {
      assert.equal(
        s.values.length,
        fig.x.length,
        `${slug}: series ${s.name} length mismatch`,
      )
      assert.ok(
        s.values.every(Number.isFinite),
        `${slug}: series ${s.name} contains non-finite value`,
      )
    }
    if (fig.focus !== undefined) {
      assert.ok(
        fig.focus >= 0 && fig.focus < fig.x.length,
        `${slug}: focus out of range`,
      )
    }
  } else if (fig.kind === 'bars') {
    assert.equal(
      fig.labels.length,
      fig.values.length,
      `${slug}: bars length mismatch`,
    )
    assert.ok(
      fig.values.every(Number.isFinite),
      `${slug}: bars contains non-finite value`,
    )
  } else if (fig.kind === 'grid') {
    assert.ok(fig.values.length > 0, `${slug}: grid empty`)
    const cols = fig.values[0].length
    for (const row of fig.values) {
      assert.equal(row.length, cols, `${slug}: ragged grid`)
      assert.ok(row.every(Number.isFinite), `${slug}: non-finite grid entry`)
    }
  } else if (fig.kind === 'table') {
    assert.ok(fig.rows.length > 0, `${slug}: empty table`)
    for (const row of fig.rows) {
      assert.equal(
        row.length,
        fig.head.length,
        `${slug}: table row width mismatch`,
      )
    }
    if (fig.highlight !== undefined) {
      assert.ok(
        fig.highlight >= 0 && fig.highlight < fig.rows.length,
        `${slug}: highlight out of range`,
      )
    }
  } else if (fig.kind === 'network') {
    assert.ok(fig.layers.length >= 2, `${slug}: network needs >= 2 layers`)
    if (fig.weights) {
      assert.equal(
        fig.weights.length,
        fig.layers.length - 1,
        `${slug}: weights layer count mismatch`,
      )
      fig.weights.forEach((mat, l) => {
        assert.equal(
          mat.length,
          fig.layers[l + 1].length,
          `${slug}: weight targets mismatch`,
        )
        for (const row of mat) {
          assert.equal(
            row.length,
            fig.layers[l].length,
            `${slug}: weight sources mismatch`,
          )
        }
      })
    }
    if (fig.activeLayer !== undefined) {
      assert.ok(
        fig.activeLayer >= 0 && fig.activeLayer < fig.layers.length,
        `${slug}: activeLayer out of range`,
      )
    }
  }
}

const ALLOWED_LATIN_IN_ZH = new Set([
  'BP',
  'BP1',
  'BP2',
  'BP3',
  'BP4',
  'SGD',
  'FD',
  'BLAS',
  'Hadamard',
  'Sigmoid',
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
  const seenSlugs = new Set<string>()
  for (const unit of units) {
    assert.ok(!seenSlugs.has(unit.slug), `duplicate slug ${unit.slug}`)
    seenSlugs.add(unit.slug)
    assert.equal(unit.chapter, 2)
    assert.ok(unit.sections.length > 0, `${unit.slug}: empty sections`)
    assert.ok(!CJK_RE.test(unit.title[0]), `${unit.slug}: CJK in EN title`)
    assert.ok(!CJK_RE.test(unit.intro[0]), `${unit.slug}: CJK in EN intro`)
    assert.ok(
      !CJK_RE.test(unit.challenge[0]),
      `${unit.slug}: CJK in EN challenge`,
    )
    assert.ok(!CJK_RE.test(unit.answer[0]), `${unit.slug}: CJK in EN answer`)

    const paramSets = [
      unit.controls.map((c) => c.min),
      unit.controls.map((c) => c.initial),
      unit.controls.map((c) => c.max),
      [-999, 999, NaN],
    ]
    for (const params of paramSets) {
      const enFrames = unit.frames(params, en)
      const zhFrames = unit.frames(params, zh)
      assert.equal(enFrames.length, 4, `${unit.slug}: expected 4 frames`)
      assert.equal(zhFrames.length, 4, `${unit.slug}: expected 4 zh frames`)
      enFrames.forEach((f, idx) => {
        assert.ok(
          f.title.length > 0 && f.body.length > 0 && f.formula.length > 0,
        )
        assert.ok(
          !CJK_RE.test(f.title),
          `${unit.slug} frame ${idx}: CJK leaked into EN title`,
        )
        assert.ok(
          !CJK_RE.test(f.body),
          `${unit.slug} frame ${idx}: CJK leaked into EN body`,
        )
        assert.ok(
          !CJK_RE.test(f.formula),
          `${unit.slug} frame ${idx}: CJK leaked into EN formula`,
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
    assert.notEqual(
      base,
      changed,
      `${unit.slug}: frames did not react to parameter changes`,
    )
  }
}

test('ch2 units cover all 9 chap2.html anchors and satisfy schema & bilingual invariants', () => {
  assert.equal(ch2.length, 4)
  assertUnitStructureAndBilingual(ch2)

  const expectedAnchors = [
    'warm_up_a_fast_matrix-based_approach_to_computing_the_output\n_from_a_neural_network',
    'the_two_assumptions_we_need_about_the_cost_function',
    'the_hadamard_product_$s_\\odot_t$',
    'the_four_fundamental_equations_behind_backpropagation',
    'proof_of_the_four_fundamental_equations_(optional)',
    'the_backpropagation_algorithm',
    'the_code_for_backpropagation',
    'in_what_sense_is_backpropagation_a_fast_algorithm',
    'backpropagation_the_big_picture',
  ]
  const covered = ch2.flatMap((u) => u.sections)
  assert.deepEqual(covered, expectedAnchors)
})

test('backprop221 BP1-BP4 match central finite differences across weights and biases', () => {
  const eps = 1e-6
  const x1 = 1.0
  const x2 = 0.4
  const y = 0.9
  const w2: Mat2x2 = DEFAULT_W2
  const b2: Vec2 = DEFAULT_B2
  const w3: Vec2 = DEFAULT_W3
  const b3 = 0.25

  const bp = backprop221(x1, x2, y, w2, b2, w3, b3)

  const fdB3 =
    (backprop221(x1, x2, y, w2, b2, w3, b3 + eps).cost -
      backprop221(x1, x2, y, w2, b2, w3, b3 - eps).cost) /
    (2 * eps)
  assertClose(bp.gradB3, fdB3, 1e-7, 'dC/db3')

  for (let i = 0; i < 2; i += 1) {
    const w3Plus: Vec2 = [
      i === 0 ? w3[0] + eps : w3[0],
      i === 1 ? w3[1] + eps : w3[1],
    ]
    const w3Minus: Vec2 = [
      i === 0 ? w3[0] - eps : w3[0],
      i === 1 ? w3[1] - eps : w3[1],
    ]
    const fdW3 =
      (backprop221(x1, x2, y, w2, b2, w3Plus, b3).cost -
        backprop221(x1, x2, y, w2, b2, w3Minus, b3).cost) /
      (2 * eps)
    assertClose(bp.gradW3[i], fdW3, 1e-7, `dC/dw3[${i}]`)

    const b2Plus: Vec2 = [
      i === 0 ? b2[0] + eps : b2[0],
      i === 1 ? b2[1] + eps : b2[1],
    ]
    const b2Minus: Vec2 = [
      i === 0 ? b2[0] - eps : b2[0],
      i === 1 ? b2[1] - eps : b2[1],
    ]
    const fdB2 =
      (backprop221(x1, x2, y, w2, b2Plus, w3, b3).cost -
        backprop221(x1, x2, y, w2, b2Minus, w3, b3).cost) /
      (2 * eps)
    assertClose(bp.gradB2[i], fdB2, 1e-7, `dC/db2[${i}]`)

    for (let j = 0; j < 2; j += 1) {
      const w2Plus: Mat2x2 = [
        [
          w2[0][0] + (i === 0 && j === 0 ? eps : 0),
          w2[0][1] + (i === 0 && j === 1 ? eps : 0),
        ],
        [
          w2[1][0] + (i === 1 && j === 0 ? eps : 0),
          w2[1][1] + (i === 1 && j === 1 ? eps : 0),
        ],
      ]
      const w2Minus: Mat2x2 = [
        [
          w2[0][0] - (i === 0 && j === 0 ? eps : 0),
          w2[0][1] - (i === 0 && j === 1 ? eps : 0),
        ],
        [
          w2[1][0] - (i === 1 && j === 0 ? eps : 0),
          w2[1][1] - (i === 1 && j === 1 ? eps : 0),
        ],
      ]
      const fdW2 =
        (backprop221(x1, x2, y, w2Plus, b2, w3, b3).cost -
          backprop221(x1, x2, y, w2Minus, b2, w3, b3).cost) /
        (2 * eps)
      assertClose(bp.gradW2[i][j], fdW2, 1e-7, `dC/dw2[${i}][${j}]`)
    }
  }
})

test('minibatchStep221 averages gradients accurately and reduces mini-batch cost', () => {
  const samples = MINI_BATCH_POOL.slice(0, 4)
  const step = minibatchStep221(
    samples,
    DEFAULT_W2,
    DEFAULT_B2,
    DEFAULT_W3,
    DEFAULT_B3,
    0.8,
  )

  const expectedGradW211 =
    step.perSample.reduce((sum, s) => sum + s.gradW2[0][0], 0) / samples.length
  assertClose(step.avgGradW2[0][0], expectedGradW211, 1e-12, 'mean grad w211')
  assert.ok(
    step.afterCost < step.beforeCost,
    'mini-batch SGD step should decrease cost',
  )
})

test('pathSensitivityW211 matches BP4 and MLP speedup grows with width and depth', () => {
  const bp = backprop221(
    1.0,
    0.4,
    0.9,
    DEFAULT_W2,
    DEFAULT_B2,
    DEFAULT_W3,
    DEFAULT_B3,
  )
  const path = pathSensitivityW211(
    1.0,
    0.4,
    0.9,
    DEFAULT_W2,
    DEFAULT_B2,
    DEFAULT_W3,
    DEFAULT_B3,
  )
  assertClose(path.totalGrad, bp.gradW2[0][0], 1e-12, 'path-sum vs BP4')

  assert.ok(paramCountForMLP(4, 16, 2, 2) > paramCountForMLP(4, 8, 2, 2))
  assert.ok(paramCountForMLP(4, 16, 3, 2) > paramCountForMLP(4, 16, 2, 2))
})
