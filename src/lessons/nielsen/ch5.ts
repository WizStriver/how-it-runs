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
      let delta = f.err * f.ds[3]
      for (let l = 3; l >= 0; l -= 1) {
        const grad = delta * f.acts[l]
        v[l] = momentum * v[l] - lr * grad
        w[l] += v[l]
        if (l > 0) {
          delta = delta * w[l] * f.ds[l - 1]
        }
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

      const isExploding = res.ratioLayer1ToLast > 1.05
      const ratioStr =
        res.ratioLayer1ToLast >= 1e-3
          ? String(n(res.ratioLayer1ToLast, 4))
          : res.ratioLayer1ToLast.toExponential(2)
      const regimeHintEn = isExploding
        ? 'When |∂C/∂b₁| exceeds the output layer by orders of magnitude, shallow layers blow up or oscillate wildly.'
        : 'Missing orders of magnitude mean early weights crawl or freeze while deeper layers still move.'
      const regimeHintZh = isExploding
        ? '浅层梯度远超末层几个数量级时，靠前的层极易剧烈震荡甚至溢出。'
        : '浅层落后末层几个数量级时，靠前隐藏层几乎学不动，而末层仍在更新。'

      return [
        {
          title: t(
            'Forward cascade: z_l and derivative σ′(z_l)',
            '正向逐层传递与激活导数 σ′(z_l)',
          ),
          body: t(
            `At w = ${n(w, 1)}, b = ${n(b, 1)}, Layer 1 gets z₁ = ${n(res.layers[0].z, 2)} (σ′ = ${n(res.layers[0].sp, 4)}) while output Layer ${depth} sees z_${depth} = ${n(res.layers[depth - 1].z, 2)} (σ′ = ${n(res.layers[depth - 1].sp, 4)}). Notice how b ≈ 0 with large w saturates σ′ toward 0.`,
            `在 w = ${n(w, 1)}、b = ${n(b, 1)} 时，第 1 层 z₁ = ${n(res.layers[0].z, 2)}（σ′ = ${n(res.layers[0].sp, 4)}），第 ${depth} 层 z_${depth} = ${n(res.layers[depth - 1].z, 2)}（σ′ = ${n(res.layers[depth - 1].sp, 4)}）。若 w 很大而 b ≈ 0，层层正数累加会把 σ′ 推向 0。`,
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
          title: t(
            'Chain product: ∂C/∂b_1 = δ^L · ∏ w σ′(z_l)',
            '反向链式连乘：每多一层再乘一次 w σ′(z_l)',
          ),
          body: t(
            `Each step backward multiplies by w·σ'(z_l). With w = 1, σ' ≤ 0.25 guarantees decay by at least 4× per layer; with w = 6 and b = -3 keeping z near 0, w·σ' > 1 amplifies error backward.`,
            `从输出层往回每退一步，梯度都要再乘一次 w·σ'(z_l)。当 w = 1 时每层至少缩水 4 倍；而 w = 6、b = -3 把 z 拉回 0 附近时，w·σ' > 1 反而令梯度向浅层指数放大。`,
          ),
          formula: `|∂C/∂b₁| / |∂C/∂b(${depth})| = ${ratioStr} (${isExploding ? t('exploding', '爆炸放大') : t('vanishing', '逐层衰减')})`,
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
          title: t(
            'Log-scale gradient profile across depth',
            '各层梯度对数尺度分布 log₁₀|∂C/∂b_l|',
          ),
          body: t(
            `Early Layer 1 logs ${n(res.layers[0].logMag, 2)} vs output Layer ${depth} log ${n(res.layers[depth - 1].logMag, 2)}. ${regimeHintEn}`,
            `第 1 层梯度量级 log₁₀|∂C/∂b₁| = ${n(res.layers[0].logMag, 2)}，末层为 ${n(res.layers[depth - 1].logMag, 2)}。${regimeHintZh}`,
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
          title: t(
            "Razor's edge between vanishing and explosion",
            '消失与爆炸之间的狭窄平衡点',
          ),
          body: t(
            'Sweeping w from 0.5 to 8 at fixed b shows why hand-balancing fails: keeping every factor w·σ′(z_l) ≈ 1 across many layers is fragile, especially once bias or input shifts push z into saturation.',
            '固定偏置 b 扫描权重 w：绝大多数区域要么掉进 < 0（梯度消失），要么冲向 > 0（梯度爆炸），靠手调刚好令多层连乘等于 1 极为脆弱。',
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
          title: t(
            'Wide deep network activations',
            '每层 2 神经元的深层网络正向传播',
          ),
          body: t(
            `Each layer multiplies by an anisotropic 2×2 matrix of scale s = ${n(scale, 1)} rotated by ${angleDeg}° per layer, giving output activations [${n(res.activations[depth][0], 3)}, ${n(res.activations[depth][1], 3)}].`,
            `每一层采用尺度为 s = ${n(scale, 1)}、逐层旋转 ${angleDeg}° 的各向异性 2×2 权重矩阵（主轴强度 s 与次轴 0.35s），前传至第 ${depth} 层得激活 [${n(res.activations[depth][0], 3)}, ${n(res.activations[depth][1], 3)}]。`,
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
          title: t(
            'Backward Jacobian matrix product J₁',
            '反向雅可比矩阵连乘 J₁ = Σ′₁ (W²)ᵀ … Σ′_L',
          ),
          body: t(
            `Backpropagation multiplies alternating diagonal Σ'(z^l) and transposed weight matrices (W^{l+1})ᵀ. The resulting 2×2 matrix J₁ maps any output gradient directly into Layer 1 error δ¹.`,
            `反向传播变成对角阵 Σ'(z^l) 与权重转置 (W^{l+1})ᵀ 交替连乘。下方的 2×2 累计雅可比矩阵 J₁ 把输出梯度直接映射到第 1 层误差 δ¹。`,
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
          title: t(
            'Orthogonal directions amplify or shrink differently',
            '不同正交输出误差方向上的衰减/放大分化',
          ),
          body: t(
            `Propagating unit error along e₁ = [1, 0] gives ||δ¹|| = ${Number(res.normsDir1[0].toExponential(2))}, whereas orthogonal e₂ = [0, 1] gives ${Number(res.normsDir2[0].toExponential(2))} (${n(res.anisotropyRatio, 2)}× spread at Layer 1).`,
            `沿输出误差 e₁ = [1, 0] 反传到第 1 层的模长为 ${Number(res.normsDir1[0].toExponential(2))}，正交方向 e₂ = [0, 1] 则为 ${Number(res.normsDir2[0].toExponential(2))}，首层分离比达 ${n(res.anisotropyRatio, 2)}×。`,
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
          title: t(
            'How rotation θ mixes modes & causes generic instability',
            '层间旋转角 θ 如何混合模式并造成普遍不稳定',
          ),
          body: t(
            angleDeg === 0
              ? `At θ = 0°, e₁ and e₂ stay uncoupled across every layer, so each axis scales independently along s vs 0.35s. Rotating θ away from 0° couples the weaker 0.35s mode into the strong axis.`
              : `At θ = 0° e₁ and e₂ stay uncoupled; with current θ = ${angleDeg}°, successive rotations mix the weaker 0.35s axis with the primary s axis across depth, yet sigmoid Σ' saturation still shrinks norms unless balanced.`,
            angleDeg === 0
              ? `当 θ = 0° 时，e₁ 与 e₂ 在各层互不串扰，两个方向各自按主轴 s 与次轴 0.35s 独立缩放；将 θ 调离 0° 才会使两者相互耦合。`
              : `θ = 0° 时两轴互不串扰；当前 θ = ${angleDeg}° 会逐层把次轴 0.35s 与主轴 s 混合传递，但在 Sigmoid Σ' 压制下深层梯度仍普遍趋于衰减。`,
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

      const beatBaseline = sim.finalLossGood <= sim.finalLossPoor + 1e-9
      const actNuanceEn =
        kind === 'sigmoid'
          ? `Sigmoid stays capped at ≤ 0.25 and its positive (0, 1) outputs bias deeper layers toward flat saturation (Glorot & Bengio 2010 found evidence of final-hidden-layer saturation early in training).`
          : kind === 'tanh'
            ? `tanh is zero-centered near moderate scale, giving healthy slopes around 0—yet pushing init scale large (such as ≥ 2) still saturates its ±1 tails visibly.`
            : `ReLU keeps slope 1 on positive pre-activations (z > 0), but negative pre-activations (z ≤ 0) output 0 with zero gradient (~0.5 mean slope on signed inputs), so dead negative units can stop updating.`
      const actNuanceZh =
        kind === 'sigmoid'
          ? `Sigmoid 导数上限只有 0.25，且输出恒正会抬高深层加权和；Glorot & Bengio（2010，原书文献背景）发现它容易在最后几个隐藏层过早饱和而拖慢学习。`
          : kind === 'tanh'
            ? `tanh 在温和尺度下以 0 为中心、斜率较高，但若把初始化尺度拉大（例如 ≥ 2），同样会被推入 ±1 饱和区而使导数变小。`
            : `ReLU 在正半轴 (z > 0) 保留斜率 1，但在非正区间 (z ≤ 0) 导数为 0（对称有符号输入下平均斜率约 0.5），落入负半轴的失活单元可能停止更新。`

      return [
        {
          title: t(
            '4-layer scalar proxy: activation slopes across signed inputs',
            '四层标量代理模型：有符号输入下的逐层平均导数',
          ),
          body: t(
            `Across 12 signed inputs in [−1.1, 1.1] through this 4-layer scalar proxy (${t(actOptions[actIdx][0], actOptions[actIdx][1])}, scale ${n(initScale, 1)}), Layer 4 mean derivative is ${sim.layerDerivs[3]}. ${actNuanceEn}`,
            `在该四层标量代理模型中取 [−1.1, 1.1] 内 12 个对称输入（${t(actOptions[actIdx][0], actOptions[actIdx][1])}，尺度 ${n(initScale, 1)}），第 4 层平均导数为 ${sim.layerDerivs[3]}。${actNuanceZh}`,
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
          title: t(
            'Activation spread std(a_l) across proxy layers',
            '初始化尺度下代理模型的逐层激活标准差 std(a_l)',
          ),
          body: t(
            `Across the same 12 signed inputs in our scalar proxy, layerwise std(a_l) evolves as [${sim.layerSignalStd.join(' → ')}] (capped at 10 on plot). Scales too small shrink signals toward 0; scales too large drive nonlinear saturation or blowup.`,
            `同一组有符号输入经四层标量代理前传后，各层激活标准差 std(a_l) 为 [${sim.layerSignalStd.join(' → ')}]（纵轴上限截断为 10）。尺度过小令信号衰减归零，过大则引向饱和或发散。`,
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
          title: t(
            'Coupled 4-layer optimization: init scale × momentum μ',
            '初始化尺度与动量 μ 的耦合优化对比（Sutskever 等 2013 线索）',
          ),
          body: t(
            `In this 30-step 4-layer scalar proxy optimization, fixed poor-scale / zero-momentum baseline ends at loss ${sim.finalLossPoor}, while scale = ${n(initScale, 1)} and μ = ${n(mu, 1)} ends at ${sim.finalLossGood} (${beatBaseline ? 'matches or improves over baseline' : 'worse than baseline at this setting'}). Sutskever et al. (2013, historical note) studied how random init and momentum schedule work together.`,
            `在该 30 步四层标量代理优化中，固定差尺度且无动量基线停在损失 ${sim.finalLossPoor}，当前尺度 ${n(initScale, 1)} 与动量 μ = ${n(mu, 1)} 达到 ${sim.finalLossGood}（${beatBaseline ? '不差于或优于基线' : '当前设置反而劣于基线'}）。原书引用的 Sutskever 等（2013）探讨了初始化尺度与动量调度如何协同影响深网训练。`,
          ),
          formula: t(
            `Proxy 30-step loss: ${sim.finalLossGood} (scale=${n(initScale, 1)}, μ=${n(mu, 1)})   vs   ${sim.finalLossPoor} (baseline)`,
            `30 步代理损失：${sim.finalLossGood}（尺度=${n(initScale, 1)}，μ=${n(mu, 1)}）   对比   ${sim.finalLossPoor}（基线）`,
          ),
          figure: {
            kind: 'lines',
            xLabel: t('Training step', '训练步数'),
            yLabel: t('Proxy 4-layer loss', '四层代理模型损失'),
            x: optXs,
            series: [
              {
                name: t('Poor init + μ=0 baseline', '差初始化 + 无动量基线'),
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
          title: t(
            'Synthesis: unstable gradients are one piece of a coupled puzzle',
            '小结：不稳定梯度只是深网训练多因素拼图中的关键一块',
          ),
          body: t(
            'Chapter 5 concludes that unstable gradients interact with activation choices, random weight initialization, and optimization dynamics such as momentum—together shaping deep trainability.',
            '第 5 章总结：训练深层网络并非单一问题，梯度传播、激活函数选择、随机初始化尺度与动量等优化机制彼此耦合，共同决定深层网络能否顺利训练。',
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
