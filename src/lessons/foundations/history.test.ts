// @Author: XieBaoBin

import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ALIGNMENT_ANNOTATIONS,
  ALIGNMENT_BA,
  ALIGNMENT_DECODER_STATES,
  ALIGNMENT_UA,
  ALIGNMENT_WA,
  RECURRENT_SENTENCES,
  SEQ2SEQ_TARGET_CANDIDATES,
  alignmentScore,
  decodeStep,
  historyLessons,
  runAlignment,
  runRecurrent,
  runTranslation,
} from './history.ts'
import type { Translate } from './types.ts'
import type { Figure } from '../nielsen/types.ts'

const en: Translate = (english) => english
const zh: Translate = (_english, chinese) => chinese
const CJK_RE = /[\u4e00-\u9fff]/
const FORBIDDEN_2017_RE =
  /transformer|self-attention|multi-head|scaled dot-product|vaswani|positional encoding|qkv|2017/i

const ALLOWED_LATIN_IN_ZH = new Set([
  'Elman',
  'Sutskever',
  'Bahdanau',
  'tanh',
  'softmax',
  'exp',
  'dim',
  'dog',
  'bites',
  'cat',
  'now',
  'red',
  'big',
  'slept',
  'end',
  'start',
  'chat',
  'noir',
  'the',
  'black',
  'var',
])

function assertNoEnglishProseInZh(text: string, context: string): void {
  const tokens = text.match(/[A-Za-z][A-Za-z0-9]*/g) ?? []
  for (const tok of tokens) {
    if (tok.length <= 2) continue
    if (ALLOWED_LATIN_IN_ZH.has(tok)) continue
    assert.fail(`${context}: unexpected English word "${tok}" in zh-CN text: ${text}`)
  }
}

function assertClose(actual: number, expected: number, eps = 1e-6, label = ''): void {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${label ? `${label}: ` : ''}expected ${actual} within ${eps} of ${expected}`,
  )
}

function assertFigureValid(fig: Figure, slug: string): void {
  if (fig.kind === 'lines') {
    assert.ok(fig.x.length > 0, `${slug}: empty x`)
    for (const s of fig.series) {
      assert.equal(s.values.length, fig.x.length, `${slug}: series ${s.name} mismatch`)
      assert.ok(s.values.every(Number.isFinite))
    }
    if (fig.focus !== undefined) {
      assert.ok(fig.focus >= 0 && fig.focus < fig.x.length, `${slug}: focus out of range`)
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
      fig.weights.forEach((mat, l) => {
        assert.equal(mat.length, fig.layers[l + 1].length)
        for (const row of mat) {
          assert.equal(row.length, fig.layers[l].length)
        }
      })
    }
    if (fig.activeLayer !== undefined) {
      assert.ok(fig.activeLayer >= 0 && fig.activeLayer < fig.layers.length)
    }
  }
}

test('historyLessons exports exact slugs, aligned knobs, pre-2017 boundaries, and bilingual UI checks', () => {
  assert.deepEqual(Object.keys(historyLessons), ['recurrent', 'translation', 'alignment'])

  for (const [slug, exp] of Object.entries(historyLessons)) {
    for (const knob of exp.controls) {
      assert.ok(knob.initial >= knob.min && knob.initial <= knob.max, `${slug}: knob bounds`)
      for (const val of [knob.initial, knob.max]) {
        const ticks = (val - knob.min) / knob.step
        assertClose(ticks, Math.round(ticks), 1e-8, `${slug}: knob tick alignment`)
      }
      if (knob.options) {
        assert.equal(knob.min, 0)
        assert.equal(knob.max, knob.options.length - 1)
        assert.equal(knob.step, 1)
      }
    }

    assert.ok(!CJK_RE.test(exp.challenge[0]))
    assert.ok(!CJK_RE.test(exp.answer[0]))
    assert.ok(!FORBIDDEN_2017_RE.test(exp.challenge[0]))
    assert.ok(!FORBIDDEN_2017_RE.test(exp.answer[0]))

    const paramSets = [
      exp.controls.map((c) => c.min),
      exp.controls.map((c) => c.initial),
      exp.controls.map((c) => c.max),
      [-999, 999, NaN],
    ]
    for (const params of paramSets) {
      const enFrames = exp.frames(params, en)
      const zhFrames = exp.frames(params, zh)
      assert.equal(enFrames.length, 4, `${slug}: expected 4 frames`)
      assert.equal(zhFrames.length, 4, `${slug}: expected 4 zh frames`)

      enFrames.forEach((f, idx) => {
        assert.ok(f.title && f.body && f.formula)
        assert.ok(!CJK_RE.test(f.title), `${slug}#${idx} EN title CJK leak`)
        assert.ok(!CJK_RE.test(f.body), `${slug}#${idx} EN body CJK leak`)
        assert.ok(!CJK_RE.test(f.formula), `${slug}#${idx} EN formula CJK leak`)
        assert.ok(!FORBIDDEN_2017_RE.test(f.title), `${slug}#${idx} leaked 2017 concept`)
        assert.ok(!FORBIDDEN_2017_RE.test(f.body), `${slug}#${idx} leaked 2017 concept`)
        assert.ok(!FORBIDDEN_2017_RE.test(f.formula), `${slug}#${idx} leaked 2017 concept`)
        assertFigureValid(f.figure, `${slug}#${idx}(en)`)
      })

      zhFrames.forEach((f, idx) => {
        assertNoEnglishProseInZh(f.title, `${slug}#${idx}(zh.title)`)
        assertNoEnglishProseInZh(f.body, `${slug}#${idx}(zh.body)`)
        assertNoEnglishProseInZh(f.formula, `${slug}#${idx}(zh.formula)`)
        assert.ok(!FORBIDDEN_2017_RE.test(f.body), `${slug}#${idx} zh leaked 2017 concept`)
        const fig = f.figure
        if (fig.kind === 'bars' || fig.kind === 'grid' || fig.kind === 'network') {
          assertNoEnglishProseInZh(fig.label, `${slug}#${idx}(zh.fig.label)`)
        }
        if (fig.kind === 'grid') {
          if (fig.activeLegend) {
            assertNoEnglishProseInZh(fig.activeLegend, `${slug}#${idx}(zh.grid.legend)`)
          }
          fig.rowLabels?.forEach((lbl) =>
            assertNoEnglishProseInZh(lbl, `${slug}#${idx}(zh.grid.rowLabel)`),
          )
          fig.columnLabels?.forEach((lbl) =>
            assertNoEnglishProseInZh(lbl, `${slug}#${idx}(zh.grid.colLabel)`),
          )
        }
        if (fig.kind === 'bars') {
          fig.labels.forEach((lbl) => assertNoEnglishProseInZh(lbl, `${slug}#${idx}(zh.bars)`))
        } else if (fig.kind === 'lines') {
          assertNoEnglishProseInZh(fig.xLabel, `${slug}#${idx}(zh.xLabel)`)
          assertNoEnglishProseInZh(fig.yLabel, `${slug}#${idx}(zh.yLabel)`)
          fig.series.forEach((s) => assertNoEnglishProseInZh(s.name, `${slug}#${idx}(zh.series)`))
        } else if (fig.kind === 'table') {
          fig.head.forEach((h) => assertNoEnglishProseInZh(h, `${slug}#${idx}(zh.head)`))
          fig.rows.forEach((row) =>
            row.forEach((cell) => {
              if (typeof cell === 'string') {
                assertNoEnglishProseInZh(cell, `${slug}#${idx}(zh.cell)`)
              }
            }),
          )
        }
        assertFigureValid(f.figure, `${slug}#${idx}(zh)`)
      })
    }

    const base = JSON.stringify(exp.frames(exp.controls.map((c) => c.initial), en))
    const alt = JSON.stringify(
      exp.frames(exp.controls.map((c) => (c.initial === c.max ? c.min : c.max)), en),
    )
    assert.notEqual(base, alt, `${slug}: frames must react to parameter changes`)
  }
})

test('recurrent distinguishes word order despite identical bag sum and verifies time-path gradient', () => {
  const a = runRecurrent(RECURRENT_SENTENCES[0], 0.6, 0.2)
  const b = runRecurrent(RECURRENT_SENTENCES[1], 0.6, 0.2)

  assert.deepEqual(a.bagSum, b.bagSum)
  assert.ok(a.states[3][0] > 0 && b.states[3][0] < 0, 'final recurrent state flips sign with order')

  // Finite difference check on dx1 -> h_T[0]
  const eps = 1e-6
  const p = runRecurrent(RECURRENT_SENTENCES[0], 0.6, eps)
  const m = runRecurrent(RECURRENT_SENTENCES[0], 0.6, -eps)
  const fd = (p.perturbedDeltaH0 - m.perturbedDeltaH0) / (2 * eps)
  assertClose(a.analyticGradX1, fd, 1e-6, 'recurrent path gradient dh_T/dx_1')

  // Zero carry erases sensitivity path to earlier word 1, yet final word still distinguishes endpoints
  const forgetDog = runRecurrent(RECURRENT_SENTENCES[0], 0.0, 0.2)
  const forgetCat = runRecurrent(RECURRENT_SENTENCES[1], 0.0, 0.2)
  assertClose(forgetDog.analyticGradX1, 0, 1e-12, 'zero carry loses word 1 path (dog)')
  assertClose(forgetDog.perturbedDeltaH0, 0, 1e-12, 'zero carry freezes h_T under word 1 perturbation (dog)')
  assertClose(forgetCat.analyticGradX1, 0, 1e-12, 'zero carry loses word 1 path (cat)')
  assertClose(forgetCat.perturbedDeltaH0, 0, 1e-12, 'zero carry freezes h_T under word 1 perturbation (cat)')
  assert.ok(forgetDog.states[3][0] > 0.8 && forgetCat.states[3][0] < -0.7, 'different final words still keep h_T distinguishable at w_h=0')
  const sameEnding = runRecurrent(['cat', 'bites', 'cat'], 0.0, 0.2)
  assertClose(sameEnding.states[3][0], forgetDog.states[3][0], 1e-12, 'same final word at w_h=0 gives identical h_T regardless of word 1')

  // Verify tanh shape & range explanation at first appearance
  const enRecFrames = historyLessons.recurrent.frames([0, 0.6, 0.2], en)
  const zhRecFrames = historyLessons.recurrent.frames([0, 0.6, 0.2], zh)
  assert.match(enRecFrames[1].body, /S-shaped.*\(−1, 1\)/)
  assert.match(zhRecFrames[1].body, /S 形曲线.*\(−1, 1\)/)
})

test('translation exposes pure bottleneck decodeStep, monotonic decay, and teacher-forcing vs free-running gap', () => {
  // 1. Purity: decodeStep depends ONLY on (sPrev, prevWord, context), never source or step index
  const a = decodeStep([0.1, 0.2], '<start>', [0.05, 0.6])
  const b = decodeStep([0.1, 0.2], '<start>', [0.05, 0.6])
  assert.deepEqual(a, b)
  assert.equal(a.probs.length, SEQ2SEQ_TARGET_CANDIDATES.length)

  // 2. Clean short sentence matches cleanly under teacher and free-running decoding
  const trShort = runTranslation(0, 0.5)
  assert.deepEqual(
    trShort.steps.map((s) => s.predTeacher),
    ['red', 'cat', '<end>'],
  )
  assert.deepEqual(
    trShort.steps.map((s) => s.predFree),
    ['red', 'cat', '<end>'],
  )

  // 3. On "big red cat", high carry (0.95) preserves 'big' in both modes; r=0.5 drops it and tracks diverge
  const trMediumHigh = runTranslation(1, 0.95)
  assert.deepEqual(
    trMediumHigh.steps.map((s) => s.predTeacher),
    ['big', 'red', 'cat'],
  )
  assert.deepEqual(
    trMediumHigh.steps.map((s) => s.predFree),
    ['big', 'red', 'cat'],
  )

  const trMediumLow = runTranslation(1, 0.5)
  assert.notEqual(trMediumLow.steps[0].predFree, 'big')
  assert.deepEqual(
    trMediumLow.steps.map((s) => s.predTeacher),
    ['red', 'red', 'cat'],
  )
  assert.deepEqual(
    trMediumLow.steps.map((s) => s.predFree),
    ['red', 'cat', '<end>'],
  )

  // 4. On 4-word "big red cat slept", bottleneck drops earlier retention monotonically across 2 -> 3 -> 4
  const trLongLow = runTranslation(2, 0.35)
  const trLongHigh = runTranslation(2, 0.8)

  assert.equal(trLongLow.fixedContext.length, 2)
  assert.equal(trLongHigh.fixedContext.length, 2)
  assert.ok(trLongLow.retentionByLength[1].firstWordRetention < trLongLow.retentionByLength[0].firstWordRetention)
  assert.ok(trLongLow.retentionByLength[2].firstWordRetention < trLongLow.retentionByLength[1].firstWordRetention)
  assert.ok(trLongLow.firstWordCarrySensitivity < trLongHigh.firstWordCarrySensitivity)

  assert.equal(trLongLow.steps[1].fedTeacher, trLongLow.steps[0].goldToken)
  assert.equal(trLongLow.steps[1].fedFree, trLongLow.steps[0].predFree)
  assert.notEqual(trLongLow.steps[1].predTeacher, trLongLow.steps[1].predFree)
  assert.notEqual(trLongLow.steps[2].predTeacher, trLongLow.steps[2].predFree)

  // Dynamic Frame 3 copy reflects aligned vs diverged tracks on actual values
  const enAligned = historyLessons.translation.frames([1, 1, 0.95], en)[2]
  const enDiverged = historyLessons.translation.frames([1, 1, 0.5], en)[2]
  assert.match(enAligned.body, /stay identical/)
  assert.match(enDiverged.body, /Step 1 missed "big" and guessed "red"/)
})

test('alignment uses strictly fixed (Wa, Ua, ba, va), sums to 1, and crosses at [0, 2, 1] across parameters', () => {
  const argmax = (xs: readonly number[]) => xs.indexOf(Math.max(...xs))

  for (const sharpness of [0.4, 1.6, 2.4]) {
    for (const modStrength of [0.4, 1.0, 1.6]) {
      const full = runAlignment(sharpness, modStrength)
      assert.deepEqual(full.va, [sharpness, sharpness, sharpness])
      assert.deepEqual(full.annotations[0], ALIGNMENT_ANNOTATIONS[0])
      assert.deepEqual(full.annotations[1], ALIGNMENT_ANNOTATIONS[1])
      assertClose(full.annotations[2][0], ALIGNMENT_ANNOTATIONS[2][0] * modStrength, 1e-12)
      assertClose(full.annotations[2][1], ALIGNMENT_ANNOTATIONS[2][1] * modStrength, 1e-12)

      full.steps.forEach((step, idx) => {
        const sPrev = ALIGNMENT_DECODER_STATES[idx]
        full.annotations.forEach((h, i) => {
          let expectedScore = 0
          for (let k = 0; k < 3; k += 1) {
            const pre =
              ALIGNMENT_WA[k][0] * sPrev[0] +
              ALIGNMENT_WA[k][1] * sPrev[1] +
              ALIGNMENT_UA[k][0] * h[0] +
              ALIGNMENT_UA[k][1] * h[1] +
              ALIGNMENT_BA[k]
            expectedScore += full.va[k] * Math.tanh(pre)
          }
          assertClose(step.scores[i], expectedScore, 1e-12, `fixed-param score step=${idx} i=${i}`)
          assertClose(alignmentScore(sPrev, h, sharpness), expectedScore, 1e-12)
        })

        assertClose(
          step.weights.reduce((s, v) => s + v, 0),
          1,
          1e-12,
          `step ${step.outputStep} softmax sum`,
        )
        const expectedC0 = step.weights.reduce((s, w, i) => s + w * full.annotations[i][0], 0)
        const expectedC1 = step.weights.reduce((s, w, i) => s + w * full.annotations[i][1], 0)
        assertClose(step.readout[0], expectedC0, 1e-12, `step ${step.outputStep} c[0]`)
        assertClose(step.readout[1], expectedC1, 1e-12, `step ${step.outputStep} c[1]`)
      })

      // Non-monotonic French "le chat noir" -> English "the black cat" crossing alignment across ALL tested combos
      assert.equal(argmax(full.steps[0].weights), 0)
      assert.equal(argmax(full.steps[1].weights), 2)
      assert.equal(argmax(full.steps[2].weights), 1)
    }
  }

  // Verify Frame 4 grid metadata (#616) and recurrent wording (#613)
  const alignEn4 = historyLessons.alignment.frames([1, 1.6, 1.0], en)[3]
  const alignZh4 = historyLessons.alignment.frames([1, 1.6, 1.0], zh)[3]
  assert.equal(alignEn4.figure.kind, 'grid')
  assert.equal(alignZh4.figure.kind, 'grid')
  if (alignEn4.figure.kind === 'grid' && alignZh4.figure.kind === 'grid') {
    assert.deepEqual(alignEn4.figure.rowLabels, ['the', 'black', 'cat'])
    assert.deepEqual(alignEn4.figure.columnLabels, ['le', 'chat', 'noir'])
    assert.ok(alignEn4.figure.activeLegend && alignZh4.figure.activeLegend)
  }
  assert.match(alignZh4.body, /循环对齐/)
  assert.doesNotMatch(alignZh4.body, /递归/)
})
