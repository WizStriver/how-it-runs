// @Author: XieBaoBin

import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ch3,
  dropoutEnsembleAnalysis,
  fitPolyRegularized,
  ravineOptimizationCompare,
  sigmoidTanhEquivalence,
  singleNeuronTrainingComparison,
  softmaxProbs,
  weightInitSimulation,
} from './ch3.ts'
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
      assert.ok(
        s.values.every(Number.isFinite),
        `${slug}: non-finite in ${s.name}`,
      )
    }
    if (fig.focus !== undefined) {
      assert.ok(
        fig.focus >= 0 && fig.focus < fig.x.length,
        `${slug}: focus out of range`,
      )
    }
  } else if (fig.kind === 'bars') {
    assert.equal(fig.labels.length, fig.values.length, `${slug}: bars mismatch`)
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
    if (fig.weights) {
      assert.equal(fig.weights.length, fig.layers.length - 1)
    }
    if (fig.activeLayer !== undefined) {
      assert.ok(fig.activeLayer >= 0 && fig.activeLayer < fig.layers.length)
    }
  }
}

function assertUnitStructureAndBilingual(units: Unit[]): void {
  const slugs = new Set<string>()
  for (const unit of units) {
    assert.ok(!slugs.has(unit.slug), `duplicate slug ${unit.slug}`)
    slugs.add(unit.slug)
    assert.equal(unit.chapter, 3)
    assert.ok(!CJK_RE.test(unit.title[0]))
    assert.ok(!CJK_RE.test(unit.intro[0]))
    assert.ok(!CJK_RE.test(unit.challenge[0]))
    assert.ok(!CJK_RE.test(unit.answer[0]))

    const paramSets = [
      unit.controls.map((c) => c.min),
      unit.controls.map((c) => c.initial),
      unit.controls.map((c) => c.max),
      [-100, 999, NaN],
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
      zhFrames.forEach((f, idx) =>
        assertFigureValid(f.figure, `${unit.slug}#${idx}(zh)`),
      )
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

test('ch3 covers all 16 chap3.html anchors and passes schema & bilingual invariants', () => {
  assert.equal(ch3.length, 6)
  assertUnitStructureAndBilingual(ch3)

  const expectedAnchors = [
    'the_cross-entropy_cost_function',
    'introducing_the_cross-entropy_cost_function',
    'using_the_cross-entropy_to_classify_mnist_digits',
    'what_does_the_cross-entropy_mean_where_does_it_come_from',
    'softmax',
    'overfitting_and_regularization',
    'regularization',
    'why_does_regularization_help_reduce_overfitting',
    'other_techniques_for_regularization',
    'weight_initialization',
    'handwriting_recognition_revisited_the_code',
    "how_to_choose_a_neural_network's_hyper-parameters",
    'other_techniques',
    'variations_on_stochastic_gradient_descent',
    'other_models_of_artificial_neuron',
    'on_stories_in_neural_networks',
  ]
  assert.deepEqual(
    ch3.flatMap((u) => u.sections),
    expectedAnchors,
  )
})

test('cross-entropy eliminates saturation slowdown and softmax sums to 1', () => {
  const cmp = singleNeuronTrainingComparison(3.5, 0.15, 60)
  assert.ok(
    cmp.ceGrad0 > cmp.quadGrad0 * 10,
    'CE initial gradient should vastly exceed quadratic',
  )
  assert.ok(
    cmp.ceOutputs[6] < cmp.quadOutputs[6] * 0.2,
    'CE output converges much closer to 0',
  )

  const p = softmaxProbs([2.5, 0.5, -1.0])
  assertClose(p[0] + p[1] + p[2], 1, 1e-12, 'softmax sum')
  assert.ok(p[0] > p[1] && p[1] > p[2])
})

test('L2 shrinks norm and reduces overfitting while L1 introduces exact zeros', () => {
  const unreg = fitPolyRegularized('none', 0, 0.25)
  const l2 = fitPolyRegularized('l2', 0.25, 0.25)
  const l1 = fitPolyRegularized('l1', 0.25, 0.25)

  assert.ok(l2.l2Norm < unreg.l2Norm, 'L2 should shrink ||w||_2')
  assert.ok(
    l2.valHistory[5] < unreg.valHistory[5],
    'L2 should improve validation MSE on noisy data',
  )
  assert.ok(
    l1.nonZeroCount < unreg.nonZeroCount,
    'L1 should zero out small weights',
  )
  assert.ok(l1.l1Norm < unreg.l1Norm, 'L1 should shrink ||w||_1')
})

test('dropout test-time scaling equals exact 2^4 mask expectation', () => {
  for (const p of [0.4, 0.6, 0.8, 1.0]) {
    const res = dropoutEnsembleAnalysis(p, 0.2)
    assertClose(
      res.scaledFullPass,
      res.exactEnsembleMean,
      1e-10,
      `p=${p} ensemble match`,
    )
  }
})

test('1/sqrt(n_in) weight init bounds std(z) and avoids tail saturation', () => {
  const small = weightInitSimulation(10, 0.5, 0.2)
  const large = weightInitSimulation(1000, 0.5, 0.2)

  assert.ok(large.theoreticalNaiveStd > small.theoreticalNaiveStd * 5)
  assertClose(large.theoreticalScaledStd, small.theoreticalScaledStd, 1e-12)
  assert.ok(large.naiveSaturatedPct > large.scaledSaturatedPct)
  assert.ok(large.scaledMeanPrime > large.naiveMeanPrime * 3)
})

test('momentum beats plain SGD on anisotropic ravine and sigmoid equals (1+tanh(z/2))/2', () => {
  const opt = ravineOptimizationCompare(0.75, 0.06)
  assert.ok(
    opt.momFinalCost < opt.sgdFinalCost * 0.2,
    'momentum should outperform plain SGD',
  )

  for (const z of [-3, -1.5, 0, 1.5, 3]) {
    const eq = sigmoidTanhEquivalence(z)
    assertClose(eq.sig, eq.viaTanh, 1e-12, `z=${z}`)
  }
})
