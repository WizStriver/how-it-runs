import { op, fmt, sumTerms } from './working'
import { bookCard } from './catalog'
// @Author: XieBaoBin

import {
  n,
  sigmoid,
  type Frame,
  type Knob,
  type Pair,
  type Translate,
  type Unit,
} from './types.ts'

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, value))
}

function readParam(
  parameters: readonly number[],
  index: number,
  knob: Knob,
): number {
  const raw = index < parameters.length ? parameters[index] : knob.initial
  return clamp(raw, knob.min, knob.max)
}

function readOptionIndex(
  parameters: readonly number[],
  index: number,
  knob: Knob,
): number {
  const count = knob.options?.length ?? 1
  const raw = index < parameters.length ? parameters[index] : knob.initial
  if (!Number.isFinite(raw)) return Math.round(knob.initial)
  return Math.min(count - 1, Math.max(0, Math.round(raw)))
}

export interface Forward221 {
  a1: [number, number]
  z2: [number, number]
  a2: [number, number]
  sp2: [number, number]
  z3: number
  a3: number
  sp3: number
}

export interface Backprop221 extends Forward221 {
  cost: number
  dCda3: number
  delta3: number
  delta2: [number, number]
  gradB3: number
  gradW3: [number, number]
  gradB2: [number, number]
  gradW2: [[number, number], [number, number]]
}

export type Mat2x2 = [[number, number], [number, number]]
export type Vec2 = [number, number]

export const DEFAULT_W2: Mat2x2 = [
  [0.8, -0.5],
  [-0.4, 0.9],
]
export const DEFAULT_B2: Vec2 = [0.1, -0.2]
export const DEFAULT_W3: Vec2 = [1.25, -0.6]
export const DEFAULT_B3 = 0.0

export const MINI_BATCH_POOL: readonly { x: Vec2; y: number }[] = [
  { x: [1.0, 0.4], y: 0.9 },
  { x: [0.2, 0.9], y: 0.1 },
  { x: [0.8, -0.3], y: 0.85 },
  { x: [-0.5, 0.7], y: 0.2 },
]

export function sigmoidPrime(z: number): number {
  const s = sigmoid(z)
  return s * (1 - s)
}

export function forward221(
  x1: number,
  x2: number,
  w2: Mat2x2,
  b2: Vec2,
  w3: Vec2,
  b3: number,
): Forward221 {
  const z2_0 = w2[0][0] * x1 + w2[0][1] * x2 + b2[0]
  const z2_1 = w2[1][0] * x1 + w2[1][1] * x2 + b2[1]
  const a2_0 = sigmoid(z2_0)
  const a2_1 = sigmoid(z2_1)
  const z3 = w3[0] * a2_0 + w3[1] * a2_1 + b3
  const a3 = sigmoid(z3)

  return {
    a1: [x1, x2],
    z2: [z2_0, z2_1],
    a2: [a2_0, a2_1],
    sp2: [sigmoidPrime(z2_0), sigmoidPrime(z2_1)],
    z3,
    a3,
    sp3: sigmoidPrime(z3),
  }
}

function traceForward(t: Translate, p: Forward221, w2: Mat2x2, b2: Vec2, w3: Vec2, b3: number) {
  return [
    ...p.a2.map((a,i) => op(t('Judge ', '评委 ') + (i + 1),
      `σ(${fmt(w2[i][0])} × (${p.a1[0]}) + (${fmt(w2[i][1])}) × (${p.a1[1]}) + (${fmt(b2[i])}))`, a)),
    op(t('Guess','猜测'), `σ(${fmt(w3[0])} × ${fmt(p.a2[0])} + (${fmt(w3[1])}) × ${fmt(p.a2[1])} + (${fmt(b3)}))`, p.a3),
  ]
}

export function backprop221(
  x1: number,
  x2: number,
  y: number,
  w2: Mat2x2,
  b2: Vec2,
  w3: Vec2,
  b3: number,
): Backprop221 {
  const fwd = forward221(x1, x2, w2, b2, w3, b3)
  const dCda3 = fwd.a3 - y
  const cost = 0.5 * dCda3 * dCda3
  const delta3 = dCda3 * fwd.sp3
  const delta2_0 = w3[0] * delta3 * fwd.sp2[0]
  const delta2_1 = w3[1] * delta3 * fwd.sp2[1]

  return {
    ...fwd,
    cost,
    dCda3,
    delta3,
    delta2: [delta2_0, delta2_1],
    gradB3: delta3,
    gradW3: [fwd.a2[0] * delta3, fwd.a2[1] * delta3],
    gradB2: [delta2_0, delta2_1],
    gradW2: [
      [x1 * delta2_0, x2 * delta2_0],
      [x1 * delta2_1, x2 * delta2_1],
    ],
  }
}

export interface MiniBatchStepResult {
  beforeCost: number
  afterCost: number
  perSample: Backprop221[]
  avgGradW2: Mat2x2
  avgGradB2: Vec2
  avgGradW3: Vec2
  avgGradB3: number
  w2Next: Mat2x2
  b2Next: Vec2
  w3Next: Vec2
  b3Next: number
}

export function minibatchStep221(
  samples: readonly { x: Vec2; y: number }[],
  w2: Mat2x2,
  b2: Vec2,
  w3: Vec2,
  b3: number,
  eta: number,
): MiniBatchStepResult {
  const m = samples.length
  const perSample = samples.map((s) =>
    backprop221(s.x[0], s.x[1], s.y, w2, b2, w3, b3),
  )
  const beforeCost = perSample.reduce((sum, item) => sum + item.cost, 0) / m

  let gw200 = 0
  let gw201 = 0
  let gw210 = 0
  let gw211 = 0
  let gb20 = 0
  let gb21 = 0
  let gw30 = 0
  let gw31 = 0
  let gb3 = 0

  for (const item of perSample) {
    gw200 += item.gradW2[0][0]
    gw201 += item.gradW2[0][1]
    gw210 += item.gradW2[1][0]
    gw211 += item.gradW2[1][1]
    gb20 += item.gradB2[0]
    gb21 += item.gradB2[1]
    gw30 += item.gradW3[0]
    gw31 += item.gradW3[1]
    gb3 += item.gradB3
  }

  const avgGradW2: Mat2x2 = [
    [gw200 / m, gw201 / m],
    [gw210 / m, gw211 / m],
  ]
  const avgGradB2: Vec2 = [gb20 / m, gb21 / m]
  const avgGradW3: Vec2 = [gw30 / m, gw31 / m]
  const avgGradB3 = gb3 / m

  const w2Next: Mat2x2 = [
    [w2[0][0] - eta * avgGradW2[0][0], w2[0][1] - eta * avgGradW2[0][1]],
    [w2[1][0] - eta * avgGradW2[1][0], w2[1][1] - eta * avgGradW2[1][1]],
  ]
  const b2Next: Vec2 = [b2[0] - eta * avgGradB2[0], b2[1] - eta * avgGradB2[1]]
  const w3Next: Vec2 = [w3[0] - eta * avgGradW3[0], w3[1] - eta * avgGradW3[1]]
  const b3Next = b3 - eta * avgGradB3

  const afterCost =
    samples.reduce(
      (sum, s) =>
        sum +
        backprop221(s.x[0], s.x[1], s.y, w2Next, b2Next, w3Next, b3Next).cost,
      0,
    ) / m

  return {
    beforeCost,
    afterCost,
    perSample,
    avgGradW2,
    avgGradB2,
    avgGradW3,
    avgGradB3,
    w2Next,
    b2Next,
    w3Next,
    b3Next,
  }
}

export interface PathSensitivity {
  dxToZ2: number
  dz2ToA2: number
  da2ToZ3: number
  dz3ToA3: number
  da3ToC: number
  totalGrad: number
}

export function pathSensitivityW211(
  x1: number,
  x2: number,
  y: number,
  w2: Mat2x2,
  b2: Vec2,
  w3: Vec2,
  b3: number,
): PathSensitivity {
  const bp = backprop221(x1, x2, y, w2, b2, w3, b3)
  const dxToZ2 = x1
  const dz2ToA2 = bp.sp2[0]
  const da2ToZ3 = w3[0]
  const dz3ToA3 = bp.sp3
  const da3ToC = bp.dCda3
  const totalGrad = dxToZ2 * dz2ToA2 * da2ToZ3 * dz3ToA3 * da3ToC
  return { dxToZ2, dz2ToA2, da2ToZ3, dz3ToA3, da3ToC, totalGrad }
}

export function paramCountForMLP(
  inputDim: number,
  hiddenWidth: number,
  hiddenLayers: number,
  outputDim: number,
): number {
  let params = inputDim * hiddenWidth + hiddenWidth
  for (let l = 1; l < hiddenLayers; l += 1) {
    params += hiddenWidth * hiddenWidth + hiddenWidth
  }
  params += hiddenWidth * outputDim + outputDim
  return params
}

// ---------------------------------------------------------------------------
// Unit 1: Matrix forward pass, two cost assumptions, Hadamard product
// ---------------------------------------------------------------------------

const matrixForwardControls: Knob[] = [
  { label: ['Input x₁', '输入 x₁'], min: -1, max: 2, step: 0.25, initial: 1 },
  {
    label: ['Weight w³₁₁', '输出权重 w³₁₁'],
    min: -2,
    max: 2,
    step: 0.25,
    initial: 1.25,
  },
  { label: ['Target y', '目标值 y'], min: 0, max: 1, step: 0.1, initial: 0.9 },
]

// ---------------------------------------------------------------------------
// Unit 2: BP1–BP4 and chain-rule proof
// ---------------------------------------------------------------------------

const bpEquationsControls: Knob[] = [
  {
    label: ['Weight w³₁₁', '输出权重 w³₁₁'],
    min: -2,
    max: 2,
    step: 0.25,
    initial: 1.25,
  },
  {
    label: ['Bias b³₁', '输出偏置 b³₁'],
    min: -3,
    max: 3,
    step: 0.5,
    initial: 0,
  },
  { label: ['Target y', '目标值 y'], min: 0, max: 1, step: 0.1, initial: 0.9 },
]

// ---------------------------------------------------------------------------
// Unit 3: Mini-batch backprop algorithm, pseudocode, and SGD step
// ---------------------------------------------------------------------------

const batchSizeOptions: Pair[] = [
  ['1 sample', '1 个样本'],
  ['2 samples', '2 个样本'],
  ['4 samples', '4 个样本'],
]

const minibatchControls: Knob[] = [
  {
    label: ['Learning rate η', '学习率 η'],
    min: 0.1,
    max: 4.0,
    step: 0.1,
    initial: 0.8,
  },
  {
    label: ['Mini-batch size m', '小批量大小 m'],
    min: 0,
    max: batchSizeOptions.length - 1,
    step: 1,
    initial: 1,
    options: batchSizeOptions,
  },
  {
    label: ['Hidden weight w²₁₁', '隐藏层权重 w²₁₁'],
    min: -2,
    max: 2,
    step: 0.05,
    initial: 0.8,
  },
]

// ---------------------------------------------------------------------------
// Unit 4: Speed vs finite differences & computational-graph big picture
// ---------------------------------------------------------------------------

const speedBigPictureControls: Knob[] = [
  {
    label: ['Hidden width H', '隐藏层宽度 H'],
    min: 4,
    max: 32,
    step: 4,
    initial: 12,
  },
  {
    label: ['Hidden layers L', '隐藏层深度 L'],
    min: 1,
    max: 4,
    step: 1,
    initial: 2,
  },
  {
    label: ['Perturbation Δw²₁₁', '权重微扰 Δw²₁₁'],
    min: -0.5,
    max: 0.5,
    step: 0.05,
    initial: 0.15,
  },
]

export const ch2: Unit[] = [
  {
    ...bookCard('ch2-matrix-forward'),
    sections: [
      'warm_up_a_fast_matrix-based_approach_to_computing_the_output\n_from_a_neural_network',
      'the_two_assumptions_we_need_about_the_cost_function',
      'the_hadamard_product_$s_\\odot_t$',
    ],
    controls: matrixForwardControls,
    frames(parameters: number[], t: Translate): Frame[] {
      const x1 = readParam(parameters, 0, matrixForwardControls[0])
      const w311 = readParam(parameters, 1, matrixForwardControls[1])
      const y1 = readParam(parameters, 2, matrixForwardControls[2])

      const w3: Vec2 = [w311, DEFAULT_W3[1]]
      const s1 = backprop221(
        x1,
        0.4,
        y1,
        DEFAULT_W2,
        DEFAULT_B2,
        w3,
        DEFAULT_B3,
      )
      const s2 = backprop221(
        0.2,
        0.9,
        1 - y1,
        DEFAULT_W2,
        DEFAULT_B2,
        w3,
        DEFAULT_B3,
      )
      const meanCost = (s1.cost + s2.cost) / 2

      const pullHidden: Vec2 = [w3[0] * s1.delta3, w3[1] * s1.delta3]

      return [
        {
          title: t('Work out one judge’s score', '先算一位评委的分数'),
          body: t(
            `The first judge gives input 1 a weight of 0.8 and input 2 a weight of −0.5, with 0.1 to start. That gives 0.8 × ${x1} − 0.5 × 0.4 + 0.1 = ${n(s1.z2[0])}. The next judge uses a different row of weights. Stack those rows into a matrix to calculate both scores together.`,
            `给第一位评委设好两项权重 0.8、−0.5，起始分 0.1。算下来是 0.8 × ${x1} − 0.5 × 0.4 + 0.1 = ${n(s1.z2[0])}。另一位有自己的一行权重。把两行排成一张表，叫矩阵，就能一次算出两人的分数。`,
          ),
          formula: `zˡ = wˡaˡ⁻¹ + bˡ,   aˡ = σ(zˡ) = [${n(s1.a2[0])}, ${n(s1.a2[1])}] → ${n(s1.a3)}`,
          work: [
            op(t('Judge 1', '第一位评委'), `0.8 × (${x1}) − 0.5 × 0.4 + 0.1`, s1.z2[0]),
            op(t('Judge 2', '第二位评委'), `−0.4 × (${x1}) + 0.9 × 0.4 − 0.2`, s1.z2[1]),
            op(t('Two switches', '两个开关'), `σ(${fmt(s1.z2[0])}), σ(${fmt(s1.z2[1])})`, s1.a2.map(v => fmt(v)).join(', ')),
            op(t('Final switch', '最后过开关'), `σ(${w311} × ${fmt(s1.a2[0])} − 0.6 × ${fmt(s1.a2[1])} + ${DEFAULT_B3})`, s1.a3),
          ],
          figure: {
            kind: 'network',
            label: t('2-2-1 sigmoid forward pass', '2-2-1 Sigmoid 正向传播'),
            layers: [
              [n(s1.a1[0]), n(s1.a1[1])],
              [n(s1.a2[0]), n(s1.a2[1])],
              [n(s1.a3)],
            ],
            weights: [
              [
                [DEFAULT_W2[0][0], DEFAULT_W2[0][1]],
                [DEFAULT_W2[1][0], DEFAULT_W2[1][1]],
              ],
              [[w3[0], w3[1]]],
            ],
            activeLayer: 1,
          },
        },
        {
          title: t('How far off were the guesses?', '两次各猜偏了多少？'),
          body: t(
            `Here each penalty depends only on the final guess and the answer. In row one, square the gap between ${n(s1.a3)} and ${y1}, then halve it to get about ${n(s1.cost, 4)}. Repeat for the second row. Averaging gives each question equal say.`,
            `这里只根据最后的预测和答案扣分。第一行用预测 ${n(s1.a3)} 减去答案 ${y1}，将差平方再减半，约扣 ${n(s1.cost, 4)} 分。第二行照算。两份扣分取平均，每道题就一样重要。`,
          ),
          formula: `C = (C₁ + C₂) / 2 = (${n(s1.cost, 4)} + ${n(s2.cost, 4)}) / 2 = ${n(meanCost, 4)}`,
          work: [
            op(t('Second inputs','第二题输入'),'x₁, x₂',s2.a1.join(', ')),
            op(t('Card 2 target','第二题目标'), `1 − ${y1}`, 1 - y1),
            ...traceForward(t,s2,DEFAULT_W2,DEFAULT_B2,w3,DEFAULT_B3),
            op(t('Card 1', '第一题'), `(${fmt(s1.a3)} − ${y1})² ÷ 2`, s1.cost),
            op(t('Card 2', '第二题'), `(${fmt(s2.a3)} − ${fmt(1 - y1)})² ÷ 2`, s2.cost),
            op(t('Mean', '每题平均'), `(${fmt(s1.cost)} + ${fmt(s2.cost)}) ÷ 2`, meanCost),
          ],
          figure: {
            kind: 'table',
            head: [
              t('Item', '项'),
              t('Output a³', '输出 a³'),
              t('Target y', '目标 y'),
              t('Sample cost C_x', '单样本代价 C_x'),
            ],
            rows: [
              [
                t('Sample 1 (editable)', '样本 1（当前可调）'),
                n(s1.a3),
                n(y1),
                n(s1.cost, 4),
              ],
              [
                t('Sample 2 (paired)', '样本 2（对照样本）'),
                n(s2.a3),
                n(1 - y1),
                n(s2.cost, 4),
              ],
              [
                t('Mini-batch mean C', '小批量均值 C'),
                '—',
                '—',
                n(meanCost, 4),
              ],
            ],
            highlight: 2,
          },
        },
        {
          title: t('Follow a tiny change to the result', '分数动一点，扣分会变多少？'),
          body: t(
            `A change to the final score passes through two rules. The S-curve first scales it by a × (1 − a), about ${n(s1.sp3, 4)}. The penalty then scales that change by the gap ${n(s1.dCda3, 4)}. Multiply the two rates to get δ³, the sensitivity of the penalty to the score.`,
            `最后的分数动一点，先经过 S 形曲线，变化量乘上 a × (1 − a)，约为 ${n(s1.sp3, 4)} 倍。接着扣分又随预测差 ${n(s1.dCda3, 4)} 变化。两次倍率相乘得到 δ³，表示扣分对这个分数有多敏感。`,
          ),
          formula: `∇_a C = ${n(s1.dCda3, 4)},   σ'(z³) = ${n(s1.sp3, 4)},   δ³ = ${n(s1.delta3, 4)}`,
          work: [
            op(t('First gap', '第一题的差值'), `${fmt(s1.a3)} − ${y1}`, s1.dCda3),
            op(t('Slope', '曲线斜率'), `${fmt(s1.a3)} × (1 − ${fmt(s1.a3)})`, s1.sp3),
            op(t('Combined', '相乘'), `${fmt(s1.dCda3)} × ${fmt(s1.sp3)}`, s1.delta3),
          ],
          figure: {
            kind: 'bars',
            label: t('Output derivative components', '输出层导数分量对比'),
            labels: ['a³ − y', "σ'(z³)", 'δ³ = (a³−y)·σ′'],
            values: [n(s1.dCda3, 4), n(s1.sp3, 4), n(s1.delta3, 4)],
          },
        },
        {
          title: t('Match each judge with their own rate', '两位评委分开算'),
          body: t(
            `Trace the answer back through each judge’s weight to get the top row. The middle row gives each curve’s slope. Multiply down the first column, ${n(pullHidden[0], 4)} × ${n(s1.sp2[0], 4)}, then repeat for the second. The symbol ⊙ means pair up matching entries this way.`,
            `把 δ³ 分别乘两位评委的权重，写在第一行。第二行是各自曲线的斜率。先算第一列 ${n(pullHidden[0], 4)} × ${n(s1.sp2[0], 4)}，再算第二列。符号 ⊙ 就表示按位置一对一相乘。`,
          ),
          formula: `δ² = [s₁·t₁, s₂·t₂] = [${n(s1.delta2[0], 4)}, ${n(s1.delta2[1], 4)}]`,
          work: [
            ...w3.flatMap((w, i) => [
              op(t('Wire '+(i+1), '第 '+(i+1)+' 条线'), `${fmt(s1.delta3)} × (${w})`, pullHidden[i]),
              op(t('Judge '+(i+1), '评委 '+(i+1)), `${fmt(pullHidden[i])} × ${fmt(s1.a2[i])} × (1 − ${fmt(s1.a2[i])})`, s1.delta2[i]),
            ]),
          ],
          figure: {
            kind: 'grid',
            label: t(
              'Row 1: s = (w³)ᵀδ³ | Row 2: t = σ′(z²) | Row 3: s ⊙ t',
              '第1行 s=(w³)ᵀδ³ | 第2行 t=σ′(z²) | 第3行 s⊙t',
            ),
            values: [
              [n(pullHidden[0], 4), n(pullHidden[1], 4)],
              [n(s1.sp2[0], 4), n(s1.sp2[1], 4)],
              [n(s1.delta2[0], 4), n(s1.delta2[1], 4)],
            ],
            active: [
              [0, 0],
              [1, 0],
              [2, 0],
            ],
          },
        },
      ]
    },
    challenge: [
      'A tiny correction reaches the last layer. Does that prove the guess is close?',
      '最后一层收到的纠错信号很小，就能说明答案猜得很准吗？',
    ],
    answer: [
      'Check both factors. A small gap between the guess and the target makes their product small. A nearly flat switch also makes it small, even with a large gap. Move only the target first to tell the two cases apart.',
      '看乘在一起的两个数。猜测和目标相差小，乘积会小。开关附近的曲线很平，即使猜错很多，乘积也会小。先只改目标，看看哪个数跟着变。',
    ],
  },
  {
    ...bookCard('ch2-bp-equations'),
    sections: [
      'the_four_fundamental_equations_behind_backpropagation',
      'proof_of_the_four_fundamental_equations_(optional)',
    ],
    controls: bpEquationsControls,
    frames(parameters: number[], t: Translate): Frame[] {
      const w311 = readParam(parameters, 0, bpEquationsControls[0])
      const b31 = readParam(parameters, 1, bpEquationsControls[1])
      const y = readParam(parameters, 2, bpEquationsControls[2])

      const w3: Vec2 = [w311, DEFAULT_W3[1]]
      const bp = backprop221(1.0, 0.4, y, DEFAULT_W2, DEFAULT_B2, w3, b31)

      const eps = 1e-6
      const fdW311 =
        (backprop221(
          1.0,
          0.4,
          y,
          DEFAULT_W2,
          DEFAULT_B2,
          [w311 + eps, w3[1]],
          b31,
        ).cost -
          backprop221(
            1.0,
            0.4,
            y,
            DEFAULT_W2,
            DEFAULT_B2,
            [w311 - eps, w3[1]],
            b31,
          ).cost) /
        (2 * eps)
      const fdB31 =
        (backprop221(1.0, 0.4, y, DEFAULT_W2, DEFAULT_B2, w3, b31 + eps).cost -
          backprop221(1.0, 0.4, y, DEFAULT_W2, DEFAULT_B2, w3, b31 - eps)
            .cost) /
        (2 * eps)
      const fdW211 =
        (backprop221(
          1.0,
          0.4,
          y,
          [[DEFAULT_W2[0][0] + eps, DEFAULT_W2[0][1]], DEFAULT_W2[1]],
          DEFAULT_B2,
          w3,
          b31,
        ).cost -
          backprop221(
            1.0,
            0.4,
            y,
            [[DEFAULT_W2[0][0] - eps, DEFAULT_W2[0][1]], DEFAULT_W2[1]],
            DEFAULT_B2,
            w3,
            b31,
          ).cost) /
        (2 * eps)
      const fdB21 =
        (backprop221(
          1.0,
          0.4,
          y,
          DEFAULT_W2,
          [DEFAULT_B2[0] + eps, DEFAULT_B2[1]],
          w3,
          b31,
        ).cost -
          backprop221(
            1.0,
            0.4,
            y,
            DEFAULT_W2,
            [DEFAULT_B2[0] - eps, DEFAULT_B2[1]],
            w3,
            b31,
          ).cost) /
        (2 * eps)

      return [
        {
          title: t('Start at the answer · BP1', '从最后的答案开始 · BP1'),
          body: t(
            `The guess ${n(bp.a3, 4)} misses the target ${y} by ${n(bp.dCda3, 4)}. Only part of a small score change gets through the S-curve. Its slope is a × (1 − a) ≈ ${n(bp.sp3, 4)}. Multiply by the gap to see how strongly changing the score would affect the penalty.`,
            `预测 ${n(bp.a3, 4)} 减去答案 ${y}，相差 ${n(bp.dCda3, 4)}。分数稍微一变，S 形曲线只传递其中一部分，比例是 a × (1 − a) ≈ ${n(bp.sp3, 4)}。把这个比例乘上刚才的差，就知道扣分对分数变化有多敏感。`,
          ),
          formula: `BP1: δ³ = (a³ − y) ⊙ σ'(z³) = ${n(bp.dCda3, 4)} × ${n(bp.sp3, 4)} = ${n(bp.delta3, 4)}`,
          work: [
            ...traceForward(t,bp,DEFAULT_W2,DEFAULT_B2,w3,b31),
            op(t('Final gap', '最后猜偏多少'), `${fmt(bp.a3)} − ${y}`, bp.dCda3),
            op(t('Switch slope', '开关斜率'), `${fmt(bp.a3)} × (1 − ${fmt(bp.a3)})`, bp.sp3),
            op(t('Sent back', '传回信号'), `${fmt(bp.dCda3)} × ${fmt(bp.sp3)}`, bp.delta3),
          ],
          figure: {
            kind: 'bars',
            label: t(
              'Gap × switch slope gives the output signal',
              '差值乘开关斜率，得到末层信号',
            ),
            labels: [t('Gap','差值'), t('Slope','斜率'), 'δ³₁'],
            values: [bp.dCda3, bp.sp3, bp.delta3],
          },
        },
        {
          title: t('Trace two paths backward · BP2', '沿两条线往回找 · BP2'),
          body: t(
            `For the first hidden unit, multiply the output signal ${n(bp.delta3, 4)} by its link weight ${w311}, then by the unit’s own slope ${n(bp.sp2[0], 4)}. Try a link weight of 0. That path goes silent. The second path still uses its own weight of ${w3[1]}.`,
            `沿第一条线往回走。把刚才的信号 ${n(bp.delta3, 4)} 乘上线的权重 ${w311}，再乘第一个神经元自己的斜率 ${n(bp.sp2[0], 4)}。把权重设成 0，这一路就收不到信号了。第二条线仍用自己的权重 ${w3[1]}。`,
          ),
          formula: `BP2: δ² = ((w³)ᵀ δ³) ⊙ σ'(z²) = [${n(bp.delta2[0], 4)}, ${n(bp.delta2[1], 4)}]`,
          work: [
            ...w3.map((w, i) => op(t('Wire '+(i+1), '第 '+(i+1)+' 条线'), `${fmt(bp.delta3)} × (${fmt(w)})`, bp.delta3 * w)),
            ...bp.a2.map((a, i) => op(
              t('Slope of switch ' + (i + 1), '开关 ' + (i + 1) + ' 的斜率'),
              `${fmt(a)} × (1 − ${fmt(a)})`, bp.sp2[i],
            )),
            ...w3.map((w, i) => op(t('Switch '+(i+1), '第 '+(i+1)+' 道开关'), `${fmt(bp.delta3 * w)} × ${fmt(bp.sp2[i])}`, bp.delta2[i])),
          ],
          figure: {
            kind: 'network',
            label: t(
              'Backward error signals: δ³ pulls back across w³ to hidden δ²',
              '反向误差流：δ³ 经 w³ 转置传回隐藏层误差 δ²',
            ),
            layers: [
              [n(bp.delta2[0], 3), n(bp.delta2[1], 3)],
              [n(bp.delta3, 3)],
            ],
            weights: [[[w3[0], w3[1]]]],
            direction: 'backward',
            activeLayer: 0,
          },
        },
        {
          title: t('Which dial matters more? · BP3 and BP4', '哪只旋钮影响更大？· BP3 和 BP4'),
          body: t(
            `Adding 1 to a bias adds 1 to its score. Adding 1 to a weight adds only what comes along its wire, here ${n(bp.a2[0], 4)}. Multiply the signal by that input for the weight’s slope. The last column checks by trying tiny moves on both sides.`,
            `偏置加 1，总分就加 1。权重加 1，总分只会增加线上传来的输入量，这里是 ${n(bp.a2[0], 4)}。所以权重的斜率要用信号乘输入。最后一列把旋钮往两边各拨一点，独立核对算出的斜率。`,
          ),
          formula: `∂C/∂w³₁₁ = a²₁ δ³ = ${n(bp.a2[0], 4)} × ${n(bp.delta3, 4)} = ${n(bp.gradW3[0], 5)}`,
          work: [
            op(t('Output bias', '输出偏置'), `1 × (${fmt(bp.delta3)})`, bp.gradB3),
            op(t('Output weight', '输出权重'), `${fmt(bp.a2[0])} × (${fmt(bp.delta3)})`, bp.gradW3[0]),
            op(t('First weight', '第一层权重'), `${bp.a1[0]} × (${fmt(bp.delta2[0])})`, bp.gradW2[0][0]),
          ],
          figure: {
            kind: 'table',
            head: [
              t('Parameter', '参数'),
              t('Formula', '解析式'),
              t('BP value', 'BP 解析值'),
              t('Finite diff', '数值差分校验'),
            ],
            rows: [
              ['b³₁', 'BP3: δ³₁', n(bp.gradB3, 5), n(fdB31, 5)],
              ['w³₁₁', 'BP4: a²₁ δ³₁', n(bp.gradW3[0], 5), n(fdW311, 5)],
              ['b²₁', 'BP3: δ²₁', n(bp.gradB2[0], 5), n(fdB21, 5)],
              ['w²₁₁', 'BP4: x₁ δ²₁', n(bp.gradW2[0][0], 5), n(fdW211, 5)],
            ],
            highlight: 1,
          },
        },
        {
          title: t('Multiply along a path, add across paths', '一路连乘，分路相加'),
          body: t(
            'A dial can affect the answer along several paths. Multiply the rates along each path, then add the results where paths meet. This chain rule lets a whole network reuse one backward pass. The sign tells you which way a small move will change the penalty.',
            '同一只旋钮可能沿几条路影响答案。每条路上把变化倍率连乘，几条路相遇时把各自的贡献相加。这就是链式法则。沿网络往回算一次，就能看出各个旋钮往上调一点时，扣分会升还是降。',
          ),
          formula: t(
            '∂C/∂θ = Σ (∂C/∂z_downstream) · (∂z_downstream/∂θ)',
            '∂C/∂θ = Σ (∂C/∂z_下游) · (∂z_下游/∂θ)',
          ),
          work: [
            op(t('Via first judge', '经第一位评委'), `${DEFAULT_W2[0][0]} × (${fmt(bp.delta2[0])})`, DEFAULT_W2[0][0] * bp.delta2[0]),
            op(t('Via second judge', '经第二位评委'), `${DEFAULT_W2[1][0]} × (${fmt(bp.delta2[1])})`, DEFAULT_W2[1][0] * bp.delta2[1]),
            op(t('Total for x₁', '输入 x₁ 的总影响'), sumTerms(bp.delta2.map((d, i) => DEFAULT_W2[i][0] * d)), bp.delta2.reduce((s,d,i) => s + DEFAULT_W2[i][0] * d, 0)),
          ],
          figure: {
            kind: 'table',
            head: [
              t('Equation', '方程'),
              t('Chain decomposition', '链式展开'),
              t('Current numerical check', '当前数值代入'),
            ],
            rows: [
              [
                'BP1',
                '(∂C/∂a³)(∂a³/∂z³)',
                `${n(bp.dCda3, 4)} × ${n(bp.sp3, 4)} = ${n(bp.delta3, 4)}`,
              ],
              [
                'BP2',
                '(Σ_m δ³_m w³_{m1}) σ′(z²₁)',
                `${n(w3[0] * bp.delta3, 4)} × ${n(bp.sp2[0], 4)} = ${n(bp.delta2[0], 4)}`,
              ],
              [
                'BP3',
                'δ²₁ · (∂z²₁/∂b²₁)',
                `${n(bp.delta2[0], 4)} × 1 = ${n(bp.gradB2[0], 4)}`,
              ],
              [
                'BP4',
                'δ²₁ · (∂z²₁/∂w²₁₁)',
                `${n(bp.delta2[0], 4)} × 1.0 = ${n(bp.gradW2[0][0], 4)}`,
              ],
            ],
            highlight: 0,
          },
        },
      ]
    },
    challenge: [
      'A wire carries zero. Can changing its weight from 2 to 3 change this example’s score?',
      '一条线送来 0。把它的权重从 2 改到 3，这道题的分数会变吗？',
    ],
    answer: [
      'Both 2 × 0 and 3 × 0 give zero. The contribution stays put, so this example gives the wire no push. That is why the weight gradient in BP4 includes the incoming value as a factor.',
      '2 × 0 和 3 × 0 都是 0。这条线的贡献没变，这道题也就不会推动这个权重。反向传播第四条式子里，算权重的梯度时要乘上输入值，原因就在这里。',
    ],
  },
  {
    ...bookCard('ch2-minibatch-step'),
    sections: ['the_backpropagation_algorithm', 'the_code_for_backpropagation'],
    controls: minibatchControls,
    frames(parameters: number[], t: Translate): Frame[] {
      const eta = readParam(parameters, 0, minibatchControls[0])
      const batchIdx = readOptionIndex(parameters, 1, minibatchControls[1])
      const w211 = readParam(parameters, 2, minibatchControls[2])

      const batchSizes = [1, 2, 4] as const
      const m = batchSizes[batchIdx]
      const samples = MINI_BATCH_POOL.slice(0, m)

      let w2: Mat2x2 = [
        [w211, DEFAULT_W2[0][1]],
        [DEFAULT_W2[1][0], DEFAULT_W2[1][1]],
      ]
      let b2: Vec2 = [...DEFAULT_B2]
      let w3: Vec2 = [...DEFAULT_W3]
      let b3 = DEFAULT_B3

      const step0 = minibatchStep221(samples, w2, b2, w3, b3, eta)

      const updates = [step0]
      const stepHistory: number[] = [n(step0.beforeCost, 5)]
      let curW2 = step0.w2Next
      let curB2 = step0.b2Next
      let curW3 = step0.w3Next
      let curB3 = step0.b3Next
      stepHistory.push(n(step0.afterCost, 5))

      for (let s = 2; s <= 5; s += 1) {
        const res = minibatchStep221(samples, curW2, curB2, curW3, curB3, eta)
        updates.push(res)
        stepHistory.push(n(res.afterCost, 5))
        curW2 = res.w2Next
        curB2 = res.b2Next
        curW3 = res.w3Next
        curB3 = res.b3Next
      }

      const deltaW211 = -eta * step0.avgGradW2[0][0]
      const deltaW311 = -eta * step0.avgGradW3[0]

      return [
        {
          title: t('Collect suggestions before turning the dial', '先收齐建议，再动旋钮'),
          body: t(
            `Start with the highlighted row. The prediction is ${n(step0.perSample[0].a3, 4)} and the answer is ${samples[0].y}. Trace the gap backward to get one slope per weight. Use the same weights for every row so all ${m} examples judge the same starting point.`,
            `先看高亮行。预测是 ${n(step0.perSample[0].a3, 4)}，答案是 ${samples[0].y}。把差距往回传，得到每条连线的斜率。所有行都用同一套权重，让这 ${m} 个样本评价同一个起点。`,
          ),
          formula: `m = ${m},   ${t('C_before', '更新前代价 C')} = ${n(step0.beforeCost, 5)}`,
          probe: {
            label: t('Trace a card','看单题怎么算'),
            choices: step0.perSample.map((p,i) => ({
              name: `[${p.a1.join(', ')}]`,
              rows: [
                ...traceForward(t,p,w2,b2,w3,b3),
                op(t('Output signal','末层信号'), `(${fmt(p.a3)} − ${samples[i].y}) × ${fmt(p.a3)} × (1 − ${fmt(p.a3)})`, p.delta3),
                op(t('Output weight','输出权重斜率'), `${fmt(p.a2[0])} × (${fmt(p.delta3)})`, p.gradW3[0]),
                op(t('Hidden weight','隐藏权重斜率'), `${p.a1[0]} × ${fmt(p.sp2[0])} × ${w3[0]} × (${fmt(p.delta3)})`, p.gradW2[0][0]),
              ],
            })),
          },
          work: [
            ...step0.perSample.map((p,i) => op(t('Card '+(i+1),'第 '+(i+1)+' 题'), `(${fmt(p.a3)} − ${samples[i].y})² ÷ 2`, p.cost)),
            op(t('Mean loss', '平均扣分'), `(${sumTerms(step0.perSample.map(p => p.cost))}) ÷ ${m}`, step0.beforeCost),
          ],
          figure: {
            kind: 'table',
            head: [
              t('Sample', '样本'),
              t('Output a³', '输出 a³'),
              t('Target y', '目标 y'),
              '∂C/∂w²₁₁',
              '∂C/∂w³₁₁',
            ],
            rows: step0.perSample.map((item, idx) => [
              `#${idx + 1} [${samples[idx].x[0]}, ${samples[idx].x[1]}]`,
              n(item.a3, 4),
              samples[idx].y,
              n(item.gradW2[0][0], 5),
              n(item.gradW3[0], 5),
            ]),
            highlight: 0,
          },
        },
        {
          title: t('Take one shared step', '合起来只改一次'),
          body: t(
            `Add the slopes for the first hidden weight and divide by ${m}. The mean is ${n(step0.avgGradW2[0][0], 5)}. Multiply by −${n(eta, 2)} to move downhill. The weight moves by ${n(deltaW211, 5)}, from ${w211} to ${n(step0.w2Next[0][0], 5)}.`,
            `把第一个隐藏权重收到的斜率相加，除以 ${m}，得到平均斜率 ${n(step0.avgGradW2[0][0], 5)}。乘上 −${n(eta, 2)} 就是这次往下坡走的量 ${n(deltaW211, 5)}。权重从 ${w211} 调到 ${n(step0.w2Next[0][0], 5)}。`,
          ),
          formula: `${t('w_new', '新权重')} = w − (η/m) Σ ∂C_k/∂w   (C: ${n(step0.beforeCost, 5)} → ${n(step0.afterCost, 5)})`,
          work: [
            op(t('Hidden slope', '隐藏权重平均斜率'), `(${sumTerms(step0.perSample.map(p => p.gradW2[0][0]))}) ÷ ${m}`, step0.avgGradW2[0][0]),
            op(t('Change', '这次改变'), `−${eta} × (${fmt(step0.avgGradW2[0][0])})`, deltaW211),
            op(t('New weight', '新权重'), sumTerms([w211, deltaW211]), step0.w2Next[0][0]),
            op(t('All weights updated', '全部更新后重算'), `(${sumTerms(updates[1].perSample.map(p => p.cost))}) ÷ ${m}`, step0.afterCost),
          ],
          figure: {
            kind: 'bars',
            label: t(
              'Mean gradients and step shifts Δw',
              '平均梯度与实际步长 Δw',
            ),
            labels: [
              t('avg ∂C/∂w²₁₁', '均值 ∂C/∂w²₁₁'),
              'Δw²₁₁',
              t('avg ∂C/∂w³₁₁', '均值 ∂C/∂w³₁₁'),
              'Δw³₁₁',
            ],
            values: [
              n(step0.avgGradW2[0][0], 4),
              n(deltaW211, 4),
              n(step0.avgGradW3[0], 4),
              n(deltaW311, 4),
            ],
          },
        },
        {
          title: t('Put the questions side by side', '把题目并排摆好'),
          body: t(
            `Each question has two inputs. Give it one column, so the input table has two rows and ${m} columns. The same weights act on each column. A matrix calculation handles all columns together and gives the same average as working through the rows one at a time.`,
            `每道题有两个输入，一道题放一列，就得到 2 行 ${m} 列的输入表。每列都用同一套权重。用矩阵把各列一起算，跟逐题算完再平均，得到的更新相同。`,
          ),
          formula: `Z²(2×${m}) = W²(2×2) · A¹(2×${m}) + b²1ᵀ,   ∇W³ = δ³ · (A²)ᵀ / ${m}`,
          work: [
            ...step0.perSample.map((p,i) => op(t('Column '+(i+1),'第 '+(i+1)+' 列'), `${fmt(p.delta3)} × ${fmt(p.a2[0])}`, p.gradW3[0])),
            op(t('Output slope', '输出权重平均斜率'), `(${sumTerms(step0.perSample.map(p=>p.gradW3[0]))}) ÷ ${m}`, step0.avgGradW3[0]),
          ],
          figure: {
            kind: 'table',
            head: [
              t('Stage', '算法阶段'),
              t('Per-sample loop', '逐样本累加写法'),
              t('Fully vectorized mini-batch', '矩阵批量并行写法'),
            ],
            rows: [
              [
                t('Forward', '正向传播'),
                t('z = w·a + b (repeat m)', `z = w·a + b（循环 ${m} 次）`),
                t(`Z = W·A + b1ᵀ (${m} cols)`, `Z = W·A + b1ᵀ（${m} 列并行）`),
              ],
              [
                t('Backward', '误差反传'),
                'δ = ((wᵀδ) ⊙ σ′) × m',
                t('Δ = ((WᵀΔ_next) ⊙ σ′(Z))', 'Δ = ((WᵀΔ_后层) ⊙ σ′(Z))'),
              ],
              [
                t('Accumulate', '梯度归约'),
                t('∇w += δ·aᵀ (loop)', '∇w += δ·aᵀ（逐样本累加）'),
                t(`∇W = Δ · A_prevᵀ / ${m}`, `∇W = Δ · A_前层ᵀ / ${m}`),
              ],
              [
                t('Update', '参数更新'),
                `w ← w − (${n(eta, 2)}/${m}) Σ`,
                `W ← W − ${n(eta, 2)}·∇W`,
              ],
            ],
            highlight: 2,
          },
        },
        {
          title: t('Repeat the check five times', '连做五次看变化'),
          body: t(
            `The first dot is the penalty before any practice. Each later dot comes after one shared step on this same group. Compare ${stepHistory[0]} with ${stepHistory[5]}. Try a different step size and watch how far the line moves in five turns.`,
            `第一点是练习前的平均扣分。之后每一点都用同一组题再练一步。比较起点 ${stepHistory[0]} 和终点 ${stepHistory[5]}。换个步长，看看同样五次，曲线走了多远。`,
          ),
          formula: t(
            `Steps 0 → 5 cost: ${stepHistory[0]} → ${stepHistory[1]} → … → ${stepHistory[5]}`,
            `第 0 → 5 步代价：${stepHistory[0]} → ${stepHistory[1]} → … → ${stepHistory[5]}`,
          ),
          probe: {
            label: t('Inspect an update','选择一次更新'),
            choices: updates.map((step,i) => {
              const nextCosts = samples.map(({x,y}) => backprop221(...x,y,step.w2Next,step.b2Next,step.w3Next,step.b3Next).cost)
              return {
                name: `${i} → ${i+1}`,
                rows: [
                  op(t('First weight','第一个权重'), `${fmt(i ? updates[i-1].w2Next[0][0] : w211)} − ${eta} × (${fmt(step.avgGradW2[0][0])})`, step.w2Next[0][0]),
                  op(t('New hidden layer','新隐藏层'), 'W² / b²', step.w2Next.flat().map(v=>fmt(v)).join(', ')+' / '+step.b2Next.map(v=>fmt(v)).join(', ')),
                  op(t('New readout','新输出层'), 'W³ / b³', step.w3Next.map(v=>fmt(v)).join(', ')+' / '+fmt(step.b3Next)),
                  op(t('New mean loss','新平均扣分'), `(${sumTerms(nextCosts)}) ÷ ${m}`, step.afterCost),
                ],
              }
            }),
          },
          work: [op(t('Five updates','五次更新'), stepHistory.slice(0,5).join(' → '), stepHistory[5])],
          figure: {
            kind: 'lines',
            xLabel: t('SGD step', '更新步数'),
            yLabel: t('Mini-batch cost C', '小批量代价 C'),
            x: [0, 1, 2, 3, 4, 5],
            series: [
              {
                name: t(
                  `Batch m=${m}, η=${n(eta, 2)}`,
                  `批量 m=${m}, η=${n(eta, 2)}`,
                ),
                values: stepHistory,
              },
            ],
            focus: 5,
          },
        },
      ]
    },
    challenge: [
      'If two examples give slopes 2 and −4, will stacking them side by side change their average?',
      '两道题给出的斜率是 2 和 −4，把它们并排写在表里，平均值会变吗？',
    ],
    answer: [
      'Either way we add one contribution per example and divide by two. The result is (2 − 4) ÷ 2 = −1. Matrix multiplication collects those same contributions in one calculation, using the same starting weights.',
      '两种算法都把每道题的贡献加起来再除以 2，得到 (2 − 4) ÷ 2 = −1。矩阵乘法把相同的加法放在一次计算里做，前提是两道题都用同一套起始权重。',
    ],
  },
  {
    ...bookCard('ch2-speed-big-picture'),
    sections: [
      'in_what_sense_is_backpropagation_a_fast_algorithm',
      'backpropagation_the_big_picture',
    ],
    controls: speedBigPictureControls,
    frames(parameters: number[], t: Translate): Frame[] {
      const width = Math.round(
        readParam(parameters, 0, speedBigPictureControls[0]),
      )
      const depth = Math.round(
        readParam(parameters, 1, speedBigPictureControls[1]),
      )
      const dw = readParam(parameters, 2, speedBigPictureControls[2])

      const widths = [4, 8, 12, 16, 20, 24, 28, 32]
      const focusIdx = Math.max(0, widths.indexOf(width))
      const paramCount = paramCountForMLP(4, width, depth, 2)
      const fdPasses = paramCount + 1
      const bpPasses = 2 // 1 forward + 1 backward (~forward cost)

      const fdCurve = widths.map((h) => paramCountForMLP(4, h, depth, 2) + 1)
      const bpCurve = widths.map(() => bpPasses)

      const x1 = 1.0
      const x2 = 0.4
      const y = 0.9
      const ps = pathSensitivityW211(
        x1,
        x2,
        y,
        DEFAULT_W2,
        DEFAULT_B2,
        DEFAULT_W3,
        DEFAULT_B3,
      )
      const w2Perturbed: Mat2x2 = [
        [DEFAULT_W2[0][0] + dw, DEFAULT_W2[0][1]],
        DEFAULT_W2[1],
      ]
      const cBefore = backprop221(
        x1,
        x2,
        y,
        DEFAULT_W2,
        DEFAULT_B2,
        DEFAULT_W3,
        DEFAULT_B3,
      ).cost
      const cAfter = backprop221(
        x1,
        x2,
        y,
        w2Perturbed,
        DEFAULT_B2,
        DEFAULT_W3,
        DEFAULT_B3,
      ).cost
      const actualDeltaC = cAfter - cBefore
      const linearDeltaC = ps.totalGrad * dw

      return [
        {
          title: t('Count trips through the network', '要把整张网算几遍？'),
          body: t(
            `Count one trip for the original answer and one more per dial you try. With ${paramCount} dials that takes ${fdPasses} forward trips. Backpropagation saves the first trip’s work and uses one backward trip to check every dial. Trips can take different amounts of time.`,
            `先算一次原答案，每单独试一个旋钮还得再算一次。${paramCount} 个旋钮一共要往前算 ${fdPasses} 遍。反向传播把第一遍的结果留着，往回一遍就能算出所有斜率。每遍花的时间可能不同。`,
          ),
          formula: t(
            `FD passes = P + 1 = ${fdPasses},   Backprop = 2 passes (count ratio ${n(fdPasses / bpPasses, 1)} : 1)`,
            `有限差分次数 = P + 1 = ${fdPasses}，反向传播 = 2 次遍历（次数比 ${n(fdPasses / bpPasses, 1)} : 1）`,
          ),
          work: [
            op(t('First layer', '第一层参数'), `${width} × (4 + 1)`, width * 5),
            op(t('More layers', '其余隐藏层'), `${depth - 1} × ${width} × (${width} + 1)`, (depth - 1) * width * (width + 1)),
            op(t('Output layer', '输出层'), `2 × (${width} + 1)`, 2 * (width + 1)),
            op(t('One trial each', '逐个试加原值'), `${width * 5} + ${(depth - 1) * width * (width + 1)} + ${2 * (width + 1)} + 1`, fdPasses),
          ],
          figure: {
            kind: 'lines',
            xLabel: t('Hidden width H', '隐藏层宽度 H'),
            yLabel: t('Network traversals', '网络遍历次数'),
            x: widths,
            series: [
              {
                name: t('Finite differences (P+1)', '有限差分 (P+1)'),
                values: fdCurve,
              },
              {
                name: t('Backpropagation (2)', '反向传播 (2)'),
                values: bpCurve,
              },
            ],
            focus: focusIdx,
          },
        },
        {
          title: t('Count the dials in one extra layer', '多一层就多几个旋钮？'),
          body: t(
            `Each new hidden unit reads ${width} wires and has one starting score. Give the next layer ${width} units and you add ${width} × (${width} + 1) = ${width * (width + 1)} dials. Each would need its own extra trial if you tested them separately.`,
            `每个新神经元接 ${width} 条线，还有一个起始分。多加一层 ${width} 个神经元，旋钮就多了 ${width} × (${width} + 1) = ${width * (width + 1)} 个。逐个试探时，每个都得额外跑一遍。`,
          ),
          formula: t(
            `P(4, H=${width}, L=${depth}, 2) = ${paramCount} weights & biases`,
            `P(4, H=${width}, L=${depth}, 2) = ${paramCount} 个权重与偏置`,
          ),
          work: [
            op(t('One unit', '一个单元'), `${width} + 1`, width + 1),
            op(t('New layer', '多一层'), `${width} × ${width + 1}`, width * (width + 1)),
            op(t('New total', '加上原有参数'), `${paramCount} + ${width * (width + 1)}`, paramCount + width * (width + 1)),
          ],
          figure: {
            kind: 'table',
            head: [
              t('Hidden config', '网络结构'),
              t('Total params P', '参数总数 P'),
              t('FD passes', '有限差分次数'),
              t('Pass count ratio (FD/2)', '遍历次数比（差分 / 2）'),
            ],
            rows: [
              [
                `4 → 4 × ${depth} → 2`,
                paramCountForMLP(4, 4, depth, 2),
                paramCountForMLP(4, 4, depth, 2) + 1,
                `${n((paramCountForMLP(4, 4, depth, 2) + 1) / 2, 1)}×`,
              ],
              [
                `4 → ${width} × ${depth} → 2`,
                paramCount,
                fdPasses,
                `${n(fdPasses / 2, 1)}×`,
              ],
              [
                `4 → 32 × ${depth} → 2`,
                paramCountForMLP(4, 32, depth, 2),
                paramCountForMLP(4, 32, depth, 2) + 1,
                `${n((paramCountForMLP(4, 32, depth, 2) + 1) / 2, 1)}×`,
              ],
            ],
            highlight: 1,
          },
        },
        {
          title: t('Follow one change through five links', '沿五个环节追一次改动'),
          body: t(
            `Zoom in on a fixed two-input example. The first input is ${x1}. Follow it through the first curve, a wire of weight ${n(ps.da2ToZ3)}, the last curve and the penalty. Multiply the five rates to predict how much a tiny turn of the first weight matters.`,
            `现在放大一个固定的双输入例子。第一个输入是 ${x1}，接着依次经过第一条曲线、权重为 ${n(ps.da2ToZ3)} 的连线、最后一条曲线和扣分规则。把这五个倍率相乘，就能估计第一条线的权重轻轻一动会有多大影响。`,
          ),
          formula: `∂C/∂w²₁₁ = x₁ · σ'(z²₁) · w³₁₁ · σ'(z³₁) · (a³₁ − y) = ${n(ps.totalGrad, 5)}`,
          work: [
            op(t('Activation','第一个隐藏单元'), 'σ(0.8 × 1 − 0.5 × 0.4 + 0.1)', sigmoid(0.7)),
            op(t('Its slope','它的斜率'), `${fmt(sigmoid(0.7))} × (1 − ${fmt(sigmoid(0.7))})`, ps.dz2ToA2),
            op(t('First switch', '第一个开关'), `${ps.dxToZ2} × ${fmt(ps.dz2ToA2)}`, ps.dxToZ2 * ps.dz2ToA2),
            op(t('One wire', '乘中间权重'), `${fmt(ps.dxToZ2 * ps.dz2ToA2)} × ${ps.da2ToZ3}`, ps.dxToZ2 * ps.dz2ToA2 * ps.da2ToZ3),
            op(t('Final switch', '过最后开关'), `${fmt(ps.dxToZ2 * ps.dz2ToA2 * ps.da2ToZ3)} × ${fmt(ps.dz3ToA3)}`, ps.dxToZ2 * ps.dz2ToA2 * ps.da2ToZ3 * ps.dz3ToA3),
            op(t('Loss slope', '乘扣分斜率'), `${fmt(ps.dxToZ2 * ps.dz2ToA2 * ps.da2ToZ3 * ps.dz3ToA3)} × (${fmt(ps.da3ToC)})`, ps.totalGrad),
          ],
          figure: {
            kind: 'network',
            label: t(
              'Path chain from w²₁₁ to cost C',
              '从 w²₁₁ 到代价 C 的因果通路',
            ),
            layers: [
              [x1, x2],
              [n(ps.dz2ToA2, 4), n(ps.da2ToZ3, 3)],
              [n(ps.totalGrad, 5)],
            ],
            weights: [
              [
                [DEFAULT_W2[0][0], DEFAULT_W2[0][1]],
                [DEFAULT_W2[1][0], DEFAULT_W2[1][1]],
              ],
              [[DEFAULT_W3[0], DEFAULT_W3[1]]],
            ],
            activeLayer: 2,
          },
        },
        {
          title: t('Check the prediction by actually turning it', '实际拨动一次，对照估计'),
          body: t(
            `Move the weight by ${n(dw, 2)}. The slope predicts a penalty change of ${n(linearDeltaC, 5)}. Repeating the whole calculation gives ${n(actualDeltaC, 5)}. A slope describes the curve nearby. Try smaller moves and compare the gap.`,
            `把权重调动 ${n(dw, 2)}。按斜率估计，扣分会改变 ${n(linearDeltaC, 5)}。从头重算，实际改变 ${n(actualDeltaC, 5)}。斜率描述的是眼前这一小段曲线。把改动调小，看看两种结果差多少。`,
          ),
          formula: t(
            `ΔC_linear = ${n(linearDeltaC, 5)}   vs   ΔC_exact = ${n(actualDeltaC, 5)}`,
            `一阶预测 ΔC = ${n(linearDeltaC, 5)}   对比   真实变化 ΔC = ${n(actualDeltaC, 5)}`,
          ),
          work: [
            op(t('Estimate', '斜率估算'), `${fmt(ps.totalGrad)} × (${dw})`, linearDeltaC),
            op(t('Actual', '实测差值'), `${fmt(cAfter)} − ${fmt(cBefore)}`, actualDeltaC),
            op(t('Miss', '两者差距'), `abs(${fmt(actualDeltaC)} − (${fmt(linearDeltaC)}))`, Math.abs(actualDeltaC - linearDeltaC)),
          ],
          figure: {
            kind: 'bars',
            label: t(
              'Gradient vs linear & exact cost shift',
              '梯度、一阶近似与真实代价增量',
            ),
            labels: [
              '∂C/∂w²₁₁',
              t('Linear ΔC', '一阶近似 ΔC'),
              t('Exact ΔC', '真实变化 ΔC'),
            ],
            values: [
              n(ps.totalGrad, 5),
              n(linearDeltaC, 5),
              n(actualDeltaC, 5),
            ],
          },
        },
      ]
    },
    challenge: [
      'Which will the current slope predict more closely, a tiny weight change or one of 0.5?',
      '只看当前位置的斜率，预测很小的一步和 0.5 那么大的一步，通常哪次更准？',
    ],
    answer: [
      'A tiny step stays close to the point where we measured the slope. After a larger step the curve can bend away from the straight-line estimate. Compare the prediction with the new score computed from scratch.',
      '小步仍在刚量过斜率的位置附近。走远了，曲线会拐弯，沿直线估算就容易偏。对比估算结果和从头重算出来的扣分变化就能验证。',
    ],
  },
]
