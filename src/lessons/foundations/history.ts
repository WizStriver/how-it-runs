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
  sums: Vec2[]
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
    const sums: Vec2[] = []
    const derivs: Vec2[] = []
    for (let t = 0; t < tokens.length; t += 1) {
      const word = tokens[t]
      const base = RECURRENT_VOCAB[word] ?? [0, 0]
      const x0 = base[0] + (t === 0 ? firstWordDelta : 0)
      const x1 = base[1]
      const prev = states[t]
      const z0 = x0 + wh00 * prev[0] + wh01 * prev[1]
      const z1 = x1 + wh10 * prev[0] + wh11 * prev[1]
      sums.push([z0, z1])
      const h0 = Math.tanh(z0)
      const h1 = Math.tanh(z1)
      states.push([h0, h1])
      derivs.push([1 - h0 * h0, 1 - h1 * h1])
    }
    return { states, derivs, sums }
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
    sums: baseRun.sums,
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
  logits: number[]
  previousWord: Vec2
  scoreTerms: [number, number][][]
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
  // Each pair is [fixed multiplier, input]. The final pair contributes the bias.
  // The drawing and probability calculation read exactly the same terms.
  const inputs = [...context, s0, s1, ...pw, 1]
  const scoreTerms: [number, number][][] = [
    [-2.2, 0, -0.7, 0, -1.4, -1.6, -0.45],
    [0.7, 0, 0, 0, -2.1, -0.7, 0.35],
    [0, 0.5, 0, 0, 1.8, -1.3, -0.15],
    [0, -0.3, 0, 0, -0.2, 2, -0.95],
  ].map(column => column.map((weight, i): [number, number] => [weight, inputs[i]]))
  const logits = scoreTerms.map(terms => terms.reduce((sum, [w, x]) => sum + w * x, 0))
  const probs = softmax(logits)
  const bestIdx = probs.indexOf(Math.max(...probs))
  return {
    logits, previousWord: pw, scoreTerms,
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
  retentionByLength: { length: number; firstWordRetention: number; base: number; nudged: number }[]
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
    return { length: seq.length, firstWordRetention: n(sens, 4), base: e0.context[0], nudged: ep.context[0] }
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

export function alignmentTerms(sPrev: Vec2, h: Vec2) {
  // Fixed Bahdanau additive scorer: e_{t,i} = v_a^T tanh(W_a s_{t-1} + U_a h_i + b_a)
  // where v_a = [sharpness, sharpness, sharpness] is shared across every step t and position i.
  const terms: number[] = []
  for (let k = 0; k < 3; k += 1) {
    const pre =
      ALIGNMENT_WA[k][0] * sPrev[0] +
      ALIGNMENT_WA[k][1] * sPrev[1] +
      ALIGNMENT_UA[k][0] * h[0] +
      ALIGNMENT_UA[k][1] * h[1] +
      ALIGNMENT_BA[k]
    terms.push(pre)
  }
  return terms
}

export function alignmentScore(sPrev: Vec2, h: Vec2, sharpness: number): number {
  return alignmentTerms(sPrev, h).reduce((total, pre) => total + sharpness * Math.tanh(pre), 0)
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
    frames(parameters: number[], t: Translate, inspected: Record<number, number> = {}): Frame[] {
      const axis = inspected[2] ?? 0
      const sentIdx = readOptionIndex(parameters, 0, recurrentControls[0])
      const carry = readParam(parameters, 1, recurrentControls[1])
      const deltaX1 = readParam(parameters, 2, recurrentControls[2])

      const tokens = RECURRENT_SENTENCES[sentIdx]
      const traces = RECURRENT_SENTENCES.map((words) => runRecurrent(words, carry, deltaX1))
      const [forwardPair, reversedPair] = traces
      const curTrace = traces[sentIdx]

      const stepIndices = curTrace.states.map((_, idx) => idx)
      const T = tokens.length
      const stateTrail = curTrace.states.map((st, idx) => ({
        label: idx === 0 ? 'h₀' : `h_${idx} (${tokens[idx - 1]})`,
        value: `[${n(st[0], 3)}, ${n(st[1], 3)}]`,
      }))

      const previous = curTrace.states[T - 1]
      const finalWord = RECURRENT_VOCAB[tokens[T - 1]]
      const pathLabels = tokens.map((w, idx) => `${idx + 1}:${w}`)

      return [
        {
          title: t('Why counting words loses who bit whom', '为什么只数词数会弄混“谁咬了谁”？'),
          body: t(
            `Who got bitten? We assigned dog [−1, 0], bites [0, 1] and cat [1, 0]. Adding the three pairs gives [0, 1] in either order. Compare the last column instead. It shows what a reader remembers after taking one word at a time.`,
            `谁被咬了？我们先给 dog 写 [−1, 0]、bites 写 [0, 1]、cat 写 [1, 0]。无论怎样交换猫和狗，把三组数相加都是 [0, 1]。再看最后一列，逐词读完留下的记忆还能分清这两句吗？`,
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
            rows: traces.map((trace) => [
              trace.tokens.join(' '),
              '[' + trace.bagSum.join(', ') + ']',
              '[' + trace.states[trace.tokens.length].map((v) => n(v, 3)).join(', ') + ']',
            ]),
            highlight: sentIdx,
          },
        },
        {
          title: t('How a hidden state carries context step by step', '隐藏状态怎样把上一个词的信息带到下一步？'),
          body: t(
            `Start with a blank note [0, 0]. Read “${tokens[0]}” and take its first number ${RECURRENT_VOCAB[tokens[0]][0]}. The S-shaped curve tanh squeezes it into (−1, 1), giving ${n(curTrace.states[1][0])}. Pick the next word to see it share the note with the previous word.`,
            `先拿一张空白笔记 [0, 0]。读到 ${tokens[0]}，取它的第一个数 ${RECURRENT_VOCAB[tokens[0]][0]}。S 形曲线 tanh 会把数压进 (−1, 1) 之间，得到 ${n(curTrace.states[1][0])}。再点下一个词，看看笔记怎样把新旧信息合起来。`,
          ),
          formula: `hₜ = tanh(xₜ + W_h hₜ₋₁)   →   h_${T} = [${n(curTrace.states[T][0], 3)}, ${n(curTrace.states[T][1], 3)}]`,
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
          title: t('Use one recipe at every word', '读每个词都用同一张配方'),
          body: t(
            `Use the same recipe for every new word. Start with the new word’s number and add ${n(carry,1)} times the matching number on the old note. Only the first sum takes one extra term, 0.15 times the old second number. Squeeze the sum with tanh. The same multipliers are reused at all ${T} steps. That reuse is the recurrent part.`,
            `每读一个词都用同一张配方。新词的每个数都加上旧笔记对应项的 ${n(carry,1)} 倍。只有第一个和要额外加上旧笔记第二项的 0.15 倍。用 tanh 把总和压一下。读完 ${T} 个词，这张配方用了 ${T} 次，这就是这里的循环。`,
          ),
          formula: `h_${T}[${axis}] ≈ tanh(${finalWord[axis]} + ${n(carry,1)} × (${n(previous[axis])})${axis ? "" : ` + 0.15 × (${n(previous[1])})`}) ≈ ${n(curTrace.states[T][axis])}`,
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
            `Change only the first number of “${tokens[0]}” by ${n(deltaX1, 2)}. At the very end the first number moves by ${n(curTrace.perturbedDeltaH0,4)}. The bars estimate how strongly each word still affects that last number. Set the carry to 0 and watch the first bar vanish.`,
            `只给首词 ${tokens[0]} 的第一个数加 ${n(deltaX1,2)}。读到句尾，第一个数改变了 ${n(curTrace.perturbedDeltaH0,4)}。柱子越高，说明轻推那个位置对句尾影响越大。把延续权重调到 0，看看第一根柱子会怎样。`,
          ),
          detail: {
            title: t('What do the bars measure?', '每根柱子量的是什么？'),
            body: t(
              `A bar gives the local slope for the final memory when that word changes slightly. Each hop multiplies by the carry weight and the squeeze slope (1 − h²). For the first word we estimate a change of ${n(curTrace.analyticGradX1,4)} × ${n(deltaX1,2)} ≈ ${n(curTrace.analyticGradX1 * deltaX1,4)}. A larger push can bend away from this estimate.`,
              `每根柱子是轻推该词时，最终记忆跟着变化的局部斜率。每走一步都要乘上延续权重和压缩曲线的斜率 (1 − h²)。首词的影响估计是 ${n(curTrace.analyticGradX1,4)} × ${n(deltaX1,2)} ≈ ${n(curTrace.analyticGradX1 * deltaX1,4)}。拨动越大，实测值越可能偏离这个估计。`,
            ),
          },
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
    frames(parameters: number[], t: Translate, inspected: Record<number, number> = {}, position = 0): Frame[] {
      const turn = inspected[2] ?? 1
      const srcIdx = readOptionIndex(parameters, 0, translationControls[0])
      const modeIdx = readOptionIndex(parameters, 1, translationControls[1])
      const carry = readParam(parameters, 2, translationControls[2])

      const tr = runTranslation(srcIdx, carry)
      const isTeacher = modeIdx === 0
      const T = tr.source.length
      const encXs = tr.encoderStates.map((_, idx) => idx)

      const step2 = tr.steps[1]
      const activeProbs2 = isTeacher ? step2.probsTeacher : step2.probsFree
      const operation = inspected[1] ?? 0
      const candidate = Math.floor((operation - 3) / 2)
      const fed = isTeacher ? step2.fedTeacher : step2.fedFree
      const show = (v: Vec2) => '[' + v.map(x => n(x, 4)).join(', ') + ']'
      const i = Math.min(position, T)
      const word = tr.source[i - 1]
      const old = tr.encoderStates[i - 1]
      const current = tr.encoderStates[i]
      const context = `c = h_${T} ≈ ${show(tr.fixedContext)}`
      const s1 = decodeStep(tr.fixedContext, '<start>', tr.fixedContext)
      const s2 = decodeStep(s1.nextState, fed, tr.fixedContext)
      const curRet = tr.retentionByLength[srcIdx].firstWordRetention
      const teacherSeq = tr.steps.map((st) => st.predTeacher).join(' → ')
      const freeSeq = tr.steps.map((st) => st.predFree).join(' → ')
      const tracksDiverge = tr.steps.some((st) => st.predTeacher !== st.predFree)

      const encTrail = tr.encoderStates.map((st, idx) => ({
        label: idx === 0 ? 'h₀' : `h_${idx} (${tr.source[idx - 1]})`,
        value: show(st),
      }))

      return [
        {
          title: t('Encode the source into one fixed-size note c', '把整句原话压成一份固定长度的笔记 c'),
          body: t(
            `Ask one reader to read “${tr.source.join(" ")}” and pass only the final note to a writer. After ${T} words, it still has just two numbers. To make missing words easy to spot, the writer tries to copy the first three outputs, including an end mark if the sentence is short.`,
            `让一个人读完「${tr.source.join(" ")}」，只把最后一张笔记递给写的人。读了 ${T} 个词，笔记上仍只有两个数。为了看清哪里会漏词，先做一道抄写题。只观察前三次输出，短句写完就写结束标记。`,
          ),
          detail: i ? {
            title: t(`How does “${word}” change the note?`, `读到 ${word} 时，笔记怎么变？`),
            body: t(
              `We gave “${word}” the pair ${show(SEQ2SEQ_SOURCE_VECS[word])}. To each number add ${carry} times its partner on the old note ${show(old)}. Apply tanh to each sum to keep it between −1 and 1. The new note is ${show(current)}.`,
              `给 ${word} 预先填的两个数是 ${show(SEQ2SEQ_SOURCE_VECS[word])}。把旧笔记 ${show(old)} 的两个数分别乘 ${carry}，加到对应位置。用 tanh 把每个和压到 −1 和 1 之间，得到新笔记 ${show(current)}。`,
            ),
          } : {
            title: t('Why start with two zeros?', '为什么从两个零开始？'),
            body: t(
              `We chose a blank note [0, 0]. Tap “${tr.source[0]}” below the graph. The first word supplies both numbers because multiplying a blank note by ${carry} still gives zero.`,
              `我们约定用 [0, 0] 表示空白笔记。点图下的 ${tr.source[0]}。空白笔记乘 ${carry} 仍是零，所以第一次相加的两个数都来自这个词。`,
            ),
          },
          formula: (i
            ? `${word} · h_${i} ≈ tanh(${show(SEQ2SEQ_SOURCE_VECS[word])} + ${carry} × ${show(old)}) ≈ ${show(current)}`
            : 'h₀ = [0, 0]') + ' · ' + t('Final note ', '最后交给写作者的笔记 ') + context,
          trail: encTrail,
          figure: {
            kind: 'lines',
            xLabel: t('Encoder step', '编码步数'),
            yLabel: t('State coordinate', '编码状态分量'),
            x: encXs,
            series: [
              {
                name: t('h[0] · first number', 'h[0] · 第一个数'),
                values: tr.encoderStates.map((s) => n(s[0], 4)),
              },
              {
                name: t('h[1] · second number', 'h[1] · 第二个数'),
                values: tr.encoderStates.map((s) => n(s[1], 4)),
              },
            ],
            focus: T,
          },
        },
        {
          title: t('Choose the second word from the note', '照着笔记选第二个词'),
          body: t(
            `Keep c, the reader’s final note. Start the writer with s₀ = c and the blank word <start>. For the second turn use “${fed}” from ${isTeacher ? 'the reference' : 'the first guess'}. The writer has its own word table. In our example red can have different numbers when reading and writing.`,
            `把读完原句时的笔记 c 留在手边。写作者从 s₀ = c 开始，第一步输入空白起始符 <start>，第二步才用${isTeacher ? '参考答案' : '自己第一次猜的'} ${fed}。读和写各有一张词表，所以同一个 red 在两张表里可以有不同的数。`,
          ),
          formula: operation === 0 ? `s₀ = c · <start> = [0, 0] → s₁ ≈ ${show(s1.nextState)}`
            : operation === 1 ? `s₁ ≈ ${show(s1.nextState)} · ${fed} = ${show(s2.previousWord)} → s₂ ≈ ${show(s2.nextState)}`
            : operation === 2 ? `[${SEQ2SEQ_TARGET_CANDIDATES.join(', ')}] ≈ [${s2.logits.map(x => n(x, 4)).join(', ')}]`
            : `P(${SEQ2SEQ_TARGET_CANDIDATES[candidate]} | ${fed}, c) ≈ ${n(activeProbs2[candidate] * 100, 2)}%`,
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
          title: t('Who supplies the previous word?', '上一个词由谁来给？'),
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
            `Step ${turn + 1} · Teacher → ${tr.steps[turn].predTeacher}   Free inference → ${tr.steps[turn].predFree}`,
            `第 ${turn + 1} 步 · 教学强制 → ${tr.steps[turn].predTeacher}   自主推断 → ${tr.steps[turn].predFree}`,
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
            highlight: turn,
          },
        },
        {
          title: t('Does the beginning fade as we add words?', '再加一个词，开头的影响还剩多少？'),
          body: t(
            `Add 0.0001 to the first coordinate of the opening word. Measure how far the final note moves and divide by 0.0001. A shorter bar means the hint mattered less. Compare the last two bars. They start with the same words and only one adds “slept”.`,
            `给首词的第一个坐标加 0.0001。量一下最终笔记移动了多远，再除以 0.0001。柱子越短，开头的影响越小。对比后两根柱子，两句开头完全一样，只差句尾的 slept。`,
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
    frames(parameters: number[], t: Translate, inspected: Record<number, number> = {}): Frame[] {
      const source = inspected[1] ?? 0
      const axis = inspected[2] ?? 0
      const stepIdx = readOptionIndex(parameters, 0, alignmentControls[0])
      const sharpness = readParam(parameters, 1, alignmentControls[1])
      const modStrength = readParam(parameters, 2, alignmentControls[2])

      const full = runAlignment(sharpness, modStrength)
      const cur = full.steps[stepIdx]
      const bestSrcIdx = cur.weights.indexOf(Math.max(...cur.weights))

      const amounts = cur.scores.map((score) => Math.exp(score))
      const total = amounts.reduce((sum, amount) => sum + amount, 0)
      const srcLabels = ALIGNMENT_SOURCE_GLOSSES.map((p) => t(p[0], p[1]))
      const weightTrail = ALIGNMENT_SOURCE_TOKENS.map((tok, i) => ({
        label: `${tok} (e=${n(cur.scores[i], 2)})`,
        value: `${n(cur.weights[i] * 100, 1)}%`,
      }))

      return [
        {
          title: t('Which word tells us the color?', '哪个词告诉我们颜色？'),
          body: t(
            `French puts the color last in “le chat noir”. Which note would you check to write “${cur.targetWord}”? We supplied two numbers for each source word and two for the writer’s previous state. The same scoring rule compares each note with that state. Find the highest score.`,
            `法语 le chat noir 把颜色放在最后。要写出 ${cur.targetWord}，你会先看哪一张笔记？我们给原文每个词、写作者上一步的状态都预填了两个数。用同一套规则把每张笔记和这个状态比一比，找出最高分。`,
          ),
          detail: {
            title: t('How is the score made?', '分数是怎样算的？'),
            body: t(
              `The old writing state is [${cur.decoderState.join(', ')}]. Combine it with a source note three ways using fixed weights, squeeze each sum with tanh, then add the three results and multiply by the sharpness ${n(sharpness,1)}. In the paper this is additive alignment, e = vᵀ tanh(Ws + Uh + b).`,
              `上一步的写作状态是 [${cur.decoderState.join(', ')}]。用固定的乘数把它和一张笔记按三种配方组合，各自用 tanh 压缩，再相加，乘上锐度 ${n(sharpness,1)}。这就是论文里的加法对齐，写成 e = vᵀ tanh(Ws + Uh + b)。`,
            ),
          },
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
            highlight: Math.floor((inspected[0] ?? 0) / (ALIGNMENT_WA.length + 1)),
          },
        },
        {
          title: t('Split 100% among three notes', '把 100% 分给三张笔记'),
          body: t(
            `Give each score a positive amount with exp, then divide by the total. This splits 100% among all three notes. For “${cur.targetWord}”, the largest share goes to “${ALIGNMENT_SOURCE_TOKENS[bestSrcIdx]}”. Try another writing step and check who gets the largest share now.`,
            `把每个分数用指数函数 exp 变成正数，再各自除以总和，这就把 100% 分给了三张笔记。写 ${cur.targetWord} 时，${ALIGNMENT_SOURCE_TOKENS[bestSrcIdx]} 分到最多。换到下一步，再看看谁分得最多。`,
          ),
          formula: `α(${ALIGNMENT_SOURCE_TOKENS[source]}) ≈ ${n(amounts[source], 4)} ÷ ${n(total, 4)} ≈ ${n(cur.weights[source] * 100, 2)}%`,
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
          title: t('Take a little from every note', '从三张笔记中各取一份'),
          body: t(
            `Take each note in proportion to its share. Multiply each first coordinate by its share and add, then repeat for the second coordinate. You get two numbers for this writing step. Changing the step changes the mixture.`,
            `每张笔记有多少份额，就从它的两个数里各取多少。把三个词的第一个数乘上各自的份额，再相加。对第二个数也这样做。换一个写作步骤，看看重新混合的结果。`,
          ),
          formula: `c_${cur.outputStep}[${axis}] ≈ ${cur.weights.map((w, i) => `(${n(w, 4)} × ${n(full.annotations[i][axis], 3)})`).join(' + ')} ≈ ${n(cur.readout[axis], 4)}`,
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
          title: t('Follow the swap in word order', '顺着方框看词序怎么变'),
          body: t(
            `Read the outlined cells from top to bottom. The English words draw most from French positions 1, 3, then 2. That swap explains how “black” can come before “cat”. Each row still uses all three notes. This model shows the reading step with hand-set numbers. It does not generate a translation.`,
            `从上往下读框起来的格子。三个英文词最依赖的法语位置依次是 1、3、2。调换这两个位置，就知道为什么 black 能写在 cat 前面。三张笔记每次都参与。这个循环对齐实验用手填的数演示回看原文，译词已事先给定。`,
          ),
          formula: t(
            `Largest-share source per row (all 3 blend into cₜ): step 1→${full.matrix[0].indexOf(Math.max(...full.matrix[0])) + 1}, step 2→${full.matrix[1].indexOf(Math.max(...full.matrix[1])) + 1}, step 3→${full.matrix[2].indexOf(Math.max(...full.matrix[2])) + 1}`,
            `各行最大份额原词（三词均参与加权）：第1步→第${full.matrix[0].indexOf(Math.max(...full.matrix[0])) + 1}词，第2步→第${full.matrix[1].indexOf(Math.max(...full.matrix[1])) + 1}词，第3步→第${full.matrix[2].indexOf(Math.max(...full.matrix[2])) + 1}词`,
          ),
          figure: {
            kind: 'grid',
            label: t(
              'Alignment shares αₜᵢ (rows: output · cols: source)',
              '对齐份额矩阵 αₜᵢ（行：输出 · 列：原句）',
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
