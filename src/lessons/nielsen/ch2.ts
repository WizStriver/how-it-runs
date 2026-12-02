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
          title: t('Vectorized layer activations', '用矩阵一次算出整层激活'),
          body: t(
            `One matrix-vector multiply computes both hidden sums at once: z² = w²a¹ + b² = [${n(s1.z2[0])}, ${n(s1.z2[1])}], giving hidden activations [${n(s1.a2[0])}, ${n(s1.a2[1])}] and output a³ = ${n(s1.a3)}.`,
            `一次矩阵乘向量就能同时得到两个隐藏元加权输入 z² = w²a¹ + b² = [${n(s1.z2[0])}, ${n(s1.z2[1])}]，再经 σ 得出隐藏激活 [${n(s1.a2[0])}, ${n(s1.a2[1])}] 与输出 a³ = ${n(s1.a3)}。`,
          ),
          formula: `zˡ = wˡaˡ⁻¹ + bˡ,   aˡ = σ(zˡ) = [${n(s1.a2[0])}, ${n(s1.a2[1])}] → ${n(s1.a3)}`,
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
          title: t(
            'Two structural assumptions on the cost',
            '代价函数必须满足的两条假设',
          ),
          body: t(
            `Backprop computes ∂C_x/∂w per sample and averages (C₁ + C₂)/2 = ${n(meanCost, 4)}, relying on additivity over samples and each C_x depending only on final activations a³ rather than hidden units.`,
            `反向传播之所以能按样本拆分梯度再求均值 (C₁ + C₂)/2 = ${n(meanCost, 4)}，依赖两条假设：总代价可写成单样本代价均值，且单样本代价 C_x 只通过最终输出 a³ 起作用。`,
          ),
          formula: `C = (C₁ + C₂) / 2 = (${n(s1.cost, 4)} + ${n(s2.cost, 4)}) / 2 = ${n(meanCost, 4)}`,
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
          title: t('Output error factor vs slope', '输出层误差因子与激活斜率'),
          body: t(
            `At the output neuron, the cost derivative with respect to a³ is a³ − y = ${n(s1.dCda3, 4)} while the sigmoid slope σ'(z³) = ${n(s1.sp3, 4)}. Neither alone gives the sensitivity to z³.`,
            `在输出神经元处，代价对激活值的偏导是 a³ − y = ${n(s1.dCda3, 4)}，Sigmoid 局部斜率是 σ'(z³) = ${n(s1.sp3, 4)}；只有将对应分量相乘，才得到对加权输入 z³ 的敏感度。`,
          ),
          formula: `∇_a C = ${n(s1.dCda3, 4)},   σ'(z³) = ${n(s1.sp3, 4)},   δ³ = ${n(s1.delta3, 4)}`,
          figure: {
            kind: 'bars',
            label: t('Output derivative components', '输出层导数分量对比'),
            labels: ['a³ − y', "σ'(z³)", 'δ³ = (a³−y)·σ′'],
            values: [n(s1.dCda3, 4), n(s1.sp3, 4), n(s1.delta3, 4)],
          },
        },
        {
          title: t(
            'Hadamard product (⊙) at the hidden layer',
            '隐藏层的 Hadamard 逐元素乘积 (⊙)',
          ),
          body: t(
            `Pulling δ³ back across w³ gives s = (w³)ᵀδ³ = [${n(pullHidden[0], 4)}, ${n(pullHidden[1], 4)}]. Multiplying slot-by-slot with t = σ'(z²) = [${n(s1.sp2[0], 4)}, ${n(s1.sp2[1], 4)}] yields δ² = s ⊙ t.`,
            `把输出误差 δ³ 沿 w³ 传回，得到向量 s = (w³)ᵀδ³ = [${n(pullHidden[0], 4)}, ${n(pullHidden[1], 4)}]；与同维斜率向量 t = σ'(z²) = [${n(s1.sp2[0], 4)}, ${n(s1.sp2[1], 4)}] 按位置对齐相乘，即得 δ² = s ⊙ t。`,
          ),
          formula: `δ² = [s₁·t₁, s₂·t₂] = [${n(s1.delta2[0], 4)}, ${n(s1.delta2[1], 4)}]`,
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
      'Set Target y near a³ or push |w³₁₁| large. Which of the two factors in s ⊙ t drops toward zero first?',
      '把目标 y 调近输出 a³，或把 |w³₁₁| 拉大。此时 s ⊙ t 中的哪一项会先趋近于零？',
    ],
    answer: [
      'Matching y shrinks a³ − y (pulling s toward 0), whereas pushing z³ far from 0 flattens σ′(z³) so δ³ vanishes even when error remains.',
      '目标接近输出会让 a³ − y 变小（令 s 归零）；而把 z³ 推向两端则会压扁 σ′(z³)，即使仍有误差，δ³ 也会变小。',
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
          title: t('BP1: Output layer error δ³', 'BP1：输出层误差 δ³'),
          body: t(
            `Changing b³₁ by 3 or -3 pushes z³ = ${n(bp.z3)} into flat sigmoid tails where σ'(z³) = ${n(bp.sp3, 4)} throttles δ³ = ${n(bp.delta3, 4)} even if a³ − y = ${n(bp.dCda3, 4)} is large.`,
            `若把 b³₁ 推向 ±3，z³ = ${n(bp.z3)} 会落入 Sigmoid 平坦区，σ'(z³) = ${n(bp.sp3, 4)} 即使在 a³ − y = ${n(bp.dCda3, 4)} 很大时也会把 δ³ = ${n(bp.delta3, 4)} 压得很小。`,
          ),
          formula: `BP1: δ³ = (a³ − y) ⊙ σ'(z³) = ${n(bp.dCda3, 4)} × ${n(bp.sp3, 4)} = ${n(bp.delta3, 4)}`,
          figure: {
            kind: 'bars',
            label: t(
              'BP1 error signal across layers',
              'BP1/BP2 各神经元误差 δ',
            ),
            labels: ['δ³₁', 'δ²₁', 'δ²₂'],
            values: [n(bp.delta3, 4), n(bp.delta2[0], 4), n(bp.delta2[1], 4)],
          },
        },
        {
          title: t(
            'BP2: Propagating error backward',
            'BP2：将误差沿权重转置传回前层',
          ),
          body: t(
            `Error flows opposite the weights: δ²₁ = w³₁₁ δ³₁ σ'(z²₁) = ${n(bp.delta2[0], 4)}, δ²₂ = w³₁₂ δ³₁ σ'(z²₂) = ${n(bp.delta2[1], 4)}. If w³₁₁ = 0, hidden neuron 1 receives zero error.`,
            `误差按权重转置逆向流动：δ²₁ = w³₁₁ δ³₁ σ'(z²₁) = ${n(bp.delta2[0], 4)}，δ²₂ = w³₁₂ δ³₁ σ'(z²₂) = ${n(bp.delta2[1], 4)}。若 w³₁₁ = 0，第 1 个隐藏元收到的误差为 0。`,
          ),
          formula: `BP2: δ² = ((w³)ᵀ δ³) ⊙ σ'(z²) = [${n(bp.delta2[0], 4)}, ${n(bp.delta2[1], 4)}]`,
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
          title: t(
            'BP3 & BP4 vs finite differences',
            'BP3/BP4 梯度与数值中心差分对照',
          ),
          body: t(
            'Bias gradients equal δ directly (BP3), while weight gradients scale δ by the incoming activation a_in (BP4). Every analytic formula matches central differences to six decimal places.',
            '偏置梯度直接等于该神经元误差 δ（BP3），权重梯度等于输入激活乘输出误差 a_in·δ（BP4）。下表可见解析式与微小扰动数值差分完全吻合。',
          ),
          formula: `∂C/∂w³₁₁ = a²₁ δ³ = ${n(bp.a2[0], 4)} × ${n(bp.delta3, 4)} = ${n(bp.gradW3[0], 5)}`,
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
          title: t('Chain-rule proof summary', '链式法则推导链条总览'),
          body: t(
            'Define δ as the cost derivative with respect to a neuron’s weighted input z. Locally, ∂z/∂b = 1 gives BP3. For a weight on an incoming edge, ∂z/∂w is the activation on that edge, giving BP4. Adding contributions from all downstream paths gives BP2.',
            '把 δ^l_j 定义为 ∂C/∂z^l_j 后，四条公式均由多变量链式法则直接得出：对偏置求导得 1（BP3），对权重求导得上游激活（BP4），对下一层全部分支求和得 BP2。',
          ),
          formula: t(
            '∂C/∂θ = Σ (∂C/∂z_downstream) · (∂z_downstream/∂θ)',
            '∂C/∂θ = Σ (∂C/∂z_下游) · (∂z_下游/∂θ)',
          ),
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
      'Why does BP4 imply a weight attached to an inactive neuron (a_in ≈ 0) learns almost nothing on that example?',
      '为什么按 BP4，若连接起点的输入神经元激活接近 0（a_in ≈ 0），这条权重在当前样本上几乎不会更新？',
    ],
    answer: [
      'Because ∂C/∂w = a_in δ_out contains a_in as a direct factor; with zero incoming activation, nudging w leaves z = w·a_in + b unchanged.',
      '因为 ∂C/∂w = a_in·δ_out 直接乘了上游激活 a_in；当输入为 0 时，微调这条权重不会改变 z = w·a_in + b，从而对代价没有一阶影响。',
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

      const stepHistory: number[] = [n(step0.beforeCost, 5)]
      let curW2 = step0.w2Next
      let curB2 = step0.b2Next
      let curW3 = step0.w3Next
      let curB3 = step0.b3Next
      stepHistory.push(n(step0.afterCost, 5))

      for (let s = 2; s <= 5; s += 1) {
        const res = minibatchStep221(samples, curW2, curB2, curW3, curB3, eta)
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
          title: t(
            '1. Forward and backward per sample',
            '1. 逐样本正传与反传求局部梯度',
          ),
          body: t(
            `Running backprop on each of the ${m} sample(s) collects individual ∂C_k/∂w before any weight changes. Each sample pulls in a slightly different direction.`,
            `在对参数做任何更新前，先对这 ${m} 个样本各自完整跑一次正传与 BP1–BP4，收集各自对权重 w²₁₁、w³₁₁ 与偏置的梯度。`,
          ),
          formula: `m = ${m},   ${t('C_before', '更新前代价 C')} = ${n(step0.beforeCost, 5)}`,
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
          title: t(
            '2. Average gradients and apply −η∇C',
            '2. 平均梯度并执行 −η∇C 更新',
          ),
          body: t(
            `Averaging across ${m} sample(s) yields ∇w²₁₁ = ${n(step0.avgGradW2[0][0], 5)} and ∇w³₁₁ = ${n(step0.avgGradW3[0], 5)}. Scaling by −η = −${n(eta, 2)} shifts w²₁₁ by ${n(deltaW211, 5)}.`,
            `把 ${m} 个样本的梯度求平均，得平均梯度 ∇w²₁₁ = ${n(step0.avgGradW2[0][0], 5)}、∇w³₁₁ = ${n(step0.avgGradW3[0], 5)}；乘以 −η = −${n(eta, 2)}，权重 w²₁₁ 迈出 Δw = ${n(deltaW211, 5)}。`,
          ),
          formula: `${t('w_new', '新权重')} = w − (η/m) Σ ∂C_k/∂w   (C: ${n(step0.beforeCost, 5)} → ${n(step0.afterCost, 5)})`,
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
          title: t(
            '3. Sample loop vs vectorized mini-batch',
            '3. 逐样本循环与矩阵批量算法对照',
          ),
          body: t(
            'Stacking all m columns into A¹ ∈ ℝ^{2×m} computes Zˡ = WˡAˡ⁻¹ + bˡ1ᵀ and updates in one BLAS call instead of summing m separate outer products in Python.',
            '教学伪代码按样本累加再除 m；工程实现则把 m 个样本并排拼成矩阵 A¹ ∈ ℝ^{2×m}，用一次 Zˡ = WˡAˡ⁻¹ + bˡ1ᵀ 与反传矩阵乘法并行处理整个小批量。',
          ),
          formula: `Z²(2×${m}) = W²(2×2) · A¹(2×${m}) + b²1ᵀ,   ∇W³ = δ³ · (A²)ᵀ / ${m}`,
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
          title: t(
            '4. Five-step mini-batch SGD trajectory',
            '4. 五步小批量梯度下降代价轨迹',
          ),
          body: t(
            `Running 5 updates moves the batch cost from ${stepHistory[0]} to ${stepHistory[5]}. Notice how too small η crawls slowly, while oversized η oscillates or slows convergence.`,
            `连续执行 5 步小批量更新后，小批量总代价从 ${stepHistory[0]} 变化到 ${stepHistory[5]}。调整 η 可直观看到步长太小推进缓慢、步长过大可能产生震荡。`,
          ),
          formula: t(
            `Steps 0 → 5 cost: ${stepHistory[0]} → ${stepHistory[1]} → … → ${stepHistory[5]}`,
            `第 0 → 5 步代价：${stepHistory[0]} → ${stepHistory[1]} → … → ${stepHistory[5]}`,
          ),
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
      'Why does matrix mini-batching give the exact same average gradient as looping over samples one by one?',
      '为什么把样本拼成矩阵一次性计算，与逐个样本循环求和再除以 m 得到的平均梯度完全相同？',
    ],
    answer: [
      'Because matrix multiplication Δ · A_prevᵀ sums δ_k · a_kᵀ over the column index k = 1…m—identical algebra executed inside one contiguous GEMM kernel.',
      '因为矩阵乘法 Δ · A_prevᵀ 按列索引 k = 1…m 求和展开正是 Σ δ_k·a_kᵀ，数学上完全等价，只是把多次零散循环合并成单次连续矩阵乘法。',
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
          title: t(
            'Finite differences vs backprop passes',
            '有限差分与反向传播的遍历次数',
          ),
          body: t(
            `The one-sided difference (C(w+εe_j) − C(w))/ε needs ${fdPasses} forward evaluations for ${paramCount} parameters. Backprop computes the same gradients with one forward and one backward pass. This count compares network traversals; timings depend on the cost of each pass.`,
            `若用 (C(w+εe_j) − C(w))/ε 对 P = ${paramCount} 个参数逐个试探，每步需要 ${fdPasses} 次正传；而反向传播用一次正向加一次反向就能算出所有梯度。这里计数的是遍历次数，实际耗时还取决于各次遍历的成本。`,
          ),
          formula: t(
            `FD passes = P + 1 = ${fdPasses},   Backprop = 2 passes (count ratio ${n(fdPasses / bpPasses, 1)} : 1)`,
            `有限差分次数 = P + 1 = ${fdPasses}，反向传播 = 2 次遍历（次数比 ${n(fdPasses / bpPasses, 1)} : 1）`,
          ),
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
          title: t(
            'Scaling across width and depth',
            '参数数量与遍历次数怎样随宽度、深度变化',
          ),
          body: t(
            `At width ${width}, another hidden layer adds ${width * width} weights and ${width} biases: H² + H new parameters. Each new parameter adds one forward evaluation to a one-sided difference check.`,
            `固定宽度 ${width}，多加一个隐藏层会增加 ${width * width} 个权重和 ${width} 个偏置，共 H² + H 个参数。单侧差分每多检查一个参数都要再做一次前向计算。`,
          ),
          formula: t(
            `P(4, H=${width}, L=${depth}, 2) = ${paramCount} weights & biases`,
            `P(4, H=${width}, L=${depth}, 2) = ${paramCount} 个权重与偏置`,
          ),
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
          title: t(
            'Tracing one perturbation through the graph',
            '沿计算图追踪一次微扰的因果路径',
          ),
          body: t(
            `Nudging w²₁₁ passes through five local hops: Δw → (${n(ps.dxToZ2)})Δz²₁ → (${n(ps.dz2ToA2, 4)})Δa²₁ → (${n(ps.da2ToZ3)})Δz³₁ → (${n(ps.dz3ToA3, 4)})Δa³₁ → (${n(ps.da3ToC, 4)})ΔC. Multiplying the path gives ∂C/∂w²₁₁ = ${n(ps.totalGrad, 5)}.`,
            `微调 w²₁₁ 会沿路径连环传递：Δw → (×${n(ps.dxToZ2)})Δz²₁ → (×${n(ps.dz2ToA2, 4)})Δa²₁ → (×${n(ps.da2ToZ3)})Δz³₁ → (×${n(ps.dz3ToA3, 4)})Δa³₁ → (×${n(ps.da3ToC, 4)})ΔC，五跳局部导数连乘恰好等于 ∂C/∂w²₁₁ = ${n(ps.totalGrad, 5)}。`,
          ),
          formula: `∂C/∂w²₁₁ = x₁ · σ'(z²₁) · w³₁₁ · σ'(z³₁) · (a³₁ − y) = ${n(ps.totalGrad, 5)}`,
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
          title: t(
            'First-order path prediction vs true ΔC',
            '一阶路径预测与真实代价变化 ΔC 对比',
          ),
          body: t(
            `At Δw²₁₁ = ${n(dw, 2)}, linear path sensitivity predicts ΔC ≈ (∂C/∂w)Δw = ${n(linearDeltaC, 5)}, while actual nonlinear forward propagation gives ΔC = ${n(actualDeltaC, 5)}.`,
            `当微扰 Δw²₁₁ = ${n(dw, 2)} 时，路径一阶线性近似给出 ΔC ≈ (∂C/∂w)Δw = ${n(linearDeltaC, 5)}，真实非线性重算得到的代价差值为 ΔC = ${n(actualDeltaC, 5)}。`,
          ),
          formula: t(
            `ΔC_linear = ${n(linearDeltaC, 5)}   vs   ΔC_exact = ${n(actualDeltaC, 5)}`,
            `一阶预测 ΔC = ${n(linearDeltaC, 5)}   对比   真实变化 ΔC = ${n(actualDeltaC, 5)}`,
          ),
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
      'Why does the gap between Linear ΔC and Exact ΔC widen when you push |Δw²₁₁| toward 0.5?',
      '为什么当你把 |Δw²₁₁| 推向 0.5 时，Linear ΔC 与 Exact ΔC 的差距会明显变大？',
    ],
    answer: [
      'Because backpropagation captures the exact first-order tangent slope at Δw → 0, while large steps bend along σ and the quadratic cost curvature.',
      '因为反向传播给出的只是 Δw → 0 处的精确一阶切线斜率；当步幅变大时，Sigmoid 与平方代价的非线性弯曲效应会显现出来。',
    ],
  },
]
