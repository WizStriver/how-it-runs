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

export function sigmoidPrime(z: number): number {
  const s = sigmoid(z)
  return s * (1 - s)
}

export interface Chain1DLayer {
  layer: number
  z: number
  a: number
  sp: number
  stepFactor: number
  delta: number
  logMag: number
}

export interface DeepChain1DResult {
  cost: number
  layers: Chain1DLayer[]
  ratioLayer1ToLast: number
}

export function deepChain1D(
  depth: number,
  w: number,
  b: number,
  x = 0.5,
  y = 0.0,
): DeepChain1DResult {
  const zArr: number[] = []
  const aArr: number[] = []
  const spArr: number[] = []

  let prev = x
  for (let l = 0; l < depth; l += 1) {
    const z = w * prev + b
    const a = sigmoid(z)
    zArr.push(z)
    aArr.push(a)
    spArr.push(a * (1 - a))
    prev = a
  }

  const aLast = aArr[depth - 1]
  const cost = 0.5 * (aLast - y) ** 2
  const deltas = new Array<number>(depth).fill(0)
  deltas[depth - 1] = (aLast - y) * spArr[depth - 1]
  for (let l = depth - 2; l >= 0; l -= 1) {
    deltas[l] = w * spArr[l] * deltas[l + 1]
  }

  const layers: Chain1DLayer[] = []
  for (let l = 0; l < depth; l += 1) {
    const stepFactor = l === depth - 1 ? 1 : w * spArr[l]
    const mag = Math.abs(deltas[l])
    layers.push({
      layer: l + 1,
      z: zArr[l],
      a: aArr[l],
      sp: spArr[l],
      stepFactor,
      delta: deltas[l],
      logMag: Math.log10(Math.max(1e-16, mag)),
    })
  }

  const ratioLayer1ToLast =
    Math.abs(deltas[0]) / Math.max(1e-16, Math.abs(deltas[depth - 1]))
  return { cost, layers, ratioLayer1ToLast }
}

export type Mat2 = [[number, number], [number, number]]

function matMul2(a: Mat2, b: Mat2): Mat2 {
  return [
    [
      a[0][0] * b[0][0] + a[0][1] * b[1][0],
      a[0][0] * b[0][1] + a[0][1] * b[1][1],
    ],
    [
      a[1][0] * b[0][0] + a[1][1] * b[1][0],
      a[1][0] * b[0][1] + a[1][1] * b[1][1],
    ],
  ]
}

function matTranspose2(m: Mat2): Mat2 {
  return [
    [m[0][0], m[1][0]],
    [m[0][1], m[1][1]],
  ]
}

function matVec2(m: Mat2, v: [number, number]): [number, number] {
  return [m[0][0] * v[0] + m[0][1] * v[1], m[1][0] * v[0] + m[1][1] * v[1]]
}

function norm2(v: readonly [number, number]): number {
  return Math.hypot(v[0], v[1])
}

export function rotatedAnisotropicMatrix(
  scale: number,
  angleRad: number,
): Mat2 {
  const c = Math.cos(angleRad)
  const s = Math.sin(angleRad)
  // W = R(angle) * diag(scale, 0.35 * scale)
  return [
    [c * scale, -s * 0.35 * scale],
    [s * scale, c * 0.35 * scale],
  ]
}

export interface WideNetworkResult {
  activations: [number, number][]
  weights: Mat2[]
  localSlopes: Mat2[]
  backward: Mat2[]
  jacobianToLayer1: Mat2
  normsDir1: number[]
  normsDir2: number[]
  logNormsDir1: number[]
  logNormsDir2: number[]
  anisotropyRatio: number
}

export function wideJacobian2x2(
  depth: number,
  scale: number,
  angleDeg: number,
  b1Override?: [number, number],
): WideNetworkResult {
  const input: [number, number] = [0.4, -0.3]
  const activations: [number, number][] = [input]
  const weights: Mat2[] = []
  const spDiags: Mat2[] = []

  let prev = input
  for (let l = 0; l < depth; l += 1) {
    const theta = (l * angleDeg * Math.PI) / 180
    const w = rotatedAnisotropicMatrix(scale, theta)
    weights.push(w)
    const baseBias: [number, number] =
      l === 0 && b1Override ? b1Override : [-0.2, 0.2]
    const z = [
      w[0][0] * prev[0] + w[0][1] * prev[1] + baseBias[0],
      w[1][0] * prev[0] + w[1][1] * prev[1] + baseBias[1],
    ]
    const a: [number, number] = [sigmoid(z[0]), sigmoid(z[1])]
    activations.push(a)
    spDiags.push([
      [sigmoidPrime(z[0]), 0],
      [0, sigmoidPrime(z[1])],
    ])
    prev = a
  }

  // J_l maps output gradient grad_a C -> delta^l
  const jPerLayer: Mat2[] = new Array<Mat2>(depth)
  jPerLayer[depth - 1] = spDiags[depth - 1]
  for (let l = depth - 2; l >= 0; l -= 1) {
    const wt = matTranspose2(weights[l + 1])
    jPerLayer[l] = matMul2(spDiags[l], matMul2(wt, jPerLayer[l + 1]))
  }

  const normsDir1 = jPerLayer.map((j) => norm2(matVec2(j, [1, 0])))
  const normsDir2 = jPerLayer.map((j) => norm2(matVec2(j, [0, 1])))
  const logNormsDir1 = normsDir1.map((v) =>
    n(Math.log10(Math.max(1e-16, v)), 3),
  )
  const logNormsDir2 = normsDir2.map((v) =>
    n(Math.log10(Math.max(1e-16, v)), 3),
  )
  const anisotropyRatio = normsDir1[0] / Math.max(1e-16, normsDir2[0])

  return {
    activations,
    weights,
    localSlopes: spDiags, backward: jPerLayer,
    jacobianToLayer1: jPerLayer[0],
    normsDir1,
    normsDir2,
    logNormsDir1,
    logNormsDir2,
    anisotropyRatio,
  }
}

export type ActKind = 'sigmoid' | 'tanh' | 'relu'

function activate(z: number, kind: ActKind): { a: number; deriv: number } {
  if (kind === 'sigmoid') {
    const a = sigmoid(z)
    return { a, deriv: a * (1 - a) }
  }
  if (kind === 'tanh') {
    const a = Math.tanh(z)
    return { a, deriv: 1 - a * a }
  }
  return z > 0 ? { a: z, deriv: 1 } : { a: 0, deriv: 0 }
}

export function obstaclesSimulation(
  kind: ActKind,
  initScale: number,
  mu: number,
): {
  samples: { inputs:number[]; outputs:number[]; derivatives:number[]; mean:number; variance:number }[]
  training: { weights:number[]; activations:number[]; loss:number; velocities:number[] }[]
  layerDerivs: number[]
  layerSignalStd: number[]
  goodLossCurve: number[]
  poorScale: number
  poorBaselineCurve: number[]
  finalLossGood: number
  finalLossPoor: number
} {
  // Transparent 4-layer scalar proxy chain evaluated over a balanced 12-point signed grid in [-1.1, 1.1]
  const inputs = [-1.1, -0.9, -0.7, -0.5, -0.3, -0.1, 0.1, 0.3, 0.5, 0.7, 0.9, 1.1]
  const layerDerivs: number[] = []
  const layerSignalStd: number[] = []
  const bias = kind === 'sigmoid' ? 0.25 : 0.0

  const samples = []
  let curActs = [...inputs]
  for (let l = 0; l < 4; l += 1) {
    const nextActs: number[] = []
    const derivatives = []
    let derivSum = 0
    for (const x of curActs) {
      const z = initScale * x + bias
      const res = activate(z, kind)
      nextActs.push(res.a)
      derivatives.push(res.deriv)
      derivSum += res.deriv
    }
    const meanAct = nextActs.reduce((s, v) => s + v, 0) / nextActs.length
    const variance =
      nextActs.reduce((s, v) => s + (v - meanAct) ** 2, 0) / nextActs.length
    samples.push({inputs:curActs, outputs:nextActs, derivatives, mean:meanAct, variance})
    layerDerivs.push(n(derivSum / nextActs.length, 4))
    layerSignalStd.push(n(Math.min(10, Math.sqrt(variance)), 3))
    curActs = nextActs
  }

  // Coupled 4-layer scalar proxy optimization toward target y = 0.25
  const training: {weights:number[]; activations:number[]; loss:number; velocities:number[]}[] = []
  const runDeepOpt = (scale: number, momentum: number, record = false) => {
    const w = [scale, scale, scale, scale]
    const v = [0, 0, 0, 0]
    const lr = kind === 'relu' ? 0.04 : 0.25
    const checkpoints: number[] = []
    const forwardLoss = () => {
      let cur = 0.9
      const acts: number[] = [cur]
      const ds: number[] = []
      for (let l = 0; l < 4; l += 1) {
        const z = w[l] * cur + (kind === 'sigmoid' ? 0.5 : 0)
        const res = activate(z, kind)
        ds.push(res.deriv)
        acts.push(res.a)
        cur = res.a
      }
      const err = cur - 0.25
      return { loss: 0.5 * err * err, err, acts, ds }
    }

    for (let step = 0; step <= 30; step += 1) {
      const f = forwardLoss()
      if (record) training.push({weights:[...w], activations:f.acts, loss:f.loss, velocities:[...v]})
      if (step % 5 === 0) {
        checkpoints.push(n(Math.min(2, f.loss), 4))
      }
      if (step === 30) break
      let delta = f.err * f.ds[3]
      for (let l = 3; l >= 0; l -= 1) {
        const grad = delta * f.acts[l]
        v[l] = momentum * v[l] - lr * grad
        // Pass the signal back through the same weight used on the forward pass.
        if (l > 0) delta *= w[l] * f.ds[l - 1]
        w[l] += v[l]
      }
    }
    return checkpoints
  }

  const poorScale = kind === 'sigmoid' ? 2.4 : 0.2
  const poorBaselineCurve = runDeepOpt(poorScale, 0.0)
  const goodLossCurve = runDeepOpt(initScale, mu, true)

  return {
    training, samples,
    layerDerivs,
    layerSignalStd,
    goodLossCurve,
    poorScale,
    poorBaselineCurve,
    finalLossGood: goodLossCurve[goodLossCurve.length - 1],
    finalLossPoor: poorBaselineCurve[poorBaselineCurve.length - 1],
  }
}

// ---------------------------------------------------------------------------
// Controls
// ---------------------------------------------------------------------------

const vanishControls: Knob[] = [
  {
    label: ['Shared weight w', '每层权重 w'],
    min: 0.5,
    max: 8.0,
    step: 0.5,
    initial: 6.0,
  },
  {
    label: ['Shared bias b', '每层偏置 b'],
    min: -5.0,
    max: 1.0,
    step: 0.5,
    initial: -3.0,
  },
  {
    label: ['Depth L (layers)', '网络深度 L'],
    min: 2,
    max: 8,
    step: 1,
    initial: 5,
  },
]

const wideControls: Knob[] = [
  {
    label: ['Matrix scale s', '权重矩阵尺度 s'],
    min: 0.5,
    max: 4.5,
    step: 0.5,
    initial: 2.5,
  },
  {
    label: ['Inter-layer rotation θ°', '层间旋转角 θ°'],
    min: 0,
    max: 90,
    step: 15,
    initial: 30,
  },
  {
    label: ['Depth L (layers)', '网络深度 L'],
    min: 2,
    max: 6,
    step: 1,
    initial: 4,
  },
]

const actOptions: Pair[] = [
  ['Sigmoid', 'Sigmoid'],
  ['Tanh', 'Tanh'],
  ['ReLU', 'ReLU'],
]

const obstacleControls: Knob[] = [
  {
    label: ['Activation', '激活函数'],
    min: 0,
    max: actOptions.length - 1,
    step: 1,
    initial: 0,
    options: actOptions,
  },
  {
    label: ['Init scale', '初始化尺度'],
    min: 0.2,
    max: 2.6,
    step: 0.2,
    initial: 1.0,
  },
  {
    label: ['Momentum μ', '动量 μ'],
    min: 0.0,
    max: 0.9,
    step: 0.1,
    initial: 0.7,
  },
]

export const ch5: Unit[] = [
  {
    ...bookCard('ch5-vanishing-exploding'),
    sections: [
      'the_vanishing_gradient_problem',
      "what's_causing_the_vanishing_gradient_problem_unstable_gradients_in_deep_neural_nets",
    ],
    controls: vanishControls,
    frames(parameters: number[], t: Translate): Frame[] {
      const w = readParam(parameters, 0, vanishControls[0])
      const b = readParam(parameters, 1, vanishControls[1])
      const depth = Math.round(readParam(parameters, 2, vanishControls[2]))

      const res = deepChain1D(depth, w, b)
      const layerXs = res.layers.map((item) => item.layer)

      const wSweep = [0.5, 1, 2, 3, 4, 5, 6, 7, 8]
      const sweepLogRatio = wSweep.map((wt) =>
        n(
          Math.log10(
            Math.max(1e-16, deepChain1D(depth, wt, b).ratioLayer1ToLast),
          ),
          3,
        ),
      )
      let focusWIdx = 0
      let bestDist = Infinity
      wSweep.forEach((wt, idx) => {
        const d = Math.abs(wt - w)
        if (d < bestDist) {
          bestDist = d
          focusWIdx = idx
        }
      })

      const first = res.layers[0]
      const last = res.layers[depth - 1]
      const ratioStr =
        res.ratioLayer1ToLast >= 1e-3
          ? String(n(res.ratioLayer1ToLast, 4))
          : res.ratioLayer1ToLast.toExponential(2)
      const change =
        res.ratioLayer1ToLast > 1.05 ? t('larger', '放大')
        : res.ratioLayer1ToLast < 0.95 ? t('smaller', '缩小')
        : t('similar size', '大小相近')

      return [
        {
          title: t('How sensitive is the first switch?', '第一道开关有多灵敏？'),
          body: t(
            `Send 0.5 into a row of switches. The first sees 0.5 × ${n(w)} + (${n(b)}) = ${n(first.z)} and passes on ${n(first.a)}. Its slope ${n(first.sp, 4)} tells you how much a tiny change gets through. Try w = 6 with b = −3, then b = 0.`,
            `把 0.5 送进一排开关。第一道先算 0.5 × ${n(w)} + (${n(b)}) = ${n(first.z)}，再把它变成 ${n(first.a)}。输入轻轻动一下，输出大约动这个幅度的 ${n(first.sp, 4)} 倍，这就是斜率。固定 w = 6，试试把 b 从 −3 调到 0。`,
          ),
          formula: t(
            "z(l) = w·a(l−1) + b,   max σ'(z) = 0.25 at z = 0",
            "z(l) = w·a(l−1) + b，在 z = 0 处 σ'(z) 达到上限 0.25",
          ),
          work: [
            op(t('First score', '第一层总分'), `0.5 × ${w} + (${b})`, first.z),
            op(t('First output', '第一层输出'), `σ(${fmt(first.z)})`, first.a),
            op(t('First slope', '第一层斜率'), `${fmt(first.a)} × (1 − ${fmt(first.a)})`, first.sp),
            op(t('Next score', '第二层总分'), `${fmt(first.a)} × ${w} + (${b})`, res.layers[1].z),
          ],
          figure: {
            kind: 'lines',
            xLabel: t('Layer index l', '层号 l'),
            yLabel: t("Activation derivative σ'(z_l)", "激活导数 σ'(z_l)"),
            x: layerXs,
            series: [
              {
                name: "σ'(z_l)",
                values: res.layers.map((item) => n(item.sp, 4)),
              },
              {
                name: 'a_l = σ(z_l)',
                values: res.layers.map((item) => n(item.a, 4)),
              },
            ],
            focus: 0,
          },
        },
        {
          title: t('What reaches the first switch on the way back?', '最后发现偏差，传回第一道还剩多少？'),
          body: t(
            `We want the last output to be 0. Pass its correction signal back ${depth - 1} times. On the last hop multiply by the weight and the first slope, ${n(w)} × ${n(first.sp, 4)} ≈ ${n(first.stepFactor, 4)}. Multiply all the factors in the table to compare the ends.`,
            `希望末尾输出 0。把末尾的纠错信号往回传 ${depth - 1} 次。传到第一层时，要乘权重再乘这一层的斜率，${n(w)} × ${n(first.sp, 4)} ≈ ${n(first.stepFactor, 4)}。把表中每一步的倍数连乘，就知道传到开头时放大或缩小了多少。`,
          ),
          formula: `|∂C/∂b₁| / |∂C/∂b(${depth})| = ${ratioStr} (${change})`,
          work: [
            op(t('Last signal', '末层纠错'), `(${fmt(last.a)} − 0) × ${fmt(last.sp)}`, last.delta),
            ...res.layers.slice(0, -1).reverse().map(item => op(t('To layer '+item.layer, '传到第 '+item.layer+' 层'), `${fmt(res.layers[item.layer].delta)} × ${w} × ${fmt(item.sp)}`, item.delta)),
          ],
          figure: {
            kind: 'table',
            head: [
              t('Layer l', '层 l'),
              'σ′(z_l)',
              t('Step factor w·σ′', '单步因子 w·σ′'),
              '∂C/∂b_l',
            ],
            rows: res.layers.map((item) => [
              item.layer,
              n(item.sp, 4),
              item.layer === depth ? '—' : n(item.stepFactor, 4),
              Number(item.delta.toExponential(2)),
            ]),
            highlight: 0,
          },
        },
        {
          title: t('How do we see very small signals?', '小数太小看不清，图上怎么读？'),
          body: t(
            'Here a signal of size 1 sits at 0, a tenth at −1, a hundredth at −2. Each step up this log scale means ten times the size. Check the first and last bars. Minus signs here mean small signals, regardless of which way to adjust.',
            '把信号的大小 1 画在 0，0.1 画在 −1，0.01 画在 −2。这样的刻度叫对数刻度，每高 1 格就大 10 倍。比较首尾两根柱子。图上的负号说明数值小于 1，调整方向要另看。',
          ),
          formula: t(
            `log₁₀|∂C/∂b₁| = ${n(res.layers[0].logMag, 2)}   vs   log₁₀|∂C/∂b(${depth})| = ${n(res.layers[depth - 1].logMag, 2)}`,
            `log₁₀|∂C/∂b₁| = ${n(res.layers[0].logMag, 2)}   对比   log₁₀|∂C/∂b(${depth})| = ${n(res.layers[depth - 1].logMag, 2)}`,
          ),
          work: [
            op(t('Last layer', '最后一层'), `log₁₀(${fmt(Math.max(1e-16,Math.abs(last.delta)))})`, last.logMag),
            op(t('First layer', '第一层'), `log₁₀(${fmt(Math.max(1e-16,Math.abs(first.delta)))})`, first.logMag),
            op(t('Chart floor', '图上最小刻度'), 'log₁₀(10⁻¹⁶)', -16),
          ],
          figure: {
            kind: 'bars',
            label: t('log₁₀(|∂C/∂b_l|) by layer', '各层梯度的 log₁₀(|∂C/∂b_l|)'),
            labels: res.layers.map((item) => `L${item.layer}`),
            values: res.layers.map((item) => n(item.logMag, 2)),
          },
        },
        {
          title: t('Does a bigger weight always help?', '把权重调大，就一定能传得更远吗？'),
          body: t(
            'Hold b fixed and compare the weights. At height 0 both ends have equal strength. Below it the signal fades, above it the signal grows. A larger weight can also push a switch into a flat part of its curve, undoing the gain.',
            '固定 b，比一比不同权重。图上 0 表示两端一样强，低于 0 表示往回传时变弱，高于 0 表示变强。调大权重还可能把开关推到曲线平坦处，斜率变小，反而抵消了放大效果。',
          ),
          formula: t(
            `log₁₀(|δ¹/δ^L|) across w ∈ [0.5..8] at b = ${n(b, 1)}`,
            `在 b = ${n(b, 1)} 下扫描 w ∈ [0.5..8] 的 log₁₀(|δ¹/δ^L|)`,
          ),
          work: [
            op(t('First ÷ last', '首尾强度比'), `${fmt(Math.abs(first.delta))} ÷ ${fmt(Math.abs(last.delta))}`, res.ratioLayer1ToLast),
            op(t('Selected w', '当前权重'), `log₁₀(${fmt(res.ratioLayer1ToLast)})`, Math.log10(res.ratioLayer1ToLast)),
            op(t('Nearest sample', '最近的采样权重'), `w = ${wSweep[focusWIdx]}`, sweepLogRatio[focusWIdx]),
          ],
          figure: {
            kind: 'lines',
            xLabel: t('Weight w', '权重 w'),
            yLabel: 'log₁₀(|δ¹ / δ^L|)',
            x: wSweep,
            series: [
              {
                name: t(
                  'Gradient amplification (log₁₀)',
                  '浅深层梯度比值 (log₁₀)',
                ),
                values: sweepLogRatio,
              },
            ],
            focus: focusWIdx,
          },
        },
      ]
    },
    challenge: [
      'Keep the weight at 6. Why does the signal grow with bias −3 but fade with bias 0?',
      '固定权重为 6。偏置是 −3 时信号会越传越强，改成 0 为什么反而会减弱？',
    ],
    answer: [
      'With bias −3 every switch sees 6 × 0.5 − 3 = 0 and has slope 0.25. Each return step multiplies by 6 × 0.25 = 1.5. With bias 0 the first switch sees 3. Its slope is only about 0.045, so the multiplier is about 0.27. Later switches are even flatter.',
      '偏置为 −3 时，每层都收到 6 × 0.5 − 3 = 0，斜率是 0.25。每退一层乘 6 × 0.25 = 1.5。偏置为 0 时，第一层就收到 3，斜率只有约 0.045，乘数变成约 0.27。往后的开关更平。',
    ],
  },
  {
    ...bookCard('ch5-wide-matrix-products'),
    sections: ['unstable_gradients_in_more_complex_networks'],
    controls: wideControls,
    frames(parameters: number[], t: Translate): Frame[] {
      const scale = readParam(parameters, 0, wideControls[0])
      const angleDeg = Math.round(readParam(parameters, 1, wideControls[1]))
      const depth = Math.round(readParam(parameters, 2, wideControls[2]))

      const res = wideJacobian2x2(depth, scale, angleDeg)
      const layerXs = Array.from({ length: depth }, (_, i) => i + 1)
      const j = res.jacobianToLayer1
      const diag0 = n(j[0][0], 5)
      const matrix = (m: Mat2) => m.map(row => '[' + row.map(v => fmt(v)).join(', ') + ']').join(' ')
      const a1 = res.activations[1]
      const w2 = res.weights[1]
      const off01 = n(j[0][1], 5)
      const off10 = n(j[1][0], 5)
      const diag1 = n(j[1][1], 5)

      return [
        {
          title: t('Follow two readings side by side', '并排传两个数，哪一路变化更快？'),
          body: t(
            `Start with 0.4 and −0.3. The first channel computes 0.4 × ${n(scale)} − 0.2, then σ gives ${n(res.activations[1][0])}. The second uses only 35% of that weight and adds 0.2. Each later layer rotates the pair a further ${angleDeg}° before adding its offsets.`,
            `输入 0.4 和 −0.3。第一路先算 0.4 × ${n(scale)} − 0.2，再经 σ 得到 ${n(res.activations[1][0])}。第二路的权重只有第一路的 35%，再加上 0.2。往后每层在加偏置前，旋转角度都会比上一层多 ${angleDeg}°。`,
          ),
          formula: t(
            `a^l = σ(W^l a^{l-1} + b^l),   θ_step = ${angleDeg}°`,
            `a^l = σ(W^l a^{l-1} + b^l)，每层偏转角 = ${angleDeg}°`,
          ),
          probe: {
            label: t('Turn the two inputs', '追踪每层的两个输入'),
            choices: res.weights.map((m,l) => ({
              name: t('Layer ', '层 ') + (l + 1) + ' · ' + (angleDeg*l) + '°',
              rows: [
                op(t('Rotate by θ','按 θ 旋转'), `[cos θ, −sin θ] [sin θ, cos θ] × diag(${scale}, ${fmt(0.35 * scale)})`, matrix(m)),
                ...m.map(([v,w],i) => op(t('Output ', '输出 ') + (i+1),
                  `σ(${fmt(v)} × (${fmt(res.activations[l][0])}) + (${fmt(w)}) × (${fmt(res.activations[l][1])}) ${i === 0 ? '−' : '+'} 0.2)`, res.activations[l+1][i])),
              ],
            })),
          },
          work: [
            op(t('First channel', '第一路'), `σ(0.4 × ${scale} − 0.2)`, a1[0]),
            op(t('Second channel', '第二路'), `σ(−0.3 × 0.35 × ${scale} + 0.2)`, a1[1]),
            op(t('Next layer', '第二层第一路'), `σ(${fmt(w2[0][0])} × ${fmt(a1[0])} + (${fmt(w2[0][1])}) × ${fmt(a1[1])} − 0.2)`, res.activations[2][0]),
          ],
          figure: {
            kind: 'network',
            label: t(
              `2-wide × ${depth}-layer sigmoid chain`,
              `每层 2 神经元 × ${depth} 层网络`,
            ),
            layers: res.activations.map((vec) => [n(vec[0], 3), n(vec[1], 3)]),
            activeLayer: depth,
          },
        },
        {
          title: t('Send a signal down just one channel', '只从一个出口往回传，会走到哪里？'),
          body: t(
            `Send [1, 0] back. Multiply the first column by 1 and the second by 0. The two signals arriving at layer 1 are about [${diag0}, ${off10}]. Sending [0, 1] picks the second column. This table of sensitivities is a Jacobian.`,
            `先从出口传回 [1, 0]。第一列乘 1，第二列乘 0，第一层收到的两个数约为 [${diag0}, ${off10}]。换成 [0, 1] 就只剩第二列。这张记录每一路有多灵敏的表叫雅可比矩阵。`,
          ),
          formula: `δ¹ = J₁ · ∇_a C,   J₁ = [[${diag0}, ${off01}], [${off10}, ${diag1}]]`,
          probe: {
            label: t('Rebuild the sensitivity table','复算每一层的灵敏度表'),
            choices: res.backward.map((jac,l) => {
              const slope = res.localSlopes[l]
              const incoming = res.backward[l+1]
              const w = res.weights[l+1]
              const a = res.activations[l+1]
              return {
                name: 'J' + (l+1),
                rows: [
                  op(t('Slopes','输出乘剩余量'), `[${fmt(a[0])} × (1 − ${fmt(a[0])}), ${fmt(a[1])} × (1 − ${fmt(a[1])})]`,
                    `[${fmt(slope[0][0])}, ${fmt(slope[1][1])}]`),
                  ...(incoming ? [
                    op(t('Read next layer','读下一层结果'), 'J' + (l+2), matrix(incoming)),
                    op(t('Reverse wires','连接反向，行列互换'), matrix(w), matrix(matTranspose2(w))),
                    op(t('Top left','以左上角为例'), `${fmt(slope[0][0])} × (${fmt(w[0][0])} × ${fmt(incoming[0][0])} + ${fmt(w[1][0])} × ${fmt(incoming[1][0])})`, jac[0][0]),
                  ] : []),
                  op(t('This layer','当前结果'), incoming ? 'J' + (l+1) : t('Start with diagonal slopes','先把两项斜率放在对角线'), matrix(jac)),
                ],
              }
            }),
          },
          work: [
            op(t('First input', '第一项'), `${fmt(j[0][0])} × 1 + (${fmt(j[0][1])}) × 0`, j[0][0]),
            op(t('Second input', '第二项'), `${fmt(j[1][0])} × 1 + (${fmt(j[1][1])}) × 0`, j[1][0]),
            op(t('Swap the input', '改从另一路出发'), '[0, 1]', '['+fmt(j[0][1])+', '+fmt(j[1][1])+']'),
          ],
          figure: {
            kind: 'grid',
            label: t(
              'Cumulative 2×2 Jacobian J₁ (rows = δ¹, cols = ∇_a C)',
              '累计 2×2 雅可比矩阵 J₁（行=δ¹，列=∇_a C）',
            ),
            values: [
              [diag0, off01],
              [off10, diag1],
            ],
            active: [
              [0, 0],
              [1, 1],
            ],
          },
        },
        {
          title: t('Which signal travels farther?', '出发时一样强，传回来还一样吗？'),
          body: t(
            `Treat the two arriving numbers as the legs of a right triangle. Square both, add, then take the square root for the length. The two starting directions give lengths ${Number(res.normsDir1[0].toExponential(2))} and ${Number(res.normsDir2[0].toExponential(2))} at layer 1. Compare the first to the second.`,
            `把收到的两个数取绝对值，作为直角三角形两条直角边的长度，分别平方、相加、再开方，就得到信号的长度。从两个出口分别出发，传回第一层的长度是 ${Number(res.normsDir1[0].toExponential(2))} 和 ${Number(res.normsDir2[0].toExponential(2))}。用前者除以后者看看。`,
          ),
          formula: t(
            `||δ¹(e₁)|| / ||δ¹(e₂)|| = ${n(res.anisotropyRatio, 2)}×   (log₁₀ span: ${res.logNormsDir1[0]} vs ${res.logNormsDir2[0]})`,
            `||δ¹(e₁)|| / ||δ¹(e₂)|| = ${n(res.anisotropyRatio, 2)}×（log₁₀ 跨度：${res.logNormsDir1[0]} 对比 ${res.logNormsDir2[0]}）`,
          ),
          work: [
            op(t('First length', '第一路长度'), `√((${fmt(j[0][0])})² + (${fmt(j[1][0])})²)`, res.normsDir1[0]),
            op(t('Second length', '第二路长度'), `√((${fmt(j[0][1])})² + (${fmt(j[1][1])})²)`, res.normsDir2[0]),
            op(t('Compare', '两路相比'), `${fmt(res.normsDir1[0])} ÷ ${fmt(res.normsDir2[0])}`, res.anisotropyRatio),
          ],
          figure: {
            kind: 'lines',
            xLabel: t('Layer index l', '层号 l'),
            yLabel: 'log₁₀(||δ^l||₂)',
            x: layerXs,
            series: [
              { name: t('e₁ = [1, 0] (primary axis)', 'e₁ = [1, 0]（主轴方向）'), values: res.logNormsDir1 },
              { name: t('e₂ = [0, 1] (orthogonal)', 'e₂ = [0, 1]（正交方向）'), values: res.logNormsDir2 },
            ],
            focus: 0,
          },
        },
        {
          title: t('Let the two channels mix', '让两路互相影响，结果会变吗？'),
          body: t(
            'Set the turn to 0°. Each channel stays on its own track, so the two entries off the diagonal are zero. Try 30° and check the table again. Each step can now combine a strong path with a weak one. One number cannot describe both routes.',
            '先把角度调到 0°。两路各走各的，表格右上角和左下角都是 0。再试 30°，回看这两格。每一步都可能把强弱两路混合到一起，只看一条路线就会漏掉另一条的变化。',
          ),
          formula: t(
            `Scale s = ${n(scale, 1)}, θ = ${angleDeg}°, Depth L = ${depth} → ||δ¹(e₁)|| = ${Number(res.normsDir1[0].toExponential(2))}`,
            `尺度 s = ${n(scale, 1)}，θ = ${angleDeg}°，深度 L = ${depth} → ||δ¹(e₁)|| = ${Number(res.normsDir1[0].toExponential(2))}`,
          ),
          work: [
            op(t('Mixed wire', '交叉权重'), `−0.35 × ${scale} × sin(${angleDeg}°)`, w2[0][1]),
            op(t('First route', '第一路首尾比'), `${fmt(res.normsDir1[0])} ÷ ${fmt(res.normsDir1[depth-1])}`, res.normsDir1[0] / res.normsDir1[depth-1]),
            op(t('Second route', '第二路首尾比'), `${fmt(res.normsDir2[0])} ÷ ${fmt(res.normsDir2[depth-1])}`, res.normsDir2[0] / res.normsDir2[depth-1]),
          ],
          figure: {
            kind: 'table',
            head: [
              t('Output direction', '输出误差方向'),
              t('Output ||δ^L||', '末层 ||δ^L||'),
              t('Layer 1 ||δ¹||', '第 1 层 ||δ¹||'),
              t('Ratio ||δ¹||/||δ^L||', '深浅层传递比'),
            ],
            rows: [
              [
                'e₁ = [1, 0]',
                Number(res.normsDir1[depth - 1].toExponential(2)),
                Number(res.normsDir1[0].toExponential(2)),
                n(
                  res.normsDir1[0] / Math.max(1e-16, res.normsDir1[depth - 1]),
                  4,
                ),
              ],
              [
                'e₂ = [0, 1]',
                Number(res.normsDir2[depth - 1].toExponential(2)),
                Number(res.normsDir2[0].toExponential(2)),
                n(
                  res.normsDir2[0] / Math.max(1e-16, res.normsDir2[depth - 1]),
                  4,
                ),
              ],
            ],
            highlight: 0,
          },
        },
      ]
    },
    challenge: [
      'Set the turn to 0° and the scale to 4. Are both channels equally good at returning a signal?',
      '角度调到 0°，尺度调到 4。两路往回传信号一样有力吗？',
    ],
    answer: [
      'Even at 0° the first channel uses 4 and the second uses 0.35 × 4 = 1.4. Each then has its own switch slope. With the angle raised, each route can pick up part of the other too. Check both columns of the table.',
      '即使角度为 0°，第一路用 4，第二路也只用 0.35 × 4 = 1.4。两路还要各乘自己的开关斜率。角度调大，两路还会互相影响。回到表里比较两列就能看出来。',
    ],
  },
  {
    ...bookCard('ch5-other-obstacles'),
    sections: ['other_obstacles_to_deep_learning'],
    controls: obstacleControls,
    frames(parameters: number[], t: Translate): Frame[] {
      const actIdx = readOptionIndex(parameters, 0, obstacleControls[0])
      const initScale = readParam(parameters, 1, obstacleControls[1])
      const mu = readParam(parameters, 2, obstacleControls[2])

      const kinds: ActKind[] = ['sigmoid', 'tanh', 'relu']
      const kind = kinds[actIdx]
      const sim = obstaclesSimulation(kind, initScale, mu)
      const optXs = [0, 5, 10, 15, 20, 25, 30]
      const inspectLayer = (variance: boolean) => ({
        label: t('One unit per layer', '每层各一个单元'),
        choices: sim.samples.map((sample,l) => ({
          name: t('Layer ', '层 ') + (l+1),
          rows: [
            op(t('Weights / bias','每层权重和偏置'), `${initScale} / ${kind === 'sigmoid' ? 0.25 : 0}`, kind),
            op(t('First of 12','第一项'), `${kind}(${fmt(sample.inputs[0])} × ${initScale} + ${kind === 'sigmoid' ? 0.25 : 0})`, sample.outputs[0]),
            ...(variance ? [
              op(t('Twelve outputs','十二项输出'), sample.outputs.map(v=>fmt(v)).join(', '), t('mean ', '平均 ') + fmt(sample.mean)),
              op(t('First square','第一项平方差'), `(${fmt(sample.outputs[0])} − ${fmt(sample.mean)})²`, (sample.outputs[0]-sample.mean)**2),
              op(t('Standard deviation','标准差'), `√(${fmt(12*sample.variance)} ÷ 12)`, Math.sqrt(sample.variance)),
            ] : [
              op(t('Twelve slopes','十二项斜率'), sumTerms(sample.derivatives), sample.derivatives.reduce((s,v) => s + v,0)),
              op(t('Mean slope','平均斜率'), `${fmt(sample.derivatives.reduce((s,v)=>s+v,0))} ÷ 12`, sim.layerDerivs[l]),
            ]),
          ],
        })),
      })
      const layers = [1, 2, 3, 4]

      const slopeHint =
        kind === 'sigmoid'
          ? t('Sigmoid is steepest at 0, with slope 0.25.', 'Sigmoid 在 0 处最灵敏，斜率也只有 0.25。')
          : kind === 'tanh'
            ? t('Tanh is steep near 0 but flat near both ends.', 'Tanh 在 0 附近灵敏，靠近两端就变平。')
            : t('ReLU passes positive inputs and blocks negative ones.', 'ReLU 放行正数，负数都变成 0。')

      return [
        {
          title: t('Try the same twelve inputs on three switches', '同样的 12 个数，换个开关会怎样？'),
          body: t(
            `Feed four layers the numbers −1.1, −0.9, …, 1.1. At each layer add the 12 slopes and divide by 12. The average in layer 4 is ${sim.layerDerivs[3]}. ${slopeHint}`,
            `把 −1.1、−0.9，一直到 1.1 这 12 个数分别送进四层开关。每层把 12 个斜率相加再除以 12。最后一层平均是 ${sim.layerDerivs[3]}。${slopeHint}`,
          ),
          formula: t(
            `Proxy mean |f'(z_l)| [L1..L4] = [${sim.layerDerivs.join(', ')}]`,
            `代理模型各层平均导数 [L1..L4] = [${sim.layerDerivs.join(', ')}]`,
          ),
          probe: inspectLayer(false),
          work: [],
          figure: {
            kind: 'bars',
            label: t(
              `Mean slope f'(z_l) across 4 proxy layers (${t(actOptions[actIdx][0], actOptions[actIdx][1])})`,
              `4 层代理模型平均导数 f'(z_l)（${t(actOptions[actIdx][0], actOptions[actIdx][1])}）`,
            ),
            labels: ['L1', 'L2', 'L3', t('L4 (final hidden)', 'L4（末隐藏层）')],
            values: sim.layerDerivs,
          },
        },
        {
          title: t('Can the last switch still tell inputs apart?', '到了最后，还能分清不同输入吗？'),
          body: t(
            `If all 12 answers match, their spread is zero. To measure spread, square each distance from the mean, average the squares and take the square root. This standard deviation goes from ${sim.layerSignalStd[0]} to ${sim.layerSignalStd[3]}. Values above 10 display as 10.`,
            `如果 12 个答案一样，它们的差异就是 0。把每个答案和平均值之差平方，求这些平方的平均，再开方，就能量出分散程度，叫标准差。图中从 ${sim.layerSignalStd[0]} 变到 ${sim.layerSignalStd[3]}，超过 10 都画成 10。`,
          ),
          formula: t(
            `Proxy layer std(a_l) [L1..L4] = [${sim.layerSignalStd.join(', ')}]`,
            `代理模型各层标准差 std(a_l) [L1..L4] = [${sim.layerSignalStd.join(', ')}]`,
          ),
          probe: inspectLayer(true),
          work: [],
          figure: {
            kind: 'lines',
            xLabel: t('Layer index l', '层号 l'),
            yLabel: t('Sample std(a_l) (plot capped at 10)', '样本标准差 std(a_l)（上限 10）'),
            x: layers,
            series: [
              {
                name: t(
                  `Scale = ${n(initScale, 1)} (proxy)`,
                  `当前尺度 = ${n(initScale, 1)}（代理模型）`,
                ),
                values: sim.layerSignalStd,
              },
              {
                name: t('Unit std reference (1.0)', '单位标准差参考 (1.0)'),
                values: [1, 1, 1, 1],
              },
            ],
            focus: 3,
          },
        },
        {
          title: t('Teach one input to produce 0.25', '只练一道题，30 步后谁更接近答案？'),
          body: t(
            `Now train on 0.9 alone. Score each miss by squaring the gap to 0.25 and halving it. One run starts at weight ${sim.poorScale} and forgets each move. Yours starts at ${n(initScale)} and keeps ${n(mu * 100)}% of each move for the next step. The chart caps loss at 2.`,
            `现在只练输入 0.9 这一题。输出和 0.25 差多少，就把差值平方再除以 2 作为损失。对照组的起始权重是 ${sim.poorScale}，每步都忘掉上次的动作。你这组从 ${n(initScale)} 开始，每步保留上次动作的 ${n(mu * 100)}%。图中损失最多显示到 2。`,
          ),
          formula: t(
            `Chart at step 30 · your loss ${sim.finalLossGood} (scale=${n(initScale, 1)}, μ=${n(mu, 1)})   vs   ${sim.finalLossPoor} (baseline)`,
            `图上第 30 步 · 你的损失 ${sim.finalLossGood}（尺度=${n(initScale, 1)}，μ=${n(mu, 1)}）   对比   ${sim.finalLossPoor}（基线）`,
          ),
          probe: {
            label: t('Review your run at step', '回看你这组的第几步'),
            initial: sim.training.length - 1,
            choices: sim.training.map((p,i) => ({
              name: String(i),
              rows: [
                op(t('Weights','四层各自的权重'), 'W', p.weights.map(v=>fmt(v)).join(', ')),
                op(t('Last moves','上次位移'), 'ΔW', p.velocities.map(v=>fmt(v)).join(', ')),
                ...p.weights.map((w,l) => op(t('Layer ', '层 ') + (l+1),
                  `${kind}(${fmt(p.activations[l])} × (${fmt(w)}) + ${kind === 'sigmoid' ? 0.5 : 0})`,p.activations[l+1])),
                op(t('Loss','实际扣分'), `(${fmt(p.activations[4])} − 0.25)² ÷ 2`, p.loss),
                op(t('Chart','图上读数'), `min(2, ${fmt(p.loss)})`, Math.min(2,p.loss)),
              ],
            })),
          },
          work: [],
          figure: {
            kind: 'lines',
            xLabel: t('Training step', '训练步数'),
            yLabel: t('Proxy 4-layer loss', '四层代理模型损失'),
            x: optXs,
            series: [
              {
                name: t(`Scale ${sim.poorScale}, μ = 0`, `尺度 ${sim.poorScale}，μ = 0`),
                values: sim.poorBaselineCurve,
              },
              {
                name: t(
                  `Scale ${n(initScale, 1)} + μ=${n(mu, 1)}`,
                  `尺度 ${n(initScale, 1)} + μ=${n(mu, 1)}`,
                ),
                values: sim.goodLossCurve,
              },
            ],
            focus: 6,
          },
        },
        {
          title: t('Change just one setting and check again', '到底是哪一项帮了忙？'),
          body: t(
            `Set the starting weight to ${sim.poorScale} and momentum to 0 so both runs match. Now change momentum alone. Did the gap to the target shrink? Repeat with another switch. These tiny trials test the idea behind the studies below.`,
            `把起始权重调到 ${sim.poorScale}，动量设为 0，让两组条件相同。现在只调动量，看看离目标还有多远。换个开关再做一次。下表列出原书的研究线索，右边是这次小实验的结果。`,
          ),
          formula: t(
            'Unstable gradients + Activation + Weight init + Momentum → Deep trainability',
            '梯度稳定性 + 激活函数 + 初始化尺度 + 动量优化 → 深网可训练性',
          ),
          work: [
            op(t('Baseline change', '对照组扣分变化'), `${sim.finalLossPoor} − ${sim.poorBaselineCurve[0]}`, sim.finalLossPoor - sim.poorBaselineCurve[0]),
            op(t('Your change', '你的扣分变化'), `${sim.finalLossGood} − ${sim.goodLossCurve[0]}`, sim.finalLossGood - sim.goodLossCurve[0]),
            op(t('Final difference', '最终读数对比'), `${sim.finalLossGood} − ${sim.finalLossPoor}`, sim.finalLossGood - sim.finalLossPoor),
          ],
          figure: {
            kind: 'table',
            head: [
              t('Obstacle (Ch. 5)', '第 5 章讨论的障碍'),
              t('Research context cited in book', '原书引用文献线索'),
              t('Current proxy readout', '当前代理模型实测'),
            ],
            rows: [
              [
                t('Hidden activation saturation', '深层激活饱和/失活特性'),
                'Glorot & Bengio (2010)',
                t(`L4 mean slope = ${sim.layerDerivs[3]}`, `L4 平均导数 = ${sim.layerDerivs[3]}`),
              ],
              [
                t('Signal spread across depth', '逐层信号尺度传播'),
                'LeCun et al. (1998) / Glorot (2010)',
                t(`L4 std(a) = ${sim.layerSignalStd[3]}`, `L4 标准差 std(a) = ${sim.layerSignalStd[3]}`),
              ],
              [
                t('Init × momentum coupling', '初始化与动量调度耦合'),
                'Sutskever et al. (2013)',
                t(`30-step loss = ${sim.finalLossGood}`, `30 步损失 = ${sim.finalLossGood}`),
              ],
            ],
            highlight: 2,
          },
        },
      ]
    },
    challenge: [
      'If every new push is zero and the cart starts still, can a larger momentum setting make it move?',
      '如果每次新推力都是 0，小车起初也没动，调大动量能让它走起来吗？',
    ],
    answer: [
      'Keeping any fraction of zero still gives zero. A ReLU fed only negative numbers passes no correction. Check whether a signal reaches the weight before trying to keep more of its last move.',
      '上次位移为 0，保留多少都还是 0。例如 ReLU 一直收到负数，就不会传回纠错信号。先查信号有没有传到权重，再决定要不要多保留一些上次的位移。',
    ],
  },
]
