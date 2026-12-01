// @Author: XieBaoBin

import type { Experiment, Frame, Knob, Pair, Translate } from './types'

const n = (x: number, digits = 3): number => Number(x.toFixed(digits))

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, value))
}

function readParam(parameters: readonly number[], index: number, knob: Knob): number {
  const raw = index < parameters.length ? parameters[index] : knob.initial
  return clamp(raw, knob.min, knob.max)
}

function readOptionIndex(parameters: readonly number[], index: number, knob: Knob): number {
  const count = knob.options?.length ?? 1
  const raw = index < parameters.length ? parameters[index] : knob.initial
  if (!Number.isFinite(raw)) return Math.round(knob.initial)
  return Math.min(count - 1, Math.max(0, Math.round(raw)))
}

function softmax(logits: readonly number[]): number[] {
  const maxVal = Math.max(...logits)
  const exps = logits.map((v) => Math.exp(v - maxVal))
  const total = exps.reduce((a, b) => a + b, 0)
  return exps.map((e) => e / total)
}

type Vec2 = [number, number]

// ---------------------------------------------------------------------------
// 1. Recurrent reader (Elman 1990 inspired)
// ---------------------------------------------------------------------------

export const RECURRENT_VOCAB: Record<string, Vec2> = {
  cat: [1.0, 0.0],
  dog: [-1.0, 0.0],
  bites: [0.0, 1.0],
  now: [0.0, 0.3],
}

export const RECURRENT_SENTENCES: readonly (readonly string[])[] = [
  ['dog', 'bites', 'cat'],
  ['cat', 'bites', 'dog'],
  ['dog', 'now', 'bites', 'cat'],
]

export interface RecurrentTrace {
  tokens: readonly string[]
  states: Vec2[]
  bagSum: Vec2
  sensitivityPath: number[]
  analyticGradX1: number
  perturbedDeltaH0: number
}

export function runRecurrent(
  tokens: readonly string[],
  carryWeight: number,
  deltaX1 = 0.2,
): RecurrentTrace {
  // h_t = tanh(x_t + W_h h_{t-1}), with shared weights W_x = I_2 and W_h = [[carryWeight, 0.15], [0, carryWeight]]
  const wh00 = carryWeight
  const wh01 = 0.15
  const wh10 = 0.0
  const wh11 = carryWeight

  const forward = (firstWordDelta: number) => {
    const states: Vec2[] = [[0, 0]]
    const derivs: Vec2[] = []
    for (let t = 0; t < tokens.length; t += 1) {
      const word = tokens[t]
      const base = RECURRENT_VOCAB[word] ?? [0, 0]
      const x0 = base[0] + (t === 0 ? firstWordDelta : 0)
      const x1 = base[1]
      const prev = states[t]
      const z0 = x0 + wh00 * prev[0] + wh01 * prev[1]
      const z1 = x1 + wh10 * prev[0] + wh11 * prev[1]
      const h0 = Math.tanh(z0)
      const h1 = Math.tanh(z1)
      states.push([h0, h1])
      derivs.push([1 - h0 * h0, 1 - h1 * h1])
    }
    return { states, derivs }
  }

  const baseRun = forward(0)
  const pertRun = forward(deltaX1)

  const bagSum: Vec2 = [0, 0]
  for (const w of tokens) {
    const v = RECURRENT_VOCAB[w] ?? [0, 0]
    bagSum[0] += v[0]
    bagSum[1] += v[1]
  }

  // Exact sensitivity |d(h_T[0]) / d(z_t[0])| along the diagonal path back from step T to step t
  const T = tokens.length
  const sensitivityPath = new Array<number>(T).fill(0)
  // At step T: dh_T[0]/dz_T[0] = derivs[T-1][0], and dh_T[0]/dx_1 = dh_T[0]/dz_1[0]
  let back = baseRun.derivs[T - 1][0]
  sensitivityPath[T - 1] = back
  for (let t = T - 2; t >= 0; t -= 1) {
    back = back * wh00 * baseRun.derivs[t][0]
    sensitivityPath[t] = back
  }

  const analyticGradX1 = sensitivityPath[0]
  const perturbedDeltaH0 = pertRun.states[T][0] - baseRun.states[T][0]

  return {
    tokens,
    states: baseRun.states,
    bagSum,
    sensitivityPath,
    analyticGradX1,
    perturbedDeltaH0,
  }
}

// ---------------------------------------------------------------------------
// 2. Naive sequence-to-sequence translation (Sutskever et al. 2014 bottleneck)
// ---------------------------------------------------------------------------

export const SEQ2SEQ_SOURCE_VECS: Record<string, Vec2> = {
  red: [0.55, -0.2],
  cat: [0.05, 0.9],
  big: [-2.0, -0.3],
  slept: [0.55, -0.8],
}

export const SEQ2SEQ_SOURCES: readonly (readonly string[])[] = [
  ['red', 'cat'],
  ['big', 'red', 'cat'],
  ['big', 'red', 'cat', 'slept'],
]

export const SEQ2SEQ_TARGET_CANDIDATES = ['big', 'red', 'cat', '<end>'] as const
export type SeqTargetWord = (typeof SEQ2SEQ_TARGET_CANDIDATES)[number]

// Simple target word embeddings used as decoder previous-word inputs
const TARGET_INPUT_VEC: Record<string, Vec2> = {
  '<start>': [0.0, 0.0],
  big: [-1.2, -0.2],
  red: [1.0, -0.2],
  cat: [0.1, 1.1],
  '<end>': [0.5, -1.0],
}

export interface DecodeStepResult {
  nextState: Vec2
  probs: number[]
  predicted: SeqTargetWord
}

/**
 * Pure autoregressive decoder transition reading ONLY (sPrev, prevWord, context).
 * Never inspects the source sequence, step index, or reference target.
 */
export function decodeStep(sPrev: Vec2, prevWord: string, context: Vec2): DecodeStepResult {
  const pw = TARGET_INPUT_VEC[prevWord] ?? [0, 0]
  const s0 = Math.tanh(0.45 * sPrev[0] + 0.75 * pw[0] + 0.65 * context[0])
  const s1 = Math.tanh(0.45 * sPrev[1] + 0.75 * pw[1] + 0.65 * context[1])
  const lBig = -2.2 * context[0] - 0.7 * s0 - 1.4 * pw[0] - 1.6 * pw[1] - 0.45
  const lRed = 0.7 * context[0] - 2.1 * pw[0] - 0.7 * pw[1] + 0.35
  const lCat = 0.5 * context[1] + 1.8 * pw[0] - 1.3 * pw[1] - 0.15
  const lEnd = -0.3 * context[1] - 0.2 * pw[0] + 2.0 * pw[1] - 0.95
  const probs = softmax([lBig, lRed, lCat, lEnd])
  const bestIdx = probs.indexOf(Math.max(...probs))
  return {
    nextState: [s0, s1],
    probs,
    predicted: SEQ2SEQ_TARGET_CANDIDATES[bestIdx],
  }
}

export interface TranslationStepOutcome {
  step: number
  goldToken: SeqTargetWord
  fedTeacher: string
  fedFree: string
  probsTeacher: number[]
  probsFree: number[]
  predTeacher: SeqTargetWord
  predFree: SeqTargetWord
}

export interface TranslationTrace {
  source: readonly string[]
  encoderStates: Vec2[]
  fixedContext: Vec2
  firstWordCarrySensitivity: number
  steps: TranslationStepOutcome[]
  retentionByLength: { length: number; firstWordRetention: number }[]
}

export function runTranslation(
  sourceIndex: number,
  carryWeight: number,
): TranslationTrace {
  const source = SEQ2SEQ_SOURCES[sourceIndex] ?? SEQ2SEQ_SOURCES[1]

  const encode = (src: readonly string[], firstWordDelta = 0) => {
    const states: Vec2[] = [[0, 0]]
    const derivs: Vec2[] = []
    for (let t = 0; t < src.length; t += 1) {
      const vec = SEQ2SEQ_SOURCE_VECS[src[t]] ?? [0, 0]
      const prev = states[t]
      const z0 = vec[0] + (t === 0 ? firstWordDelta : 0) + carryWeight * prev[0]
      const z1 = vec[1] + carryWeight * prev[1]
      const h0 = Math.tanh(z0)
      const h1 = Math.tanh(z1)
      states.push([h0, h1])
      derivs.push([1 - h0 * h0, 1 - h1 * h1])
    }
    return { states, context: states[src.length], derivs }
  }

  const enc = encode(source, 0)
  const encPert = encode(source, 1e-4)
  const firstWordCarrySensitivity =
    Math.hypot(encPert.context[0] - enc.context[0], encPert.context[1] - enc.context[1]) / 1e-4

  const retentionByLength = SEQ2SEQ_SOURCES.map((seq) => {
    const e0 = encode(seq, 0)
    const ep = encode(seq, 1e-4)
    const sens = Math.hypot(ep.context[0] - e0.context[0], ep.context[1] - e0.context[1]) / 1e-4
    return { length: seq.length, firstWordRetention: n(sens, 4) }
  })

  // Reference targets for a fixed 3-step decoding window (used only to feed teacher forcing and label display).
  const goldPlan: SeqTargetWord[] =
    source[0] === 'big' ? ['big', 'red', 'cat'] : ['red', 'cat', '<end>']

  const steps: TranslationStepOutcome[] = []
  let sTeacher: Vec2 = [enc.context[0], enc.context[1]]
  let sFree: Vec2 = [enc.context[0], enc.context[1]]
  let prevTeacher = '<start>'
  let prevFree = '<start>'
  for (let s = 0; s < 3; s += 1) {
    const outTeacher = decodeStep(sTeacher, prevTeacher, enc.context)
    const outFree = decodeStep(sFree, prevFree, enc.context)
    const goldToken = goldPlan[s]
    steps.push({
      step: s + 1,
      goldToken,
      fedTeacher: prevTeacher,
      fedFree: prevFree,
      probsTeacher: outTeacher.probs,
      probsFree: outFree.probs,
      predTeacher: outTeacher.predicted,
      predFree: outFree.predicted,
    })
    sTeacher = outTeacher.nextState
    sFree = outFree.nextState
    prevTeacher = goldToken
    prevFree = outFree.predicted
  }

  return {
    source,
    encoderStates: enc.states,
    fixedContext: enc.context,
    firstWordCarrySensitivity,
    steps,
    retentionByLength,
  }
}

// ---------------------------------------------------------------------------
// 3. Bahdanau (2014/2015) additive alignment precursor
// ---------------------------------------------------------------------------

export const ALIGNMENT_SOURCE_TOKENS = ['le', 'chat', 'noir'] as const
export const ALIGNMENT_SOURCE_GLOSSES: readonly Pair[] = [
  ['le (the)', 'le (那只)'],
  ['chat (cat)', 'chat (猫)'],
  ['noir (black)', 'noir (黑)'],
]
export const ALIGNMENT_TARGET_TOKENS = ['the', 'black', 'cat'] as const

// Hand-calculable 2D source notes kept at every position: [role/determiner axis, noun-head axis]
export const ALIGNMENT_ANNOTATIONS: readonly Vec2[] = [
  [1.2, 0.0], // le: determiner signal
  [0.0, 1.2], // chat: head noun signal
  [-0.9, -0.9], // noir: adjective / color modifier signal
]

// Decoder prior state s_{t-1} querying which source role is needed next
export const ALIGNMENT_DECODER_STATES: readonly Vec2[] = [
  [1.0, 0.0], // step 1 -> writing 'the'
  [-0.8, -0.8], // step 2 -> writing 'black' (jumps ahead to source pos 3 'noir')
  [0.0, 1.0], // step 3 -> writing 'cat' (looks back to source pos 2 'chat')
]

export const ALIGNMENT_WA: readonly [Vec2, Vec2, Vec2] = [
  [3.5, -1.0],
  [-1.0, 3.5],
  [-2.5, -2.5],
]

export const ALIGNMENT_UA: readonly [Vec2, Vec2, Vec2] = [
  [1.6, 0.0],
  [0.0, 1.6],
  [-1.1, -1.1],
]

export const ALIGNMENT_BA: readonly [number, number, number] = [-3.5, -3.5, -4.0]

export function alignmentScore(sPrev: Vec2, h: Vec2, sharpness: number): number {
  // Fixed Bahdanau additive scorer: e_{t,i} = v_a^T tanh(W_a s_{t-1} + U_a h_i + b_a)
  // where v_a = [sharpness, sharpness, sharpness] is shared across every step t and position i.
  let total = 0
  for (let k = 0; k < 3; k += 1) {
    const pre =
      ALIGNMENT_WA[k][0] * sPrev[0] +
      ALIGNMENT_WA[k][1] * sPrev[1] +
      ALIGNMENT_UA[k][0] * h[0] +
      ALIGNMENT_UA[k][1] * h[1] +
      ALIGNMENT_BA[k]
    total += sharpness * Math.tanh(pre)
  }
  return total
}

export interface AlignmentStepTrace {
  outputStep: number
  targetWord: string
  decoderState: Vec2
  scores: number[]
  weights: number[]
  readout: Vec2
}

export interface AlignmentFullTrace {
  annotations: Vec2[]
  va: [number, number, number]
  steps: AlignmentStepTrace[]
  matrix: number[][]
}

export function runAlignment(sharpness: number, modifierStrength: number): AlignmentFullTrace {
  const annotations: Vec2[] = [
    [...ALIGNMENT_ANNOTATIONS[0]],
    [...ALIGNMENT_ANNOTATIONS[1]],
    [
      ALIGNMENT_ANNOTATIONS[2][0] * modifierStrength,
      ALIGNMENT_ANNOTATIONS[2][1] * modifierStrength,
    ],
  ]
  const va: [number, number, number] = [sharpness, sharpness, sharpness]

  const steps: AlignmentStepTrace[] = ALIGNMENT_DECODER_STATES.map((sPrev, idx) => {
    const scores = annotations.map((h) => alignmentScore(sPrev, h, sharpness))
    const weights = softmax(scores)
    const readout: Vec2 = [
      weights.reduce((sum, w, i) => sum + w * annotations[i][0], 0),
      weights.reduce((sum, w, i) => sum + w * annotations[i][1], 0),
    ]

    return {
      outputStep: idx + 1,
      targetWord: ALIGNMENT_TARGET_TOKENS[idx],
      decoderState: sPrev,
      scores,
      weights,
      readout,
    }
  })

  return {
    annotations,
    va,
    steps,
    matrix: steps.map((st) => st.weights.map((w) => n(w, 3))),
  }
}

// ---------------------------------------------------------------------------
// Controls for the 3 experiments
// ---------------------------------------------------------------------------

const sentenceOptions: Pair[] = [
  ['dog bites cat', '狗咬猫 (dog bites cat)'],
  ['cat bites dog', '猫咬狗 (cat bites dog)'],
  ['dog now bites cat', '狗随即咬猫 (dog now bites cat)'],
]

const recurrentControls: Knob[] = [
  {
    label: ['Word order', '输入词序'],
    min: 0,
    max: sentenceOptions.length - 1,
    step: 1,
    initial: 0,
    options: sentenceOptions,
  },
  { label: ['Memory carry w_h', '记忆延续权重 w_h'], min: 0.0, max: 1.2, step: 0.2, initial: 0.6 },
  { label: ['First-word nudge Δx₁', '首词微扰 Δx₁'], min: 0.05, max: 0.5, step: 0.05, initial: 0.2 },
]

const translationSources: Pair[] = [
  ['red cat (2 words)', '红猫 (2 词)'],
  ['big red cat (3 words)', '大红猫 (3 词)'],
  ['big red cat slept (4 words)', '大红猫睡了 (4 词)'],
]

const decodingModes: Pair[] = [
  ['Teacher forcing (train)', '教学强制 (训练期喂真值)'],
  ['Free-running (inference)', '自主推断 (生成期喂预测)'],
]

const translationControls: Knob[] = [
  {
    label: ['Source sentence', '源句长度'],
    min: 0,
    max: translationSources.length - 1,
    step: 1,
    initial: 2,
    options: translationSources,
  },
  {
    label: ['Decoder mode', '解码模式'],
    min: 0,
    max: decodingModes.length - 1,
    step: 1,
    initial: 1,
    options: decodingModes,
  },
  { label: ['Memory carry r', '编码保持率 r'], min: 0.35, max: 0.95, step: 0.15, initial: 0.5 },
]

const alignStepOptions: Pair[] = [
  ['Step 1 → the', '第 1 步 → the (那只)'],
  ['Step 2 → black', '第 2 步 → black (黑)'],
  ['Step 3 → cat', '第 3 步 → cat (猫)'],
]

const alignmentControls: Knob[] = [
  {
    label: ['Writing step t', '当前输出步 t'],
    min: 0,
    max: alignStepOptions.length - 1,
    step: 1,
    initial: 1,
    options: alignStepOptions,
  },
  { label: ['Score sharpness', '打分锐度'], min: 0.4, max: 2.4, step: 0.4, initial: 1.6 },
  { label: ['Modifier clarity', '形容词信号强度'], min: 0.4, max: 1.6, step: 0.2, initial: 1.0 },
]

export const historyLessons: Record<string, Experiment> = {
  recurrent: {
    controls: recurrentControls,
    frames(parameters: number[], t: Translate): Frame[] {
      const sentIdx = readOptionIndex(parameters, 0, recurrentControls[0])
      const carry = readParam(parameters, 1, recurrentControls[1])
      const deltaX1 = readParam(parameters, 2, recurrentControls[2])

      const tokens = RECURRENT_SENTENCES[sentIdx]
      const curTrace = runRecurrent(tokens, carry, deltaX1)
      const forwardPair = runRecurrent(RECURRENT_SENTENCES[0], carry, deltaX1)
      const reversedPair = runRecurrent(RECURRENT_SENTENCES[1], carry, deltaX1)

      const stepIndices = curTrace.states.map((_, idx) => idx)
      const T = tokens.length
      const stateTrail = curTrace.states.map((st, idx) => ({
        label: idx === 0 ? 'h₀' : `h_${idx} (${tokens[idx - 1]})`,
        value: `[${n(st[0], 3)}, ${n(st[1], 3)}]`,
      }))

      const approxFromLinear = curTrace.analyticGradX1 * deltaX1
      const pathLabels = tokens.map((w, idx) => `${idx + 1}:${w}`)

      return [
        {
          title: t('Why counting words loses who bit whom', '为什么只数词数会弄混“谁咬了谁”？'),
          body: t(
            'Adding coordinates regardless of order gives the exact same bag sum [0, 1] for "dog bites cat" and "cat bites dog". Reading sequentially changes the final hidden state (short-term memory h_T carried step by step).',
            '如果忽略词序把词向量直接相加，“狗咬猫”和“猫咬狗”会得出完全相同的总和 [0, 1]。逐词按顺序读取时，每一步携带的短期记忆（隐藏状态 h_T）才能区分这两种含义。',
          ),
          formula: t(
            `Bag sum: [0, 1] = [0, 1]   |   Final h_T[0]: ${n(forwardPair.states[3][0], 3)} vs ${n(reversedPair.states[3][0], 3)}`,
            `无序求和：[0, 1] = [0, 1]   |   终点记忆 h_T[0]：${n(forwardPair.states[3][0], 3)} 对比 ${n(reversedPair.states[3][0], 3)}`,
          ),
          trail: stateTrail,
          figure: {
            kind: 'table',
            head: [
              t('Sentence', '输入句子'),
              t('Unordered bag sum', '无序词袋求和'),
              t('Final state h_T', '按顺序读完后的终点状态 h_T'),
            ],
            rows: [
              [
                'dog bites cat',
                `[${forwardPair.bagSum[0]}, ${forwardPair.bagSum[1]}]`,
                `[${n(forwardPair.states[3][0], 3)}, ${n(forwardPair.states[3][1], 3)}]`,
              ],
              [
                'cat bites dog',
                `[${reversedPair.bagSum[0]}, ${reversedPair.bagSum[1]}]`,
                `[${n(reversedPair.states[3][0], 3)}, ${n(reversedPair.states[3][1], 3)}]`,
              ],
              [
                tokens.join(' '),
                `[${curTrace.bagSum[0]}, ${curTrace.bagSum[1]}]`,
                `[${n(curTrace.states[T][0], 3)}, ${n(curTrace.states[T][1], 3)}]`,
              ],
            ],
            highlight: 2,
          },
        },
        {
          title: t('How a hidden state carries context step by step', '隐藏状态怎样把上一个词的信息带到下一步？'),
          body: t(
            `At each step t, the reader blends the incoming word x_t with yesterday's note h_{t-1}: h_t = tanh(x_t + W_h h_{t-1}). Here tanh is an S-shaped curve through 0 that squashes any real number smoothly into (−1, 1) so memory stays bounded. With carry weight w_h = ${n(carry, 1)}, early cues either survive into h_${T} or fade away.`,
            `每读一个词，读者都把当前词向量 x_t 与上一步留下的笔记 h_{t-1} 混合成新笔记 h_t = tanh(x_t + W_h h_{t-1})。这里的 tanh 是一条过零点的 S 形曲线，能把任意实数平滑压缩进 (−1, 1) 区间以防记忆无限膨胀。记忆延续权重 w_h = ${n(carry, 1)} 决定了早期线索能否留到第 ${T} 步。`,
          ),
          formula: `h_t = tanh(x_t + W_h h_{t-1})   →   h_${T} = [${n(curTrace.states[T][0], 3)}, ${n(curTrace.states[T][1], 3)}]`,
          trail: stateTrail,
          figure: {
            kind: 'lines',
            xLabel: t('Reading step t (0 = start)', '阅读步数 t（0 为起点）'),
            yLabel: t('Hidden state coordinate', '隐藏状态分量值'),
            x: stepIndices,
            series: [
              {
                name: t('h[0]: actor/subject trace', 'h[0]：角色方向记忆'),
                values: curTrace.states.map((s) => n(s[0], 3)),
              },
              {
                name: t('h[1]: verb/timing trace', 'h[1]：动作/时序信号'),
                values: curTrace.states.map((s) => n(s[1], 3)),
              },
            ],
            focus: T,
          },
        },
        {
          title: t('One weight box reused across every time step', '为什么换了位置不用新学一套权重？'),
          body: t(
            `Just as a network reuses one trained parameter across examples, Elman's 1990 recurrent reader reuses the exact same W_h = [[${n(carry, 1)}, 0.15], [0, ${n(carry, 1)}]] at step 1, step 2, and step ${T}—unlike stacked layers that each own separate weights.`,
            `正如前篇里同一组权重可以跨样本复用，Elman（1990）的简单循环网络也把同一块权重矩阵 W_h（时间维共享权重）在第 1 步、第 2 步和第 ${T} 步反复使用，而不是像多层堆叠那样每一步都新学一套权重。`,
          ),
          formula: t(
            `Same W_h reused ×${T}: step t-1 [${n(curTrace.states[T - 1][0], 2)}, ${n(curTrace.states[T - 1][1], 2)}] → step ${T}`,
            `同一组 W_h 复用 ${T} 次：从 [${n(curTrace.states[T - 1][0], 2)}, ${n(curTrace.states[T - 1][1], 2)}] 更新到第 ${T} 步`,
          ),
          trail: stateTrail,
          figure: {
            kind: 'network',
            label: t(
              `Shared update W_h stepping from h_${T - 1} to h_${T}`,
              `共享权重 W_h 把状态从 h_${T - 1} 推进到 h_${T}`,
            ),
            layers: [
              [n(curTrace.states[T - 1][0], 2), n(curTrace.states[T - 1][1], 2)],
              [n(curTrace.states[T][0], 2), n(curTrace.states[T][1], 2)],
            ],
            weights: [
              [
                [n(carry, 2), 0.15],
                [0, n(carry, 2)],
              ],
            ],
            direction: 'forward',
            activeLayer: 1,
          },
        },
        {
          title: t('Tracing influence backward across steps', '为什么句首的微调有时传不到句尾？'),
          body: t(
            `Nudging word 1 ("${tokens[0]}") by Δx₁ = ${n(deltaX1, 2)} shifts h_${T}[0] by ${n(curTrace.perturbedDeltaH0, 4)} (linear chain forecast: ${n(approxFromLinear, 4)}). Each hop backward multiplies by w_h·(1 − h²): small w_h forgets word 1 fast; large w_h can amplify it.`,
            `把句首词 “${tokens[0]}” 轻轻拨动 Δx₁ = ${n(deltaX1, 2)}，句尾 h_${T}[0] 实际移动 ${n(curTrace.perturbedDeltaH0, 4)}（沿依赖链线性估算 ${n(approxFromLinear, 4)}）。每跨回一步都要乘 w_h·(1−h²)，w_h 过小就会迅速丢失长距离依赖。`,
          ),
          formula: t(
            `∂h_${T}[0]/∂x₁ = ${n(curTrace.analyticGradX1, 4)}   |   exact Δh_${T}[0] = ${n(curTrace.perturbedDeltaH0, 4)}`,
            `沿链敏感度 ∂h_${T}[0]/∂x₁ = ${n(curTrace.analyticGradX1, 4)}   |   实测变化 Δh_${T}[0] = ${n(curTrace.perturbedDeltaH0, 4)}`,
          ),
          trail: tokens.map((w, idx) => ({
            label: t(`From word ${idx + 1} (${w})`, `第 ${idx + 1} 词 (${w}) 路径`),
            value: String(n(curTrace.sensitivityPath[idx], 4)),
          })),
          figure: {
            kind: 'bars',
            label: t(`Dependency path strength to final state h_${T}[0]`, `各词位置传到终点 h_${T}[0] 的依赖路径强度`),
            labels: pathLabels,
            values: curTrace.sensitivityPath.map((v) => n(v, 4)),
          },
        },
      ]
    },
    challenge: [
      'Set Memory carry w_h to 0.0. If you nudge only the first coordinate of word 1 (Δx₁), does the final state h_T move? And why do "dog bites cat" and "cat bites dog" still end up distinguishable?',
      '把记忆延续权重 w_h 调到 0.0。如果只拨动第 1 个词的第一个坐标（Δx₁），终点状态 h_T 会动吗？此时“dog bites cat”与“cat bites dog”为什么仍能区分？',
    ],
    answer: [
      'No—at w_h = 0.0, ∂h_T[0]/∂x₁ = 0 and Δh_T[0] = 0 because the carry path from earlier steps is cut off. The two sentences still end with opposite h_T[0] (+0.806 vs −0.709) only because their final words ("cat" [+1, 0] vs "dog" [−1, 0]) enter directly at step 3.',
      '终点不会动——当 w_h = 0.0 时，首词到终点的延续路径被切断，∂h_T[0]/∂x₁ = 0 且 Δh_T[0] = 0。两句话终点 h_T[0] 仍一正一负（+0.806 对比 −0.709），仅仅是因为它们的最后一个词本身不同（cat 为 [+1, 0]，dog 为 [−1, 0]），在第 3 步直接写入了终点。',
    ],
  },

  translation: {
    controls: translationControls,
    frames(parameters: number[], t: Translate): Frame[] {
      const srcIdx = readOptionIndex(parameters, 0, translationControls[0])
      const modeIdx = readOptionIndex(parameters, 1, translationControls[1])
      const carry = readParam(parameters, 2, translationControls[2])

      const tr = runTranslation(srcIdx, carry)
      const isTeacher = modeIdx === 0
      const T = tr.source.length
      const encXs = tr.encoderStates.map((_, idx) => idx)

      const step2 = tr.steps[1]
      const activeProbs2 = isTeacher ? step2.probsTeacher : step2.probsFree
      const goldIdx2 = SEQ2SEQ_TARGET_CANDIDATES.indexOf(step2.goldToken)
      const goldProb2 = activeProbs2[goldIdx2] ?? 0
      const curRet = tr.retentionByLength[srcIdx].firstWordRetention
      const teacherSeq = tr.steps.map((st) => st.predTeacher).join(' → ')
      const freeSeq = tr.steps.map((st) => st.predFree).join(' → ')
      const tracksDiverge = tr.steps.some((st) => st.predTeacher !== st.predFree)

      const encTrail = tr.encoderStates.map((st, idx) => ({
        label: idx === 0 ? 'h₀' : `h_${idx} (${tr.source[idx - 1]})`,
        value: `[${n(st[0], 3)}, ${n(st[1], 3)}]`,
      }))

      return [
        {
          title: t('Encode the source into one fixed-size note c', '把整句原话压成一份固定长度的笔记 c'),
          body: t(
            `In the 2014 sequence-to-sequence baseline (Sutskever et al.), an encoder compressed any input sentence into one high-dimensional fixed-size vector. To let you inspect every coordinate by eye, this 2D toy simulates that translator interface as a 3-step word-copying task over "${tr.source.join(' ')}", passing only its final 2-number note c = [${n(tr.fixedContext[0], 3)}, ${n(tr.fixedContext[1], 3)}].`,
            `2014 年朴素序列到序列基线（Sutskever 等）会把整句压成一个高维定长向量。为方便肉眼读出每个坐标，这个 2 维玩具用“复制词序、观察前 3 步”的小任务模拟翻译器接口：读完 “${tr.source.join(' ')}” 后，无论原句 2 词还是 4 词，只把最终 2 维笔记 c = [${n(tr.fixedContext[0], 3)}, ${n(tr.fixedContext[1], 3)}] 交给解码器。`,
          ),
          formula: t(
            `c = h_${T} = [${n(tr.fixedContext[0], 3)}, ${n(tr.fixedContext[1], 3)}]   (fixed 2D regardless of T = ${T})`,
            `固定交接向量 c = h_${T} = [${n(tr.fixedContext[0], 3)}, ${n(tr.fixedContext[1], 3)}]（无论 T=${T} 都是 2 维）`,
          ),
          trail: encTrail,
          figure: {
            kind: 'lines',
            xLabel: t('Encoder step', '编码步数'),
            yLabel: t('State coordinate', '编码状态分量'),
            x: encXs,
            series: [
              {
                name: t('c[0]: size/color mix', 'c[0]：大小/颜色混合通道'),
                values: tr.encoderStates.map((s) => n(s[0], 3)),
              },
              {
                name: t('c[1]: noun/action mix', 'c[1]：名词/动作混合通道'),
                values: tr.encoderStates.map((s) => n(s[1], 3)),
              },
            ],
            focus: T,
          },
        },
        {
          title: t('Decode word by word given c and the previous word', '凭着 c 和上一个词，条件概率选出下一个译词'),
          body: t(
            `At decoder step 2 (target "${step2.goldToken}"), the decoder sees ONLY its state, fixed note c, and the previous word it just received ("${isTeacher ? step2.fedTeacher : step2.fedFree}")—never the original words again. Switch Decoder mode to see step 2's probabilities shift.`,
            `到解码第 2 步（目标词 “${step2.goldToken}”）时，解码器只能看压缩笔记 c、自身状态与上一步送进来的词（当前输入为 “${isTeacher ? step2.fedTeacher : step2.fedFree}”），再也看不到原句词。切换解码模式即可对比概率如何偏移。`,
          ),
          formula: t(
            `P(y₂ | y₁="${isTeacher ? step2.fedTeacher : step2.fedFree}", c) → ${step2.goldToken}: ${n(goldProb2 * 100, 1)}%`,
            `条件概率 P(y₂ | y₁="${isTeacher ? step2.fedTeacher : step2.fedFree}", c) → 选中目标“${step2.goldToken}”概率 ${n(goldProb2 * 100, 1)}%`,
          ),
          trail: tr.steps.map((st) => ({
            label: t(`Dec ${st.step} (${isTeacher ? 'train' : 'infer'})`, `解码第 ${st.step} 步`),
            value: `${isTeacher ? st.fedTeacher : st.fedFree} → ${isTeacher ? st.predTeacher : st.predFree}`,
          })),
          figure: {
            kind: 'bars',
            label: t(
              `Step 2 candidate chances (${t(decodingModes[modeIdx][0], decodingModes[modeIdx][1])})`,
              `第 2 步候选译词概率（${t(decodingModes[modeIdx][0], decodingModes[modeIdx][1])}）`,
            ),
            labels: [...SEQ2SEQ_TARGET_CANDIDATES],
            values: activeProbs2.map((p) => n(p * 100, 1)),
          },
        },
        {
          title: t('Training (teacher forcing) vs real inference errors', '训练给“标准上一词” vs 真实推断喂“预测上一词”'),
          body: tracksDiverge
            ? t(
                `Step 1 missed "${tr.steps[0].goldToken}" and guessed "${tr.steps[0].predFree}". Under training ("teacher forcing"), step 2 still receives the true previous word "${tr.steps[1].fedTeacher}" (${teacherSeq}). Under real inference without answers, feeding back "${tr.steps[1].fedFree}" pulls the 3-step window off track (${freeSeq}).`,
                `当前第 1 步漏掉了 “${tr.steps[0].goldToken}” 而猜成 “${tr.steps[0].predFree}”。训练期“教学强制”在第 2 步仍喂标准上一词 “${tr.steps[1].fedTeacher}”（产出 ${teacherSeq}）；真实推断没有答案，把猜错的 “${tr.steps[1].fedFree}” 喂回下一步，使三步观察窗跑偏为 ${freeSeq}。`,
              )
            : t(
                `Under "${tr.source.join(' ')}" at r = ${n(carry, 2)}, step 1 gets "${tr.steps[0].predFree}" right, so training ("teacher forcing") and free-running inference stay identical across the 3-step window (${freeSeq}). Lower r on "big red cat" or switch to the 4-word sentence to watch an early mistake snowball.`,
                `在当前 “${tr.source.join(' ')}” 与 r = ${n(carry, 2)} 下，第 1 步猜中了 “${tr.steps[0].predFree}”，因此训练期“教学强制”与自主推断在三步观察窗内完全一致（${freeSeq}）。试试在 “big red cat” 上调低 r 或切到 4 词句，观察首步出错后如何滚雪球。`,
              ),
          formula: t(
            `Step 3 output: Teacher=${tr.steps[2].predTeacher}   vs   Free inference=${tr.steps[2].predFree}`,
            `第 3 步生成结果：教学强制=${tr.steps[2].predTeacher}   对比   自主推断=${tr.steps[2].predFree}`,
          ),
          figure: {
            kind: 'table',
            head: [
              t('Step', '解码步'),
              t('Gold', '目标'),
              t('Train input → pred (teacher forcing)', '训练期（喂真值）输入→输出'),
              t('Inference input → pred (free)', '推断期（喂自预测）输入→输出'),
            ],
            rows: tr.steps.map((st) => [
              st.step,
              st.goldToken,
              `${st.fedTeacher} → ${st.predTeacher}`,
              `${st.fedFree} → ${st.predFree}`,
            ]),
            highlight: 1,
          },
        },
        {
          title: t('The fixed-length bottleneck when sentences grow', '句子变长后，为什么固定尺寸笔记会装不下？'),
          body: t(
            `At carry r = ${n(carry, 2)}, sensitivity of the fixed 2D note c to word 1 is ${tr.retentionByLength[0].firstWordRetention} for "red cat" (2 words), ${tr.retentionByLength[1].firstWordRetention} for "big red cat" (3 words), and ${tr.retentionByLength[2].firstWordRetention} for "big red cat slept" (4 words). Because "red cat" opens with a different word, compare the shared-prefix 3-word and 4-word pair to isolate adding "slept": packing more words into one fixed vector crowds out early cues.`,
            `在编码保持率 r = ${n(carry, 2)} 下，固定 2 维笔记 c 对句首词的敏感度在 3 个样例句中依次为 ${tr.retentionByLength[0].firstWordRetention}（2 词 red cat）、${tr.retentionByLength[1].firstWordRetention}（3 词 big red cat）和 ${tr.retentionByLength[2].firstWordRetention}（4 词 big red cat slept）。由于 2 词样例的首词不同，这组对比并非严格单一变量长度证明，但对比同前缀的 3 词与 4 词句即可看见：再压入新词会继续挤弱开头线索。`,
          ),
          formula: t(
            `Word-1 sensitivity in c for "${tr.source.join(' ')}" (T=${T}): ${n(curRet, 4)}`,
            `当前样例 “${tr.source.join(' ')}”（T=${T}）句首词在 c 中的敏感度：${n(curRet, 4)}`,
          ),
          figure: {
            kind: 'bars',
            label: t('How much of word 1 survives into fixed vector c', '第 1 个词能有多少敏感度留进固定向量 c'),
            labels: tr.retentionByLength.map((item) => t(`${item.length} words`, `${item.length} 词`)),
            values: tr.retentionByLength.map((item) => item.firstWordRetention),
          },
        },
      ]
    },
    challenge: [
      'Switch to "big red cat" (3 words) and lower Memory carry r from 0.95 to 0.50. Why does free-running inference diverge more than teacher forcing at steps 2 and 3?',
      '切到 “big red cat”（3 词）并把编码保持率 r 从 0.95 降到 0.50。为什么第 2、3 步里自主推断比教学强制更容易跑偏？',
    ],
    answer: [
      'At r = 0.95 both modes emit big → red → cat. Lowering r to 0.50 weakens "big" inside c so step 1 guesses "red"; teacher forcing still feeds the true previous word ("big" then "red") to recover red → cat, whereas free-running feeds its own mistake and ends early at red → cat → <end>.',
      '当 r = 0.95 时两种模式都输出 big → red → cat；降到 0.50 后 c 里的 “big” 信号变弱，导致第 1 步猜成 “red”。教学强制在第 2、3 步仍喂标准上一词（先喂 big 再喂 red）从而拉回 red → cat，而自主推断把自己猜错的词继续喂下去，偏离成 red → cat → <end>。',
    ],
  },

  alignment: {
    controls: alignmentControls,
    frames(parameters: number[], t: Translate): Frame[] {
      const stepIdx = readOptionIndex(parameters, 0, alignmentControls[0])
      const sharpness = readParam(parameters, 1, alignmentControls[1])
      const modStrength = readParam(parameters, 2, alignmentControls[2])

      const full = runAlignment(sharpness, modStrength)
      const cur = full.steps[stepIdx]
      const bestSrcIdx = cur.weights.indexOf(Math.max(...cur.weights))

      const srcLabels = ALIGNMENT_SOURCE_GLOSSES.map((p) => t(p[0], p[1]))
      const weightTrail = ALIGNMENT_SOURCE_TOKENS.map((tok, i) => ({
        label: `${tok} (e=${n(cur.scores[i], 2)})`,
        value: `${n(cur.weights[i] * 100, 1)}%`,
      }))

      return [
        {
          title: t('Keep per-word source notes and score each one', '保留原句每个词的笔记，并顺步计算对齐分数'),
          body: t(
            `Instead of throwing away earlier hidden states, Bahdanau et al. (2014/2015) kept every word's encoder annotation h₁..h₃. At output step ${cur.outputStep} ("${cur.targetWord}"), decoder state s_{t-1} compares against each source note with fixed shared weights v_aᵀ tanh(W_a s_{t-1} + U_a h_i + b_a).`,
            `Bahdanau 等（2014/2015）不再丢弃中间状态，而是保留原句每个词的笔记 h₁..h₃。写到第 ${cur.outputStep} 个译词 “${cur.targetWord}” 时，用译码状态 s_{t-1} 和同一组固定权重 v_aᵀ tanh(W_a s_{t-1} + U_a h_i + b_a) 逐词打分。`,
          ),
          formula: t(
            `e_{${cur.outputStep},*} = [${cur.scores.map((s) => n(s, 3)).join(', ')}]   (top score: ${ALIGNMENT_SOURCE_TOKENS[bestSrcIdx]})`,
            `第 ${cur.outputStep} 步对齐分 e = [${cur.scores.map((s) => n(s, 3)).join(', ')}]（最高：${ALIGNMENT_SOURCE_TOKENS[bestSrcIdx]}）`,
          ),
          trail: weightTrail,
          figure: {
            kind: 'table',
            head: [
              t('Source word', '原句词'),
              t('Source note h_i', '保留的源笔记 h_i'),
              t(`Score e_{${cur.outputStep},i}`, `对齐分 e_{${cur.outputStep},i}`),
              t(`Weight α_{${cur.outputStep},i}`, `权重 α_{${cur.outputStep},i}`),
            ],
            rows: ALIGNMENT_SOURCE_TOKENS.map((_, i) => [
              srcLabels[i],
              `[${n(full.annotations[i][0], 2)}, ${n(full.annotations[i][1], 2)}]`,
              n(cur.scores[i], 3),
              `${n(cur.weights[i] * 100, 1)}%`,
            ]),
            highlight: bestSrcIdx,
          },
        },
        {
          title: t('Normalize scores into alignment weights summing to 1', '把对齐分数归一化成总和为 1 的提取份额'),
          body: t(
            `Turning raw scores into softmax weights α_{${cur.outputStep},i} gives [${cur.weights.map((w) => n(w * 100, 1) + '%').join(', ')}]. When translating French "le chat noir" → English "the black cat", step 2 ("black") jumps forward to source #3 ("noir")!`,
            `把分数归一化成占比 α_{${cur.outputStep},i} = [${cur.weights.map((w) => n(w * 100, 1) + '%').join(', ')}]。在把“le chat noir”译为“the black cat”时，第 2 步（black）必须跨过“chat”直接看第 3 个词“noir”！`,
          ),
          formula: t(
            `α_{${cur.outputStep},*} = exp(e)/Σexp(e) → sum = ${n(cur.weights.reduce((a, b) => a + b, 0), 3)}`,
            `归一化权重 α_{${cur.outputStep},*} → 总和 = ${n(cur.weights.reduce((a, b) => a + b, 0), 3)}`,
          ),
          trail: weightTrail,
          figure: {
            kind: 'bars',
            label: t(
              `Alignment weights α (%) when writing "${cur.targetWord}"`,
              `写到 “${cur.targetWord}” 时对原句各词的取用权重 α (%)`,
            ),
            labels: srcLabels,
            values: cur.weights.map((w) => n(w * 100, 1)),
          },
        },
        {
          title: t('Blend the selected notes into readout c_t', '按权重混出这一步专属的上下文读出 c_t'),
          body: t(
            `Multiplying each h_i by α_{${cur.outputStep},i} and adding coordinates yields readout c_${cur.outputStep} = [${n(cur.readout[0], 3)}, ${n(cur.readout[1], 3)}]. Unlike naive translation, every output step mixes a fresh custom context instead of reusing one frozen vector.`,
            `用权重分别乘上每个 h_i 再按维相加，得到这一步专属的读出向量 c_${cur.outputStep} = [${n(cur.readout[0], 3)}, ${n(cur.readout[1], 3)}]。译码器不再共用死板的一份笔记，而是每步按需混音。`,
          ),
          formula: `c_${cur.outputStep} = Σ α_{${cur.outputStep},i} h_i = [${n(cur.readout[0], 3)}, ${n(cur.readout[1], 3)}]`,
          trail: [
            ...weightTrail,
            { label: `c_${cur.outputStep}`, value: `[${n(cur.readout[0], 3)}, ${n(cur.readout[1], 3)}]` },
          ],
          figure: {
            kind: 'bars',
            label: t(`Blended context readout c_${cur.outputStep} coordinates`, `加权读出 c_${cur.outputStep} 的两个坐标值`),
            labels: [
              t('dim 1 (role/color)', '第 1 维 (修饰/词性)'),
              t('dim 2 (noun focus)', '第 2 维 (核心名词)'),
            ],
            values: [n(cur.readout[0], 3), n(cur.readout[1], 3)],
          },
        },
        {
          title: t('Full alignment matrix & historical simplifications', '完整词序对齐矩阵与历史简化说明'),
          body: t(
            "Scanning all 3 rows reveals the crossing reorder where each row's largest share falls: (the→le), (black→noir), (cat→chat)—while every row still blends all three source notes into c_t. Simplifications here: this 2D toy hand-sets both the source annotations h_i and decoder states s_{t-1}, fixes shared additive weights (W_a, U_a, b_a, v_a), and shows alignment weights without running a translation generator—staying strictly in Bahdanau et al. (2014/2015), where reading and writing are still recurrent loops.",
            '把三步拼成矩阵可以看到每行最大份额构成的词序交叉：(the→le)、(black→noir)、(cat→chat)，但每步读出 c_t 仍由三个原词按权重共同混出，并非只看一个词。历史简化说明：此 2 维玩具手工设定了源笔记 h_i 与译码状态 s_{t-1}，固定了跨步共用的加法参数 (W_a, U_a, b_a, v_a)，且仅演示对齐与加权读出而不运行译文生成；它停留在 2014/2015 年的循环对齐思想，前后读写仍依赖逐词循环。',
          ),
          formula: t(
            `Largest-share source per row (all 3 blend into c_t): step 1→${full.matrix[0].indexOf(Math.max(...full.matrix[0])) + 1}, step 2→${full.matrix[1].indexOf(Math.max(...full.matrix[1])) + 1}, step 3→${full.matrix[2].indexOf(Math.max(...full.matrix[2])) + 1}`,
            `各行最大份额原词（三词均参与加权）：第1步→第${full.matrix[0].indexOf(Math.max(...full.matrix[0])) + 1}词，第2步→第${full.matrix[1].indexOf(Math.max(...full.matrix[1])) + 1}词，第3步→第${full.matrix[2].indexOf(Math.max(...full.matrix[2])) + 1}词`,
          ),
          figure: {
            kind: 'grid',
            label: t(
              'Alignment shares α_{t,i} (rows: output · cols: source)',
              '对齐份额矩阵 α_{t,i}（行：输出 · 列：原句）',
            ),
            rowLabels: [...ALIGNMENT_TARGET_TOKENS],
            columnLabels: [...ALIGNMENT_SOURCE_TOKENS],
            activeLegend: t(
              'Each outline marks the largest share in a row. All three source notes contribute.',
              '每行边框圈出份额最大的词，三个原词的笔记都参与计算。',
            ),
            values: full.matrix,
            active: [
              [0, full.matrix[0].indexOf(Math.max(...full.matrix[0]))],
              [1, full.matrix[1].indexOf(Math.max(...full.matrix[1]))],
              [2, full.matrix[2].indexOf(Math.max(...full.matrix[2]))],
            ],
          },
        },
      ]
    },
    challenge: [
      'Even with Bahdanau additive alignment looking back at every source word, what part of the computation still has to wait word by word?',
      '即使有了 Bahdanau 加法对齐，模型每步都能回看原句全部词，哪一部分计算仍然必须从左到右一格一格排队？',
    ],
    answer: [
      'Both creating the source annotations h_1..h_T and stepping the decoder state s_t forward still rely on recurrent loops over time.',
      '编码端逐词生成源笔记 h_1..h_T 与解码端逐词推进状态 s_t，依然都需要按时间步排队执行循环连接。',
    ],
  },
}
