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

  let curActs = [...inputs]
  for (let l = 0; l < 4; l += 1) {
    const nextActs: number[] = []
    let derivSum = 0
    for (const x of curActs) {
      const z = initScale * x + bias
      const res = activate(z, kind)
      nextActs.push(res.a)
      derivSum += res.deriv
    }
    const meanAct = nextActs.reduce((s, v) => s + v, 0) / nextActs.length
    const variance =
      nextActs.reduce((s, v) => s + (v - meanAct) ** 2, 0) / nextActs.length
    layerDerivs.push(n(derivSum / nextActs.length, 4))
    layerSignalStd.push(n(Math.min(10, Math.sqrt(variance)), 3))
    curActs = nextActs
  }

  // Coupled 4-layer scalar proxy optimization toward target y = 0.25
  const runDeepOpt = (scale: number, momentum: number) => {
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
  const goodLossCurve = runDeepOpt(initScale, mu)

  return {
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
      'Why does increasing w from 1 to 6 at bias b = 0 fail to cause exploding gradients in sigmoid layers?',
      '当偏置 b = 0 时，为什么把权重从 w = 1 加大到 w = 6 依然不会产生梯度爆炸，反而还是梯度消失？',
    ],
    answer: [
      'Because positive w·a at b = 0 saturates z_l toward large positive values where σ′(z_l) shrinks faster than w grows, keeping w·σ′(z_l) < 1.',
      '因为 b = 0 时较大的正权重把 z_l 推到远大于 0 的位置，σ′(z_l) 指数坍缩的速度超过 w 的增长，导致乘积 w·σ′(z_l) 仍然小于 1。',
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
      'Why is stabilizing wide networks harder than picking one scalar weight w ≈ 4?',
      '为什么在每层有很多神经元的宽网络里，单靠挑一个标量权重值 w ≈ 4 依然难以稳定各层梯度？',
    ],
    answer: [
      'Because backprop multiplies matrices Σ′(z^l)(W^{l+1})ᵀ across every direction simultaneously; different directions have different singular values and still vanish unless all active modes stay balanced.',
      '因为反向传播同时沿着矩阵的多个方向连乘 Σ′(z^l)(W^{l+1})ᵀ；不同方向的奇异值各不相同，旋转与缩放叠加后很难所有方向同时保持为 1。',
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
            `Feed four layers the numbers −1.1, −0.9, …, 1.1. At each layer add the 12 slopes and divide by 12. The last average is ${sim.layerDerivs[3]}. ${slopeHint}`,
            `把 −1.1、−0.9，一直到 1.1 这 12 个数分别送进四层开关。每层把 12 个斜率相加再除以 12。最后一层平均是 ${sim.layerDerivs[3]}。${slopeHint}`,
          ),
          formula: t(
            `Proxy mean |f'(z_l)| [L1..L4] = [${sim.layerDerivs.join(', ')}]`,
            `代理模型各层平均导数 [L1..L4] = [${sim.layerDerivs.join(', ')}]`,
          ),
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
            `Loss at step 30 ${sim.finalLossGood} (scale=${n(initScale, 1)}, μ=${n(mu, 1)})   vs   ${sim.finalLossPoor} (baseline)`,
            `第 30 步损失 ${sim.finalLossGood}（尺度=${n(initScale, 1)}，μ=${n(mu, 1)}）   对比   ${sim.finalLossPoor}（基线）`,
          ),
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
      'Why does fixing only the gradient formula fail if a sigmoid hidden layer already starts saturated or momentum μ = 0 gets stuck on flat ravines?',
      '如果隐藏层在开局就已经饱和，或者没有动量在平坦山谷中推进，为什么单靠“换个公式”仍然很难把深层网络练动？',
    ],
    answer: [
      'A small local derivative can suppress a valid error signal. Tanh also flattens at large magnitudes, and a negative ReLU input has zero slope. Inspect the visited pre-activations and the update sizes separately. Momentum can help accumulate consistent gradients, but a useful gradient must reach the parameter first.',
      '局部导数很小就会压低原本有效的误差信号。tanh 在大幅输入时也会饱和，而 ReLU 在负输入处斜率为零。先检查各层实际到达的激活前数值，再看更新步幅。动量能累积方向一致的梯度，前提是参数收到了有用的梯度。',
    ],
  },
]
