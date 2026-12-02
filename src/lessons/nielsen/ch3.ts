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

// ---------------------------------------------------------------------------
// Exported pure helpers for Unit 1..6 math verification
// ---------------------------------------------------------------------------

export function singleNeuronTrainingComparison(
  z0: number,
  eta: number,
  steps = 60,
): {
  quadOutputs: number[]
  ceOutputs: number[]
  quadGrad0: number
  ceGrad0: number
  sp0: number
} {
  let wQ = z0
  let wCE = z0
  const quadOutputs: number[] = []
  const ceOutputs: number[] = []

  const s0 = sigmoid(z0)
  const sp0 = s0 * (1 - s0)
  const quadGrad0 = (s0 - 0) * sp0
  const ceGrad0 = s0 - 0

  for (let step = 0; step <= steps; step += 1) {
    const aQ = sigmoid(wQ)
    const aCE = sigmoid(wCE)
    if (step % 10 === 0) {
      quadOutputs.push(n(aQ, 4))
      ceOutputs.push(n(aCE, 4))
    }
    wQ -= eta * aQ * aQ * (1 - aQ)
    wCE -= eta * aCE
  }

  return { quadOutputs, ceOutputs, quadGrad0, ceGrad0, sp0 }
}

export function softmaxProbs(logits: readonly number[]): number[] {
  const maxLogit = Math.max(...logits)
  const exps = logits.map((v) => Math.exp(v - maxLogit))
  const sum = exps.reduce((a, b) => a + b, 0)
  return exps.map((e) => e / sum)
}

export function polyFeatures(x: number, degree = 6): number[] {
  const feats = [1, x]
  for (let k = 2; k <= degree; k += 1) {
    feats.push(((2 * k - 1) * x * feats[k - 1] - (k - 1) * feats[k - 2]) / k)
  }
  return feats.slice(0, degree + 1)
}

export function fitPolyRegularized(
  mode: 'none' | 'l2' | 'l1',
  lambda: number,
  noiseScale: number,
): {
  weights: number[]
  trainHistory: number[]
  valHistory: number[]
  evalX: number[]
  predY: number[]
  trueY: number[]
  l2Norm: number
  l1Norm: number
  nonZeroCount: number
} {
  const nTrain = 7
  const trainX = Array.from(
    { length: nTrain },
    (_, i) => -0.95 + (1.9 * i) / (nTrain - 1),
  )
  const noisePattern = [0.8, -0.95, 0.9, -0.75, 0.85, -0.9, 0.7]
  const trainY = trainX.map(
    (x, i) => 0.65 * Math.sin(Math.PI * x) + noiseScale * noisePattern[i],
  )

  const nVal = 20
  const valX = Array.from(
    { length: nVal },
    (_, i) => -0.92 + (1.84 * i) / (nVal - 1),
  )
  const valY = valX.map((x) => 0.65 * Math.sin(Math.PI * x))

  const dims = 7
  const w = new Array<number>(dims).fill(0)
  const lr = 0.25
  const steps = 400
  const trainHistory: number[] = []
  const valHistory: number[] = []

  const mse = (xs: number[], ys: number[]) =>
    xs.reduce((sum, x, idx) => {
      const f = polyFeatures(x, 6)
      const pred = f.reduce((acc, val, k) => acc + val * w[k], 0)
      const err = pred - ys[idx]
      return sum + err * err
    }, 0) / xs.length

  for (let step = 0; step <= steps; step += 1) {
    if (step % 80 === 0) {
      trainHistory.push(n(mse(trainX, trainY), 4))
      valHistory.push(n(mse(valX, valY), 4))
      if (step === steps) break
    }
    const grad = new Array<number>(dims).fill(0)
    for (let i = 0; i < nTrain; i += 1) {
      const f = polyFeatures(trainX[i], 6)
      const pred = f.reduce((acc, val, k) => acc + val * w[k], 0)
      const err = pred - trainY[i]
      for (let k = 0; k < dims; k += 1) {
        grad[k] += (err * f[k]) / nTrain
      }
    }
    for (let k = 0; k < dims; k += 1) {
      if (k === 0) {
        w[k] -= lr * grad[k]
      } else if (mode === 'l2') {
        w[k] -= lr * (grad[k] + (lambda / nTrain) * w[k])
      } else if (mode === 'l1') {
        const next = w[k] - lr * grad[k]
        const thresh = (lr * lambda) / nTrain
        if (next > thresh) w[k] = next - thresh
        else if (next < -thresh) w[k] = next + thresh
        else w[k] = 0
      } else {
        w[k] -= lr * grad[k]
      }
    }
  }

  const evalX = Array.from({ length: 9 }, (_, i) => -1 + 0.25 * i)
  const predY = evalX.map((x) => {
    const f = polyFeatures(x, 6)
    return n(
      f.reduce((acc, val, k) => acc + val * w[k], 0),
      3,
    )
  })
  const trueY = evalX.map((x) => n(0.65 * Math.sin(Math.PI * x), 3))

  const nonBias = w.slice(1)
  const l2Norm = Math.sqrt(nonBias.reduce((s, v) => s + v * v, 0))
  const l1Norm = nonBias.reduce((s, v) => s + Math.abs(v), 0)
  const nonZeroCount = nonBias.filter((v) => Math.abs(v) > 1e-4).length

  return {
    weights: w.map((v) => n(v, 3)),
    trainHistory,
    valHistory,
    evalX,
    predY,
    trueY,
    l2Norm,
    l1Norm,
    nonZeroCount,
  }
}

export function dropoutEnsembleAnalysis(
  keepProb: number,
  noiseLevel: number,
): {
  unscaledSubsetOutputs: number[]
  exactEnsembleMean: number
  scaledFullPass: number
  maskedCount: number
  noisyErrorUnscaled: number
  noisyErrorScaled: number
} {
  const hiddenActs = [0.92, 0.78, 0.61, 0.85]
  const outWeights = [1.2, 0.9, -1.0, 0.8]
  const fullLogit = hiddenActs.reduce((sum, h, i) => sum + h * outWeights[i], 0)
  const scaledFullPass = keepProb * fullLogit

  // Exact analytic expectation over Bernoulli(keepProb) masks equals keepProb * fullLogit,
  // and we compute all 2^4 = 16 masks explicitly to verify the combinatorial sum.
  let exactEnsembleMean = 0
  const unscaledSubsetOutputs: number[] = []
  for (let mask = 0; mask < 16; mask += 1) {
    let prob = 1
    let sum = 0
    for (let i = 0; i < 4; i += 1) {
      const keep = ((mask >> i) & 1) === 1
      prob *= keep ? keepProb : 1 - keepProb
      if (keep) sum += hiddenActs[i] * outWeights[i]
    }
    exactEnsembleMean += prob * sum
    if (mask === 5 || mask === 10 || mask === 12 || mask === 15) {
      unscaledSubsetOutputs.push(sum)
    }
  }

  const maskedCount = 4 - Math.max(1, Math.round(keepProb * 4))
  const noisyFull = Math.abs(noiseLevel * outWeights[0])
  const noisyScaled = Math.abs(keepProb * noiseLevel * outWeights[0])

  return {
    unscaledSubsetOutputs,
    exactEnsembleMean,
    scaledFullPass,
    maskedCount,
    noisyErrorUnscaled: noisyFull,
    noisyErrorScaled: noisyScaled,
  }
}

export function weightInitSimulation(
  fanIn: number,
  activeFrac: number,
  biasStd: number,
): {
  theoreticalNaiveStd: number
  theoreticalScaledStd: number
  empiricalNaiveStd: number
  empiricalScaledStd: number
  naiveSaturatedPct: number
  scaledSaturatedPct: number
  naiveMeanPrime: number
  scaledMeanPrime: number
  naiveCurve: number[]
  scaledCurve: number[]
} {
  const nActive = Math.max(1, Math.round(fanIn * activeFrac))
  const samples = 200

  let seed = 1337
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return (seed + 0.5) / 4294967296
  }
  const nextNormal = () => {
    const u1 = Math.max(1e-9, nextRand())
    const u2 = nextRand()
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
  }

  // Because sum of nActive iid N(0, sigma_w^2) is exact N(0, nActive * sigma_w^2),
  // drawing that aggregate directly lets us simulate n_in=1000 cleanly in microseconds.
  const zNaive: number[] = []
  const zScaled: number[] = []
  const naiveSigma = Math.sqrt(nActive)
  const scaledSigma = Math.sqrt(nActive / fanIn)

  for (let i = 0; i < samples; i += 1) {
    const base = nextNormal()
    const bias = biasStd * nextNormal()
    zNaive.push(naiveSigma * base + bias)
    zScaled.push(scaledSigma * base + bias)
  }

  const stats = (arr: number[]) => {
    const mean = arr.reduce((a, b) => a + b, 0) / arr.length
    const variance = arr.reduce((a, b) => a + (b - mean) ** 2, 0) / arr.length
    const sat = (arr.filter((v) => Math.abs(v) > 4).length / arr.length) * 100
    const meanPrime =
      arr.reduce((a, v) => {
        const s = sigmoid(v)
        return a + s * (1 - s)
      }, 0) / arr.length
    return { std: Math.sqrt(variance), sat, meanPrime }
  }

  const stNaive = stats(zNaive)
  const stScaled = stats(zScaled)

  // Real 20-epoch quadratic learning speed using representative std as initial w0
  let wN = stNaive.std
  let wS = stScaled.std
  const naiveCurve: number[] = []
  const scaledCurve: number[] = []
  for (let epoch = 0; epoch <= 20; epoch += 5) {
    naiveCurve.push(n(0.5 * sigmoid(wN) ** 2, 4))
    scaledCurve.push(n(0.5 * sigmoid(wS) ** 2, 4))
    for (let k = 0; k < 5; k += 1) {
      const aN = sigmoid(wN)
      wN -= 0.35 * aN * aN * (1 - aN)
      const aS = sigmoid(wS)
      wS -= 0.35 * aS * aS * (1 - aS)
    }
  }

  return {
    theoreticalNaiveStd: Math.sqrt(nActive + biasStd * biasStd),
    theoreticalScaledStd: Math.sqrt(activeFrac + biasStd * biasStd),
    empiricalNaiveStd: stNaive.std,
    empiricalScaledStd: stScaled.std,
    naiveSaturatedPct: stNaive.sat,
    scaledSaturatedPct: stScaled.sat,
    naiveMeanPrime: stNaive.meanPrime,
    scaledMeanPrime: stScaled.meanPrime,
    naiveCurve,
    scaledCurve,
  }
}

export function ravineOptimizationCompare(
  mu: number,
  eta: number,
): {
  sgdLogCosts: number[]
  momLogCosts: number[]
  hessianLogCosts: number[]
  sgdFinalCost: number
  momFinalCost: number
} {
  // C(u, v) = 0.5*u^2 + 8*v^2 starting at (3, 1); Hessians are diag(1, 16)
  const cost = (u: number, v: number) => 0.5 * u * u + 8 * v * v
  let uS = 3
  let vS = 1
  let uM = 3
  let vM = 1
  let velU = 0
  let velV = 0

  const sgdLogCosts: number[] = []
  const momLogCosts: number[] = []
  const hessianLogCosts: number[] = []

  for (let step = 0; step <= 25; step += 1) {
    if (step % 5 === 0) {
      sgdLogCosts.push(n(Math.log10(Math.max(1e-12, cost(uS, vS))), 3))
      momLogCosts.push(n(Math.log10(Math.max(1e-12, cost(uM, vM))), 3))
      hessianLogCosts.push(step === 0 ? n(Math.log10(cost(3, 1)), 3) : -12)
    }
    const gUs = uS
    const gVs = 16 * vS
    uS -= eta * gUs
    vS -= eta * gVs

    const gUm = uM
    const gVm = 16 * vM
    velU = mu * velU - eta * gUm
    velV = mu * velV - eta * gVm
    uM += velU
    vM += velV
  }

  return {
    sgdLogCosts,
    momLogCosts,
    hessianLogCosts,
    sgdFinalCost: cost(uS, vS),
    momFinalCost: cost(uM, vM),
  }
}

export function sigmoidTanhEquivalence(z: number): {
  sig: number
  viaTanh: number
} {
  return {
    sig: sigmoid(z),
    viaTanh: (1 + Math.tanh(z / 2)) / 2,
  }
}

// ---------------------------------------------------------------------------
// Controls per unit
// ---------------------------------------------------------------------------

const ceControls: Knob[] = [
  {
    label: ['Initial logit z₀', '初始加权和 z₀'],
    min: 0,
    max: 4,
    step: 0.5,
    initial: 3.0,
  },
  {
    label: ['Learning rate η', '学习率 η'],
    min: 0.05,
    max: 0.5,
    step: 0.05,
    initial: 0.15,
  },
  {
    label: ['Wrong-class boost', '错误类 logit 偏移'],
    min: -1,
    max: 3,
    step: 0.5,
    initial: 1.0,
  },
]

const regOptions: Pair[] = [
  ['None', '无正则化'],
  ['L2 decay', 'L2 权重衰减'],
  ['L1 sparsity', 'L1 稀疏惩罚'],
]

const regControls: Knob[] = [
  {
    label: ['Regularizer', '正则化方式'],
    min: 0,
    max: regOptions.length - 1,
    step: 1,
    initial: 1,
    options: regOptions,
  },
  {
    label: ['Strength λ', '正则强度 λ'],
    min: 0,
    max: 0.4,
    step: 0.05,
    initial: 0.15,
  },
  {
    label: ['Training noise σ', '训练噪声 σ'],
    min: 0,
    max: 0.5,
    step: 0.05,
    initial: 0.25,
  },
]

const expOptions: Pair[] = [
  ['1× base', '1× 原样本'],
  ['2× shifted', '2× 平移扩充'],
  ['4× shift+rot', '4× 平移旋转'],
  ['8× full aug', '8× 充分扩充'],
]

const dropoutControls: Knob[] = [
  {
    label: ['Keep probability p', '保留概率 p'],
    min: 0.4,
    max: 1.0,
    step: 0.1,
    initial: 0.6,
  },
  {
    label: ['Data expansion', '数据扩充倍数'],
    min: 0,
    max: expOptions.length - 1,
    step: 1,
    initial: 2,
    options: expOptions,
  },
  {
    label: ['Input noise', '输入扰动强度'],
    min: 0,
    max: 0.6,
    step: 0.05,
    initial: 0.25,
  },
]

const fanInOptions: Pair[] = [
  ['10 inputs', '10 个输入'],
  ['100 inputs', '100 个输入'],
  ['500 inputs', '500 个输入'],
  ['1000 inputs', '1000 个输入'],
]

const initControls: Knob[] = [
  {
    label: ['Fan-in n_in', '输入连接数 n_in'],
    min: 0,
    max: fanInOptions.length - 1,
    step: 1,
    initial: 2,
    options: fanInOptions,
  },
  {
    label: ['Active fraction', '激活输入比例'],
    min: 0.1,
    max: 1.0,
    step: 0.1,
    initial: 0.5,
  },
  {
    label: ['Bias std', '偏置标准差'],
    min: 0,
    max: 1.5,
    step: 0.25,
    initial: 0.5,
  },
]

const batchOptsCh3: Pair[] = [
  ['m = 1', 'm = 1'],
  ['m = 10', 'm = 10'],
  ['m = 50', 'm = 50'],
]

const hyperControls: Knob[] = [
  {
    label: ['Learning rate η', '学习率 η'],
    min: 0.05,
    max: 2.0,
    step: 0.15,
    initial: 0.5,
  },
  {
    label: ['Early-stop patience', '早停耐心轮数'],
    min: 1,
    max: 5,
    step: 1,
    initial: 2,
  },
  {
    label: ['Mini-batch size m', '小批量大小 m'],
    min: 0,
    max: batchOptsCh3.length - 1,
    step: 1,
    initial: 1,
    options: batchOptsCh3,
  },
]

const momentumControls: Knob[] = [
  {
    label: ['Momentum μ', '动量系数 μ'],
    min: 0,
    max: 0.95,
    step: 0.05,
    initial: 0.7,
  },
  {
    label: ['Step size η', '学习率 η'],
    min: 0.02,
    max: 0.11,
    step: 0.01,
    initial: 0.06,
  },
  {
    label: ['Probe input z', '探测输入 z'],
    min: -3,
    max: 3,
    step: 0.5,
    initial: 1.5,
  },
]

export const ch3: Unit[] = [
  {
    ...bookCard('ch3-cross-entropy-softmax'),
    sections: [
      'the_cross-entropy_cost_function',
      'introducing_the_cross-entropy_cost_function',
      'using_the_cross-entropy_to_classify_mnist_digits',
      'what_does_the_cross-entropy_mean_where_does_it_come_from',
      'softmax',
    ],
    controls: ceControls,
    frames(parameters: number[], t: Translate): Frame[] {
      const z0 = readParam(parameters, 0, ceControls[0])
      const eta = readParam(parameters, 1, ceControls[1])
      const boost = readParam(parameters, 2, ceControls[2])

      const cmp = singleNeuronTrainingComparison(z0, eta, 60)
      const epochs = [0, 10, 20, 30, 40, 50, 60]
      const logits = [1.8, 0.6 + boost, -0.4]
      const probs = softmaxProbs(logits)
      const ceLoss = -Math.log(Math.max(1e-12, probs[0]))
      const grads = [probs[0] - 1, probs[1], probs[2]]

      return [
        {
          title: t(
            'Quadratic stalls when z₀ is large; cross-entropy sprints',
            'z₀ 较大时平方代价停滞，交叉熵迅速下降',
          ),
          body: t(
            `Starting from a = σ(${n(z0, 1)}) = ${n(cmp.quadOutputs[0], 3)} toward target y = 0, quadratic gradient multiplies by σ' = ${n(cmp.sp0, 4)} and stalls at ${cmp.quadOutputs[6]} after 60 steps; cross-entropy drops to ${cmp.ceOutputs[6]}.`,
            `从错误输出 a = σ(${n(z0, 1)}) = ${n(cmp.quadOutputs[0], 3)} 逼近目标 y = 0 时，平方代价被 σ' = ${n(cmp.sp0, 4)} 拖累，60 步后仍停在 ${cmp.quadOutputs[6]}；交叉熵则降到 ${cmp.ceOutputs[6]}。`,
          ),
          formula: t(
            `∂C_quad/∂w = (a−y)σ'(z) = ${n(cmp.quadGrad0, 4)}   vs   ∂C_CE/∂w = a−y = ${n(cmp.ceGrad0, 4)}`,
            `∂C_平方/∂w = (a−y)σ'(z) = ${n(cmp.quadGrad0, 4)}   对比   ∂C_交叉熵/∂w = a−y = ${n(cmp.ceGrad0, 4)}`,
          ),
          figure: {
            kind: 'lines',
            xLabel: t('Gradient step', '训练步数'),
            yLabel: t('Neuron output a (target 0)', '输出激活 a（目标为 0）'),
            x: epochs,
            series: [
              {
                name: t('Quadratic cost', '平方代价'),
                values: cmp.quadOutputs,
              },
              {
                name: t('Cross-entropy cost', '交叉熵代价'),
                values: cmp.ceOutputs,
              },
            ],
            focus: 6,
          },
        },
        {
          title: t(
            'Information surprise & historical MNIST speedup',
            '信息惊讶度与历史 MNIST 加速记录',
          ),
          body: t(
            `Cross-entropy −[y ln a + (1−y) ln(1−a)] measures coding surprise in nats while cancelling σ'(z). Historical note: in Nielsen's original 2015 MNIST 30-hidden-unit benchmark, cross-entropy cut early plateau epochs cleanly compared to quadratic cost.`,
            `交叉熵 −[y ln a + (1−y) ln(1−a)] 衡量用预测分布编码真实标签的额外惊讶度，且梯度刚好消去 σ'(z)。历史对照说明：原书 2015 年 30 隐藏元 MNIST 实验记录了该机制显著消除前期停滞（非当前实时训练跑分）。`,
          ),
          formula: t(
            `C_CE(y=0, a=${n(cmp.ceOutputs[0], 3)}) = −ln(1 − a) = ${n(-Math.log(Math.max(1e-9, 1 - sigmoid(z0))), 3)} nats`,
            `C_交叉熵(y=0, a=${n(cmp.ceOutputs[0], 3)}) = −ln(1 − a) = ${n(-Math.log(Math.max(1e-9, 1 - sigmoid(z0))), 3)} 奈特`,
          ),
          figure: {
            kind: 'table',
            head: [
              t('Metric / Benchmark', '指标 / 说明'),
              t('Quadratic cost', '平方代价'),
              t('Cross-entropy', '交叉熵'),
            ],
            rows: [
              [
                t(
                  'Initial gradient |∂C/∂w| (live)',
                  '初始梯度 |∂C/∂w|（实时）',
                ),
                n(cmp.quadGrad0, 4),
                n(cmp.ceGrad0, 4),
              ],
              [
                t('Output after 60 steps (live)', '60 步后激活（实时）'),
                cmp.quadOutputs[6],
                cmp.ceOutputs[6],
              ],
              [
                t('Sigmoid σ′ factor present?', '是否受 σ′ 拖慢？'),
                t('Yes (saturates)', '是（两端饱和）'),
                t('Cancelled cleanly', '完全消去'),
              ],
              [
                t('Historical book MNIST ref', '原书 MNIST 历史实验标记'),
                t('Slow start reported in Ch.3', '第3章记录前期停滞'),
                t(
                  'Rapid early drop (historical ref)',
                  '前期迅速收敛（历史参考）',
                ),
              ],
            ],
            highlight: 2,
          },
        },
        {
          title: t(
            'Softmax turns raw logits into competing probabilities',
            'Softmax 把原始得分竞争性地归一化为概率',
          ),
          body: t(
            `With logits [${n(logits[0], 2)}, ${n(logits[1], 2)}, ${n(logits[2], 2)}], raising class 1 pushes its share up to ${n(probs[1], 3)} and automatically drains class 0 down to ${n(probs[0], 3)} because probabilities sum to 1.`,
            `三类原始得分为 [${n(logits[0], 2)}, ${n(logits[1], 2)}, ${n(logits[2], 2)}]。提高错误类 1 的得分会推高其概率至 ${n(probs[1], 3)}，并因总和恒为 1 而压低目标类 0 至 ${n(probs[0], 3)}。`,
          ),
          formula: `a_j = exp(z_j) / Σ exp(z_k),   Σ a_j = ${n(probs[0] + probs[1] + probs[2], 3)}`,
          figure: {
            kind: 'bars',
            label: t(
              'Softmax class probabilities (target = Class 0)',
              'Softmax 各类概率（真实标签为类别 0）',
            ),
            labels: [
              t('Class 0 (target)', '类别 0（目标）'),
              t('Class 1', '类别 1'),
              t('Class 2', '类别 2'),
            ],
            values: probs.map((p) => n(p, 4)),
          },
        },
        {
          title: t(
            'Log-likelihood loss & saturation-free Softmax gradient',
            '对数似然代价与无饱和梯度 a_j − y_j',
          ),
          body: t(
            `Log-likelihood C = −ln a_0 = ${n(ceLoss, 3)} pushes class 0 up with gradient a_0 − 1 = ${n(grads[0], 3)} and pulls competing classes down with +a_1 = ${n(grads[1], 3)} and +a_2 = ${n(grads[2], 3)}.`,
            `交叉熵/负对数似然 C = −ln a_0 = ${n(ceLoss, 3)} 对目标类给出负梯度 a_0 − 1 = ${n(grads[0], 3)}（抬升得分），对错类给出正梯度 +a_j（压低得分），同样没有 σ′ 饱和衰减。`,
          ),
          formula: `C = −ln(a_0) = ${n(ceLoss, 3)},   ∂C/∂z_j = a_j − 1_{j=0} = [${n(grads[0], 3)}, ${n(grads[1], 3)}, ${n(grads[2], 3)}]`,
          figure: {
            kind: 'bars',
            label: t(
              'Exact log-likelihood logit gradients',
              '对数似然对各原始得分 z_j 的梯度 ∂C/∂z_j',
            ),
            labels: ['∂C/∂z₀', '∂C/∂z₁', '∂C/∂z₂'],
            values: grads.map((g) => n(g, 4)),
          },
        },
      ]
    },
    challenge: [
      'Why does cross-entropy learn smoothly at large positive z₀ = 4 when target is 0, whereas quadratic cost stalls?',
      '当 z₀ = 4 且目标为 0 时，为什么交叉熵能顺利纠错而平方代价几乎停滞不前？',
    ],
    answer: [
      'Because ∂C_CE/∂z = a − y cancels the tiny σ′(z) factor exactly, whereas quadratic ∂C_quad/∂z = (a − y)σ′(z) shrinks toward 0 whenever a is near 1.',
      '因为交叉熵对 z 的导数恰好是 a − y，抵消了极小的 σ′(z)；而平方代价残留了 σ′(z) 因子，把错得离谱处的学习信号乘成了接近零。',
    ],
  },
  {
    ...bookCard('ch3-overfitting-l1-l2'),
    sections: [
      'overfitting_and_regularization',
      'regularization',
      'why_does_regularization_help_reduce_overfitting',
    ],
    controls: regControls,
    frames(parameters: number[], t: Translate): Frame[] {
      const regIdx = readOptionIndex(parameters, 0, regControls[0])
      const lambda = readParam(parameters, 1, regControls[1])
      const noise = readParam(parameters, 2, regControls[2])

      const modes = ['none', 'l2', 'l1'] as const
      const mode = modes[regIdx]
      const noneRes = fitPolyRegularized('none', 0, noise)
      const curRes = fitPolyRegularized(mode, lambda, noise)
      const checkpoints = [0, 80, 160, 240, 320, 400]

      return [
        {
          title: t(
            'Training error drops while validation error can climb',
            '训练误差持续下降，验证误差却可能反弹',
          ),
          body: t(
            `Under "${t(regOptions[regIdx][0], regOptions[regIdx][1])}" (λ = ${n(lambda, 2)}), final train MSE is ${curRes.trainHistory[5]} vs validation MSE ${curRes.valHistory[5]} (unregularized val MSE: ${noneRes.valHistory[5]}).`,
            `在「${t(regOptions[regIdx][0], regOptions[regIdx][1])}」（λ = ${n(lambda, 2)}）下，终点训练 MSE 为 ${curRes.trainHistory[5]}、验证 MSE 为 ${curRes.valHistory[5]}（无正则验证 MSE 为 ${noneRes.valHistory[5]}）。`,
          ),
          formula: t(
            `Val MSE: ${curRes.valHistory[5]}   vs   Train MSE: ${curRes.trainHistory[5]}   (gap = ${n(curRes.valHistory[5] - curRes.trainHistory[5], 4)})`,
            `验证 MSE：${curRes.valHistory[5]}   对比   训练 MSE：${curRes.trainHistory[5]}（差值 = ${n(curRes.valHistory[5] - curRes.trainHistory[5], 4)}）`,
          ),
          figure: {
            kind: 'lines',
            xLabel: t('Gradient step', '训练步数'),
            yLabel: t('Mean squared error', '均方误差'),
            x: checkpoints,
            series: [
              { name: t('Train MSE', '训练误差'), values: curRes.trainHistory },
              {
                name: t('Validation MSE', '验证误差'),
                values: curRes.valHistory,
              },
            ],
            focus: 5,
          },
        },
        {
          title: t(
            'Smaller weights resist wild high-degree wiggles',
            '较小的权重抑制高频抖动',
          ),
          body: t(
            'Large degree-4/5 coefficients chase idiosyncratic training noise. Penalizing weights forces the fitted curve closer to the smooth underlying sine signal.',
            '过大的高次权重会把训练噪声当作规律去穿点；限制权重幅度后，拟合曲线更贴近背后的平滑正弦信号。',
          ),
          formula: t(
            `||w||₂: ${n(noneRes.l2Norm, 3)} (unreg) → ${n(curRes.l2Norm, 3)} (selected)`,
            `||w||₂：${n(noneRes.l2Norm, 3)}（无正则）→ ${n(curRes.l2Norm, 3)}（当前方案）`,
          ),
          figure: {
            kind: 'lines',
            xLabel: 'x',
            yLabel: t('Output y', '预测值 y'),
            x: curRes.evalX,
            series: [
              { name: t('True signal', '真实规律'), values: curRes.trueY },
              {
                name: t('Unregularized fit', '无正则拟合'),
                values: noneRes.predY,
              },
              { name: t('Selected fit', '当前模型拟合'), values: curRes.predY },
            ],
            focus: 4,
          },
        },
        {
          title: t(
            'L2 shrinks proportionally; L1 drives small weights to zero',
            'L2 按比例缩放，L1 把小权重压成精确的零',
          ),
          body: t(
            'L2 updates w ← (1 − ηλ/n)w − η∇C₀ (proportional decay, bias b₀ excluded). L1 subtracts a constant threshold ηλ/n toward zero, producing exact sparsity.',
            'L2 按 w ← (1 − ηλ/n)w 均匀按比例衰减（偏置 w₀ 不惩罚）；L1 则减去常数步长 ηλ/n，会把次要权重直接压成 0，留下稀疏骨架。',
          ),
          formula: t(
            `L1 non-zero weights (w₁..w₆): ${curRes.nonZeroCount} / 6,   ||w||₁ = ${n(curRes.l1Norm, 3)}`,
            `非零特征权重 (w₁..w₆)：${curRes.nonZeroCount} / 6，||w||₁ = ${n(curRes.l1Norm, 3)}`,
          ),
          figure: {
            kind: 'bars',
            label: t(
              'Learned coefficients w₁..w₆',
              '学到的系数 w₁..w₆（偏置 w₀ 不正则化）',
            ),
            labels: ['w₁', 'w₂', 'w₃', 'w₄', 'w₅', 'w₆'],
            values: curRes.weights.slice(1),
          },
        },
        {
          title: t(
            'Why smaller weights generalize & historical MNIST context',
            '小权重为何更泛化 + 原书 MNIST 历史对照',
          ),
          body: t(
            'Small weights prevent tiny input perturbations from flipping predictions. Historical note: in Chapter 3, restricting MNIST to 1,000 training images produced a 17.73% train–test gap (test accuracy in the mid-80s%), which L2 narrowed substantially.',
            '较小的权重让模型不因输入轻微扰动而剧烈改判，等价于优先选择“更简单”的解释。历史参考：第 3 章将 MNIST 缩减至 1,000 张训练样本时，训练与测试准确率差距达 17.73%（测试约 80% 中段），引入 L2 后显著改善。',
          ),
          formula: t(
            `Val MSE: ${noneRes.valHistory[5]} → ${curRes.valHistory[5]},   Non-zero: ${curRes.nonZeroCount}/6`,
            `验证 MSE：${noneRes.valHistory[5]} → ${curRes.valHistory[5]}，非零权重：${curRes.nonZeroCount}/6`,
          ),
          figure: {
            kind: 'table',
            head: [
              t('Comparison', '对比项'),
              t('Unregularized', '无正则'),
              t('Selected model', '当前方案'),
            ],
            rows: [
              [
                t('Train MSE (live)', '训练 MSE（实时）'),
                noneRes.trainHistory[5],
                curRes.trainHistory[5],
              ],
              [
                t('Validation MSE (live)', '验证 MSE（实时）'),
                noneRes.valHistory[5],
                curRes.valHistory[5],
              ],
              [
                t('||w||₂ / ||w||₁', '权重范数 L2 / L1'),
                `${n(noneRes.l2Norm, 2)} / ${n(noneRes.l1Norm, 2)}`,
                `${n(curRes.l2Norm, 2)} / ${n(curRes.l1Norm, 2)}`,
              ],
              [
                t('Active w₁..w₆', '非零特征权重数'),
                `${noneRes.nonZeroCount}/6`,
                `${curRes.nonZeroCount}/6`,
              ],
              [
                t('Historical MNIST 1k note', '原书 1000 张 MNIST 历史标记'),
                t('Mid-80s% test, 17.73% gap (Ch.3)', '测试约 80% 中段、差 17.73%（第3章）'),
                t('L2 narrows gap (Ch.3 ref)', 'L2 显著缩小过拟合差距（第3章）'),
              ],
            ],
            highlight: 1,
          },
        },
      ]
    },
    challenge: [
      'Why does L1 produce exact zeros in w₁..w₆ while L2 shrinks weights without hitting zero?',
      '为什么在相同 λ 下，L1 能把部分权重压成精确的 0，而 L2 通常只把权重变小却不等于 0？',
    ],
    answer: [
      'L2 subtracts ηλw/n, which vanishes as |w| gets tiny; L1 subtracts constant step ηλ/n toward 0 regardless of how small |w| is.',
      '因为 L2 的衰减步长正比于 w，权重越小缩得越慢；L1 每次朝 0 减去固定常数步长，跨过零点时便直接截断为 0。',
    ],
  },
  {
    ...bookCard('ch3-dropout-augmentation'),
    sections: ['other_techniques_for_regularization'],
    controls: dropoutControls,
    frames(parameters: number[], t: Translate): Frame[] {
      const keepProb = readParam(parameters, 0, dropoutControls[0])
      const expIdx = readOptionIndex(parameters, 1, dropoutControls[1])
      const noise = readParam(parameters, 2, dropoutControls[2])

      const analysis = dropoutEnsembleAnalysis(keepProb, noise)
      const multValues = [1, 2, 4, 8]
      const mult = multValues[expIdx]
      const maskVector = [1, 2, 3, 4].map((slot) =>
        slot <= 4 - analysis.maskedCount ? 1 : 0,
      )
      const hiddenVals = [0.92, 0.78, 0.61, 0.85].map((h, i) =>
        maskVector[i] === 1 ? h : 0,
      )

      // Closed-form expected excess MSE ~ noise^2 * d / (N_base * mult) + bias^2
      const valErrors = multValues.map((m) =>
        n(0.025 + (noise * noise * 4) / (8 * m), 4),
      )
      const noAugError = valErrors[0]

      return [
        {
          title: t(
            'Training mask: drop hidden units, keep inputs/outputs intact',
            '训练态掩码：只随机关闭隐藏层，输入输出保留',
          ),
          body: t(
            `At keep probability p = ${n(keepProb, 1)}, roughly ${analysis.maskedCount} of 4 hidden unit(s) sit out per mini-batch. Remaining units cannot free-ride on one brittle neighbor.`,
            `保留概率 p = ${n(keepProb, 1)} 时，每次前传大约临时关闭 4 个隐藏元中的 ${analysis.maskedCount} 个，迫使剩余神经元各自学会有用特征而不再互相依赖。`,
          ),
          formula: t(
            `Hidden mask = [${maskVector.join(', ')}]   (kept: ${4 - analysis.maskedCount}/4)`,
            `隐藏层掩码 = [${maskVector.join(', ')}]（保留：${4 - analysis.maskedCount}/4）`,
          ),
          figure: {
            kind: 'network',
            label: t(
              'Sampled Dropout sub-network during training',
              '训练期间采样出的一个 Dropout 子网络',
            ),
            layers: [
              [1.0, 0.8],
              hiddenVals,
              [
                n(
                  hiddenVals.reduce(
                    (s, h, i) => s + h * [1.2, 0.9, -1.0, 0.8][i],
                    0,
                  ),
                  3,
                ),
              ],
            ],
            activeLayer: 1,
          },
        },
        {
          title: t(
            'Test time: scale outgoing weights by p to approximate the ensemble',
            '推理态：把权重乘以 p，一次前传等价求全部子网均值',
          ),
          body: t(
            `Averaging over all 2⁴ = 16 Dropout masks weighted by p^k(1−p)^{4−k} gives ${n(analysis.exactEnsembleMean, 4)}. Scaling all 4 weights by p = ${n(keepProb, 1)} in one pass gives exact ${n(analysis.scaledFullPass, 4)}.`,
            `对全部 2⁴ = 16 个子网络按概率加权求平均得到输出 ${n(analysis.exactEnsembleMean, 4)}；而测试时把完整网络权重乘以 p = ${n(keepProb, 1)} 做一次前传，同样精准得到 ${n(analysis.scaledFullPass, 4)}。`,
          ),
          formula: t(
            `Σ P·f = ${n(analysis.exactEnsembleMean, 4)} === p·f_full = ${n(analysis.scaledFullPass, 4)}`,
            `Σ P·f_子网 = ${n(analysis.exactEnsembleMean, 4)} === p·f_整网 = ${n(analysis.scaledFullPass, 4)}`,
          ),
          figure: {
            kind: 'bars',
            label: t(
              'Sub-network outputs vs p-scaled full net',
              '代表性子网络输出 vs 乘 p 缩放后的整网',
            ),
            labels: [
              t('Mask A', '子网 A'),
              t('Mask B', '子网 B'),
              t('Mask C', '子网 C'),
              t('2⁴ Mean', '16 子网均值'),
              t('p × Full', 'p × 整网'),
            ],
            values: [
              ...analysis.unscaledSubsetOutputs.slice(0, 3).map((v) => n(v, 3)),
              n(analysis.exactEnsembleMean, 3),
              n(analysis.scaledFullPass, 3),
            ],
          },
        },
        {
          title: t(
            'Ensemble redundancy cushions noisy inputs',
            '多子网平均稀释单个特征上的噪声',
          ),
          body: t(
            `When input noise ${n(noise, 2)} perturbs unit 1, the unscaled full net shifts by ±${n(analysis.noisyErrorUnscaled, 3)}, while the p-scaled ensemble damps that single-path shock to ±${n(analysis.noisyErrorScaled, 3)}.`,
            `当第 1 路输入混入扰动 ${n(noise, 2)} 时，单一整网输出会偏移 ±${n(analysis.noisyErrorUnscaled, 3)}；而在多子网均摊下，单路扰动被抑制到 ±${n(analysis.noisyErrorScaled, 3)}。`,
          ),
          formula: t(
            `Single-unit shock: ±${n(analysis.noisyErrorUnscaled, 3)} → ±${n(analysis.noisyErrorScaled, 3)}`,
            `单路扰动偏移：±${n(analysis.noisyErrorUnscaled, 3)} → ±${n(analysis.noisyErrorScaled, 3)}`,
          ),
          figure: {
            kind: 'table',
            head: [
              t('Regime', '模式'),
              t('Active units', '参与单元数'),
              t('Pre-activation output', '输出层加权和'),
              t('Noise sensitivity', '单路扰动偏移'),
            ],
            rows: [
              [
                t('Unregularized full net', '未缩放完整网络'),
                '4 / 4',
                n(2.196, 3),
                `±${n(analysis.noisyErrorUnscaled, 3)}`,
              ],
              [
                t('Exact 16-mask ensemble', '全部 16 个子网期望'),
                t('Averaged', '按概率平均'),
                n(analysis.exactEnsembleMean, 3),
                `±${n(analysis.noisyErrorScaled, 3)}`,
              ],
              [
                t('Test-time p-scaled net', '推理期乘 p 缩放'),
                '4 / 4 (×p)',
                n(analysis.scaledFullPass, 3),
                `±${n(analysis.noisyErrorScaled, 3)}`,
              ],
            ],
            highlight: 2,
          },
        },
        {
          title: t(
            'Artificially expanding data & historical MNIST deformations',
            '人为扩充数据集 + 原书 MNIST 形变历史记录',
          ),
          body: t(
            `Expanding data from 1× to ${mult}× drives expected validation excess error down from ${noAugError} to ${valErrors[expIdx]}. Historical note: Nielsen cites Simard et al. (2003) elastic digit distortions pushing MNIST error below 1%.`,
            `数据规模从 1× 扩充到 ${mult}× 后，预期验证误差由 ${noAugError} 降至 ${valErrors[expIdx]}。历史参考：原书引用 Simard 等（2003）用微小弹性形变扩充手写数字，大幅降低测试错误率。`,
          ),
          formula: t(
            `Data = ${mult}× base → Validation MSE = ${valErrors[expIdx]}`,
            `数据 = ${mult}× 原样本 → 预期验证 MSE = ${valErrors[expIdx]}`,
          ),
          figure: {
            kind: 'lines',
            xLabel: t('Dataset size multiplier', '训练数据扩充倍数'),
            yLabel: t('Expected validation MSE', '预期验证误差'),
            x: multValues,
            series: [
              {
                name: t('Augmented validation error', '扩充后验证误差'),
                values: valErrors,
              },
            ],
            focus: expIdx,
          },
        },
      ]
    },
    challenge: [
      'Why do we multiply weights by p at test time (instead of keeping weights unscaled when all neurons are turned back on)?',
      '为什么测试时所有隐藏神经元重新同时开启后，必须把传出权重乘以保留概率 p？',
    ],
    answer: [
      'Because during training each unit was present only fraction p of the time, so unscaled test sums would be 1/p times larger than training sums.',
      '因为训练时每个隐藏元平均只有比例 p 的时间处于工作状态，测试时全开若不乘 p，传向下一层的期望加权和会放大到训练时的 1/p 倍。',
    ],
  },
  {
    ...bookCard('ch3-weight-init'),
    sections: ['weight_initialization'],
    controls: initControls,
    frames(parameters: number[], t: Translate): Frame[] {
      const fanIdx = readOptionIndex(parameters, 0, initControls[0])
      const activeFrac = readParam(parameters, 1, initControls[1])
      const biasStd = readParam(parameters, 2, initControls[2])

      const fanIns = [10, 100, 500, 1000]
      const nIn = fanIns[fanIdx]
      const sim = weightInitSimulation(nIn, activeFrac, biasStd)

      const naiveStds = fanIns.map((k) =>
        n(Math.sqrt(k * activeFrac + biasStd * biasStd), 2),
      )
      const scaledStds = fanIns.map(() => n(sim.theoreticalScaledStd, 2))
      const epochs = [0, 5, 10, 15, 20]

      return [
        {
          title: t(
            'With a fixed active fraction, the naive score spread grows with √n_in',
            'N(0,1) 标准差随 √n_in 膨胀，1/√n_in 始终保持温和',
          ),
          body: t(
            `With ${Math.round(nIn * activeFrac)} active inputs out of n_in = ${nIn}, naive N(0,1) pushes std(z) to ${n(sim.theoreticalNaiveStd, 2)} whereas 1/√n_in holds std(z) at ${n(sim.theoreticalScaledStd, 2)}.`,
            `在 n_in = ${nIn}、激活约 ${Math.round(nIn * activeFrac)} 路输入时，N(0,1) 让加权和标准差飙升至 ${n(sim.theoreticalNaiveStd, 2)}，而 1/√n_in 把标准差稳在 ${n(sim.theoreticalScaledStd, 2)}。`,
          ),
          formula: t(
            `std(z_naive) = √(${Math.round(nIn * activeFrac)} + σ_b²) = ${n(sim.theoreticalNaiveStd, 2)}   vs   std(z_1/√n) = ${n(sim.theoreticalScaledStd, 2)}`,
            `N(0,1) 标准差 = √(${Math.round(nIn * activeFrac)} + σ_b²) = ${n(sim.theoreticalNaiveStd, 2)}   对比   1/√n 标准差 = ${n(sim.theoreticalScaledStd, 2)}`,
          ),
          figure: {
            kind: 'lines',
            xLabel: t('Fan-in n_in', '输入连接数 n_in'),
            yLabel: t('Pre-activation std(z)', '加权和标准差 std(z)'),
            x: fanIns,
            series: [
              { name: 'N(0, 1)', values: naiveStds },
              { name: 'N(0, 1/√n_in)', values: scaledStds },
            ],
            focus: fanIdx,
          },
        },
        {
          title: t(
            'Saturated tails (|z| > 4) choke early gradients',
            '|z| > 4 的饱和尾部会扼杀初期梯度',
          ),
          body: t(
            `Across 200 simulated neurons at n_in = ${nIn}, ${n(sim.naiveSaturatedPct, 1)}% of N(0,1) units land in |z| > 4 where σ'(z) < 0.018, versus ${n(sim.scaledSaturatedPct, 1)}% under 1/√n_in scaling.`,
            `在 200 个模拟隐藏神经元中，N(0,1) 有 ${n(sim.naiveSaturatedPct, 1)}% 落入 |z| > 4 饱和尾区（σ'(z) < 0.018），而 1/√n_in 下饱和占比为 ${n(sim.scaledSaturatedPct, 1)}%。`,
          ),
          formula: t(
            `Saturated (|z| > 4): N(0,1) = ${n(sim.naiveSaturatedPct, 1)}%   vs   1/√n_in = ${n(sim.scaledSaturatedPct, 1)}%`,
            `|z| > 4 饱和占比：N(0,1) = ${n(sim.naiveSaturatedPct, 1)}%   对比   1/√n_in = ${n(sim.scaledSaturatedPct, 1)}%`,
          ),
          figure: {
            kind: 'bars',
            label: t(
              'Fraction of neurons saturated (|z| > 4) %',
              '陷入 |z| > 4 饱和区的神经元占比 (%)',
            ),
            labels: [t('N(0, 1) sat %', 'N(0, 1) 饱和 %'), t('1/√n_in sat %', '1/√n_in 饱和 %')],
            values: [n(sim.naiveSaturatedPct, 1), n(sim.scaledSaturatedPct, 1)],
          },
        },
        {
          title: t(
            'Analytical vs simulated std(z) and mean σ′(z)',
            '理论/模拟 std(z) 与平均斜率 σ′(z) 对照',
          ),
          body: t(
            `Average initial slope σ'(z) drops to ${n(sim.naiveMeanPrime, 4)} for naive N(0,1), starving upstream weights of gradient, while 1/√n_in preserves σ'(z) ≈ ${n(sim.scaledMeanPrime, 4)}.`,
            `N(0,1) 下的平均初始斜率 σ'(z) 跌至 ${n(sim.naiveMeanPrime, 4)}，上游权重几乎收不到误差信号；1/√n_in 则把平均斜率保留在 ${n(sim.scaledMeanPrime, 4)}。`,
          ),
          formula: t(
            `Mean σ′(z): ${n(sim.naiveMeanPrime, 4)} (naive)   vs   ${n(sim.scaledMeanPrime, 4)} (scaled)`,
            `平均 σ′(z)：${n(sim.naiveMeanPrime, 4)}（未缩放）   对比   ${n(sim.scaledMeanPrime, 4)}（1/√n_in 缩放）`,
          ),
          figure: {
            kind: 'table',
            head: [
              t('Initializer', '初始化方案'),
              t('Theory std(z)', '理论 std(z)'),
              t('Sample std(z)', '采样 std(z)'),
              t('Sat |z|>4', '|z|>4 占比'),
              t("Mean σ'(z)", "平均 σ'(z)"),
            ],
            rows: [
              [
                'N(0, 1)',
                n(sim.theoreticalNaiveStd, 2),
                n(sim.empiricalNaiveStd, 2),
                `${n(sim.naiveSaturatedPct, 1)}%`,
                n(sim.naiveMeanPrime, 4),
              ],
              [
                'N(0, 1/√n_in)',
                n(sim.theoreticalScaledStd, 2),
                n(sim.empiricalScaledStd, 2),
                `${n(sim.scaledSaturatedPct, 1)}%`,
                n(sim.scaledMeanPrime, 4),
              ],
            ],
            highlight: 1,
          },
        },
        {
          title: t(
            'Eliminating the initial learning plateau',
            '消除训练初期的平台期',
          ),
          body: t(
            `Starting a representative quadratic neuron at its typical |z| = std(z), N(0,1) sits flat across 20 epochs (${sim.naiveCurve[0]} → ${sim.naiveCurve[4]}), whereas 1/√n_in begins descending immediately (${sim.scaledCurve[0]} → ${sim.scaledCurve[4]}).`,
            `从典型初始 |z| = std(z) 出发追踪 20 轮学习：N(0,1) 几乎纹丝不动（${sim.naiveCurve[0]} → ${sim.naiveCurve[4]}），而 1/√n_in 从第 1 步就开始有效下降（${sim.scaledCurve[0]} → ${sim.scaledCurve[4]}）。`,
          ),
          formula: t(
            `Cost drop over 20 epochs: ${sim.naiveCurve[0]}→${sim.naiveCurve[4]} (naive) vs ${sim.scaledCurve[0]}→${sim.scaledCurve[4]} (1/√n_in)`,
            `20 轮代价变化：${sim.naiveCurve[0]}→${sim.naiveCurve[4]}（未缩放）对比 ${sim.scaledCurve[0]}→${sim.scaledCurve[4]}（1/√n_in）`,
          ),
          figure: {
            kind: 'lines',
            xLabel: t('Epoch', '训练轮次'),
            yLabel: t('Quadratic neuron cost', '典型神经元代价'),
            x: epochs,
            series: [
              { name: 'N(0, 1)', values: sim.naiveCurve },
              { name: 'N(0, 1/√n_in)', values: sim.scaledCurve },
            ],
            focus: 2,
          },
        },
      ]
    },
    challenge: [
      'Wait—if cross-entropy already cures output-layer saturation, why do hidden layers still suffer under N(0, 1) initialization?',
      '既然交叉熵已经治好了输出层饱和，为什么用 N(0, 1) 初始化时隐藏层依然会在开局陷入停滞？',
    ],
    answer: [
      'Cross-entropy only cancels σ′(z^L) at the final output layer; hidden layers still multiply by σ′(z^l) in BP2, so hidden |z| ≫ 4 starves hidden learning.',
      '因为交叉熵只消除了最后一层的 σ′(z^L)；隐藏层通过 BP2 反传时仍然要乘自身的 σ′(z^l)，只要隐藏神经元开局饱和，梯度依然过不去。',
    ],
  },
  {
    ...bookCard('ch3-hyperparams-splits'),
    sections: [
      'handwriting_recognition_revisited_the_code',
      "how_to_choose_a_neural_network's_hyper-parameters",
    ],
    controls: hyperControls,
    frames(parameters: number[], t: Translate): Frame[] {
      const eta = readParam(parameters, 0, hyperControls[0])
      const patience = Math.round(readParam(parameters, 1, hyperControls[1]))
      const batchIdx = readOptionIndex(parameters, 2, hyperControls[2])

      const batchSizes = [1, 10, 50]
      const m = batchSizes[batchIdx]

      // 1D quadratic C(theta) = 0.6 * theta^2, curvature = 1.2 -> threshold eta_max = 2 / 1.2 ≈ 1.667
      const etaLow = eta * 0.1
      const etaDouble = eta * 2
      const simSteps = [0, 1, 2, 3, 4, 5, 6]
      const runQuad = (lr: number) => {
        let th = 1.0
        return simSteps.map(() => {
          const c = n(Math.min(5, 0.6 * th * th), 4)
          th = th * (1 - 1.2 * lr)
          return c
        })
      }
      const regimeOf = (lr: number) => {
        const amp = Math.abs(1 - 1.2 * lr)
        if (amp < 1 - 1e-9) {
          return t(
            `converges (|1 − κη| = ${n(amp, 2)} < 1)`,
            `收敛（|1 − κη| = ${n(amp, 2)} < 1）`,
          )
        }
        if (Math.abs(amp - 1) <= 1e-9) {
          return t('marginally oscillates (|1 − κη| = 1)', '等幅震荡（|1 − κη| = 1）')
        }
        return t(
          `diverges (|1 − κη| = ${n(amp, 2)} > 1, plot capped at 5)`,
          `发散（|1 − κη| = ${n(amp, 2)} > 1，图中截断为 5）`,
        )
      }

      // Illustrative overfitting trajectory: scan argmin dynamically and apply patience rule
      const epochXs = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
      const trainCurve = epochXs.map((e) =>
        n(0.45 * Math.exp(-0.32 * e) + 0.02, 3),
      )
      const valCurve = epochXs.map((e) =>
        n(
          0.46 * Math.exp(-0.28 * e) +
            0.028 * Math.max(0, e - 5) ** 1.35 +
            0.05,
          3,
        ),
      )
      let bestEpoch = 0
      let noImprove = 0
      let stopEpoch = epochXs.length - 1
      for (let e = 1; e < valCurve.length; e += 1) {
        if (valCurve[e] < valCurve[bestEpoch] - 1e-12) {
          bestEpoch = e
          noImprove = 0
        } else {
          noImprove += 1
          if (noImprove >= patience) {
            stopEpoch = e
            break
          }
        }
      }

      const gradVarRel = [1.0, 0.1, 0.02]
      const stepCostRel = [1.0, 0.28, 0.12] // simulated vectorization proxy (not live hardware timing)

      return [
        {
          title: t(
            'Bracketing the learning rate η across scales',
            '按数量级夹逼稳定的学习率 η',
          ),
          body: t(
            `On quadratic curvature κ = 1.2 (stability ceiling η_max ≈ 1.67): η/10 = ${n(etaLow, 2)} ${regimeOf(etaLow)}; η = ${n(eta, 2)} ${regimeOf(eta)}; and 2η = ${n(etaDouble, 2)} ${regimeOf(etaDouble)}.`,
            `在二次曲率 κ = 1.2（稳定上限 η_max ≈ 1.67）上：η/10 = ${n(etaLow, 2)} ${regimeOf(etaLow)}；η = ${n(eta, 2)} ${regimeOf(eta)}；2η = ${n(etaDouble, 2)} ${regimeOf(etaDouble)}。`,
          ),
          formula: t(
            `Stability threshold η_max = 2 / κ ≈ 1.67   |   current η = ${n(eta, 2)} (${Math.abs(1 - 1.2 * eta) < 1 ? 'stable' : 'unstable'})`,
            `稳定阈值 η_max = 2 / κ ≈ 1.67   |   当前 η = ${n(eta, 2)}（${Math.abs(1 - 1.2 * eta) < 1 ? '稳定收敛' : '已越过稳定上限'}）`,
          ),
          figure: {
            kind: 'lines',
            xLabel: t('Step', '更新步数'),
            yLabel: t('Cost C (plot capped at 5)', '代价 C（纵轴上限截断为 5）'),
            x: simSteps,
            series: [
              { name: `η/10 = ${n(etaLow, 2)}`, values: runQuad(etaLow) },
              { name: `η = ${n(eta, 2)}`, values: runQuad(eta) },
              {
                name: `2η = ${n(etaDouble, 2)}`,
                values: runQuad(etaDouble),
              },
            ],
            focus: 4,
          },
        },
        {
          title: t(
            'Early stopping on validation data (illustrative curve)',
            '按验证集触发早停（示意过拟合曲线）',
          ),
          body: t(
            `On this illustrative train/validation trajectory, validation loss reaches its minimum at epoch ${bestEpoch} (${valCurve[bestEpoch]}). After ${patience} epoch(s) without improvement, early stopping triggers at epoch ${stopEpoch} (${valCurve[stopEpoch]}) while the test split stays locked until the end.`,
            `在这组示意训练/验证轨迹中，验证损失在第 ${bestEpoch} 轮触底（${valCurve[bestEpoch]}）；连续 ${patience} 轮未刷新最佳成绩后，于第 ${stopEpoch} 轮触发早停并回滚到第 ${bestEpoch} 轮权重，测试集全程锁定直至最终验收。`,
          ),
          formula: t(
            `Best val epoch = ${bestEpoch},   Patience = ${patience} → Stop at epoch ${stopEpoch}`,
            `最佳验证轮 = ${bestEpoch}，耐心轮数 = ${patience} → 在第 ${stopEpoch} 轮早停`,
          ),
          figure: {
            kind: 'lines',
            xLabel: t('Epoch', '训练轮次'),
            yLabel: t('Illustrative loss', '示意损失'),
            x: epochXs,
            series: [
              {
                name: t('Illustrative train loss (fits weights)', '示意训练损失（只调权重）'),
                values: trainCurve,
              },
              {
                name: t('Illustrative validation loss (picks stop)', '示意验证损失（决定早停）'),
                values: valCurve,
              },
            ],
            focus: stopEpoch,
          },
        },
        {
          title: t(
            'Mini-batch size m: i.i.d. gradient variance vs proxy throughput',
            '小批量大小 m：独立抽样方差与模拟并行吞吐',
          ),
          body: t(
            `Under i.i.d. sample draws, averaging m = ${m} gradients reduces gradient variance to 1/m = ${n(gradVarRel[batchIdx] * 100, 0)}% of single-sample SGD. The epoch timing column is a fixed vectorization proxy showing why moderate batches avoid loop overhead without cutting updates per epoch too severely.`,
            `在独立同分布抽样假设下，取 m = ${m} 可把梯度方差降为单样本的 1/m = ${n(gradVarRel[batchIdx] * 100, 0)}%。下表耗时列为固定向量化模拟示意（非本机实测），说明适中批量既能利用矩阵并行，又不至于让每轮更新次数过少。`,
          ),
          formula: t(
            `Under i.i.d. draws: Var(∇_batch) ∝ 1/m = ${n(1 / m, 3)},   updates per 1000 samples = ${1000 / m}`,
            `独立同分布假设下：Var(∇_batch) ∝ 1/m = ${n(1 / m, 3)}，每千样本更新 ${1000 / m} 次`,
          ),
          figure: {
            kind: 'table',
            head: [
              'm',
              t('Relative variance (1/m, i.i.d.)', '相对方差 (1/m，独立抽样)'),
              t('Simulated epoch time (proxy)', '模拟单轮耗时（示意）'),
              t('Updates / 1k samples', '每千样本更新次数'),
            ],
            rows: [
              [1, '100%', '1.00×', 1000],
              [10, '10%', '0.28×', 100],
              [50, '2%', '0.12×', 20],
            ],
            highlight: batchIdx,
          },
        },
        {
          title: t(
            'network2 upgrades & exact historical MNIST benchmarks in Ch.1/Ch.3',
            'network2 升级与原书第 1/3 章实录 MNIST 基准',
          ),
          body: t(
            'Combining cross-entropy, L2 regularization, 1/√n_in initialization, and train/val/test validation turns tuning into a structured workflow. All accuracy figures below cite the exact conditions reported in Chapters 1 and 3.',
            '把交叉熵、L2 正则、1/√n_in 初始化与验证集早停整合后，超参数调节变得可循迹。下表全部历史准确率均严格对应原书第 1 章与第 3 章的实验条件。',
          ),
          formula: t(
            `Current knobs: η=${n(eta, 2)}, patience=${patience}, m=${m} (rel. var ${n(gradVarRel[batchIdx] * 100, 0)}%, time proxy ${n(stepCostRel[batchIdx], 2)}×)`,
            `当前参数：η=${n(eta, 2)}，耐心=${patience}，m=${m}（方差比 ${n(gradVarRel[batchIdx] * 100, 0)}%，耗时示意 ${n(stepCostRel[batchIdx], 2)}×）`,
          ),
          figure: {
            kind: 'table',
            head: [
              t('Book experiment', '原书实验条目'),
              t('Exact setup reported in book', '原书注明实验条件'),
              t('Reported accuracy', '原书实录准确率'),
            ],
            rows: [
              [
                t('Ch.1 baseline network.py', '第 1 章基线 network.py'),
                t('30 hidden, quadratic, N(0,1), 50k train', '30 隐藏元，平方代价，N(0,1)，5 万训练'),
                t('95.42% test (100 hidden: 96.59%)', '95.42% 测试（100 隐藏元：96.59%）'),
              ],
              [
                t('Ch.3 network2.py (CE + L2)', '第 3 章 network2.py（交叉熵+L2）'),
                t('100 hidden, CE + L2 (λ=5.0), η=0.1, 60 epochs', '100 隐藏元，交叉熵+L2 (λ=5.0)，η=0.1，60 轮'),
                t('98.04% val (30 hidden test: 96.49%)', '98.04% 验证（30 隐藏元测试：96.49%）'),
              ],
              [
                t('Expanded data (Simard et al. 2003)', '数据扩充（Simard 等 2003，第3章引用）'),
                t('Rotations/skews → elastic distortions', '旋转平移斜切 → 弹性形变扩充'),
                t('98.9% → 99.3% test (from 98.4%)', '98.9% → 99.3% 测试（基准 98.4%）'),
              ],
            ],
            highlight: 1,
          },
        },
      ]
    },
    challenge: [
      'Why does splitting into train / validation / test matter if we tune η and λ repeatedly?',
      '如果我们要反复微调学习率 η 与正则强度 λ，为什么必须划分成训练 / 验证 / 测试三个独立集合？',
    ],
    answer: [
      'Repeatedly picking hyper-parameters on one evaluation set leaks that set into the choices and overfits it; a held-out test set drawn from the intended population gives a separate estimate of generalization.',
      '因为只要反复根据某个集合的分数挑选超参数，就相当于变相在该集合上拟合了；用来自目标人群、全程未参与调参的测试集，才能独立估计在这类数据上的表现。',
    ],
  },
  {
    ...bookCard('ch3-momentum-neurons-stories'),
    sections: [
      'other_techniques',
      'variations_on_stochastic_gradient_descent',
      'other_models_of_artificial_neuron',
      'on_stories_in_neural_networks',
    ],
    controls: momentumControls,
    frames(parameters: number[], t: Translate): Frame[] {
      const mu = readParam(parameters, 0, momentumControls[0])
      const eta = readParam(parameters, 1, momentumControls[1])
      const zProbe = readParam(parameters, 2, momentumControls[2])

      const opt = ravineOptimizationCompare(mu, eta)
      const optSteps = [0, 5, 10, 15, 20, 25]

      const zGrid = [-3, -2, -1, 0, 1, 2, 3]
      const focusIdx = Math.min(
        zGrid.length - 1,
        Math.max(0, Math.round(zProbe + 3)),
      )
      const sigPrimes = zGrid.map((z) => {
        const s = sigmoid(z)
        return n(s * (1 - s), 3)
      })
      const tanhPrimes = zGrid.map((z) => {
        const th = Math.tanh(z)
        return n(1 - th * th, 3)
      })
      const reluPrimes = zGrid.map((z) => (z > 0 ? 1 : 0))
      const equiv = sigmoidTanhEquivalence(zProbe)

      return [
        {
          title: t(
            'Ravine C(u, v) = 0.5u² + 8v²: momentum vs SGD & Hessian',
            '狭谷 C(u, v) = 0.5u² + 8v²：动量对比普通 SGD 与 Hessian',
          ),
          body: t(
            `Across 25 steps at η = ${n(eta, 2)}, plain SGD ends at cost ${n(opt.sgdFinalCost, 4)} while momentum (μ = ${n(mu, 2)}) builds speed along the shallow u-axis down to ${n(opt.momFinalCost, 4)}. Exact Hessian lands at 0 in 1 step.`,
            `在 η = ${n(eta, 2)} 下走 25 步：普通 SGD 留在代价 ${n(opt.sgdFinalCost, 4)}，而动量（μ = ${n(mu, 2)}）在平缓 u 轴持续积累速度并抵消陡峭 v 轴震荡，降至 ${n(opt.momFinalCost, 4)}；精确 Hessian 1 步直达谷底 0。`,
          ),
          formula: t(
            `v' = μv − η∇C,   w' = w + v'   (μ=${n(mu, 2)}: log₁₀C = ${opt.momLogCosts[5]} vs SGD ${opt.sgdLogCosts[5]})`,
            `v' = μv − η∇C，w' = w + v'（μ=${n(mu, 2)}：log₁₀C = ${opt.momLogCosts[5]} 对比 SGD ${opt.sgdLogCosts[5]}）`,
          ),
          figure: {
            kind: 'lines',
            xLabel: t('Optimization step', '迭代步数'),
            yLabel: t('log₁₀(Cost)', 'log₁₀(代价)'),
            x: optSteps,
            series: [
              {
                name: t('Plain SGD (μ=0)', '普通 SGD'),
                values: opt.sgdLogCosts,
              },
              {
                name: t(`Momentum (μ=${n(mu, 2)})`, `动量 (μ=${n(mu, 2)})`),
                values: opt.momLogCosts,
              },
            ],
            focus: 5,
          },
        },
        {
          title: t(
            'Why momentum replaces giant Hessian matrices',
            '为什么工程上常用动量替代二阶 Hessian',
          ),
          body: t(
            'A P-weight network has P² second derivatives in H and needs O(P³) work to invert H⁻¹∇C—infeasible for P = 10⁶ parameters. Momentum uses velocity v in only O(P) memory to capture curvature along repeated directions.',
            '有 P 个参数的网络对应 P² 个二阶偏导，求逆 H⁻¹∇C 需 O(P³) 算力（百万参数即完全不可行）。动量只多存一份速度向量 v（O(P) 内存），就能近似吸收连续方向上的曲率。',
          ),
          formula: t(
            'Gradient / Momentum: O(P) memory   vs   Full Hessian inverse: O(P²) memory, O(P³) time',
            '梯度 / 动量：O(P) 内存   对比   完整 Hessian 求逆：O(P²) 内存，O(P³) 时间',
          ),
          figure: {
            kind: 'table',
            head: [
              t('Parameters P', '参数总数 P'),
              t('Momentum memory (doubles)', '动量内存'),
              t('Full Hessian H entries', 'Hessian 矩阵元素数 P²'),
              t('Newton step ops (~P³)', '求逆计算量 ~P³'),
            ],
            rows: [
              ['100', '100', '10,000', '10⁶'],
              ['10,000', '10,000', '10⁸', '10¹²'],
              [
                '1,000,000',
                '10⁶',
                t('10¹² (terabytes)', '10¹²（太字节级）'),
                t('10¹⁸ (infeasible)', '10¹⁸（不可行）'),
              ],
            ],
            highlight: 2,
          },
        },
        {
          title: t(
            'Sigmoid vs tanh vs ReLU slopes',
            'Sigmoid、tanh 与 ReLU 的导数行为对比',
          ),
          body: t(
            `At z = ${n(zProbe, 1)}, σ(z) = ${n(equiv.sig, 5)} matches (1+tanh(z/2))/2 = ${n(equiv.viaTanh, 5)}. Yet tanh′ reaches 1.0 near zero (symmetric outputs in [-1, 1], though still saturating for large |z|) and ReLU′ stays 1 for z > 0 (0 for z ≤ 0).`,
            `在 z = ${n(zProbe, 1)} 处，σ(z) = ${n(equiv.sig, 5)} 严格等于 (1+tanh(z/2))/2 = ${n(equiv.viaTanh, 5)}。tanh 输出零中心且零点斜率达 1.0（|z| 过大仍会饱和），ReLU 在 z > 0 斜率恒为 1（z ≤ 0 时为 0）。`,
          ),
          formula: `σ(z) = (1 + tanh(z/2)) / 2 = ${n(equiv.sig, 5)}   |   ReLU′(z) = ${zProbe > 0 ? 1 : 0}`,
          figure: {
            kind: 'lines',
            xLabel: 'z',
            yLabel: t("Activation derivative f'(z)", "激活函数导数 f'(z)"),
            x: zGrid,
            series: [
              { name: t("σ'(z) (max 0.25)", "σ'(z)（最大 0.25）"), values: sigPrimes },
              { name: t("tanh'(z) (max 1.0)", "tanh'(z)（最大 1.0）"), values: tanhPrimes },
              { name: t("ReLU'(z) (0 or 1)", "ReLU'(z)（0 或 1）"), values: reluPrimes },
            ],
            focus: focusIdx,
          },
        },
        {
          title: t(
            'On stories in neural networks: treat intuition as a hypothesis',
            '关于神经网络的「解释故事」：把直觉当成待检验假说',
          ),
          body: t(
            'As Nielsen and Yann LeCun emphasize in Chapter 3, plausible stories (e.g., "smaller weights make simpler functions", "tanh helps by zero-centering") are useful guides, not mathematical theorems—each story must face controlled tests.',
            '原书第 3 章末专节借与 Yann LeCun 的对话提醒我们：关于泛化、激活或正则的许多“直观好故事”并不是严格定理，必须用受控实验、验证集消融与失败案例去检验。',
          ),
          formula: t(
            'Plausible story ≠ proof; treat every story as a falsifiable empirical test',
            '直观故事 ≠ 数学证明；每条直觉都必须经过可控实验检验',
          ),
          figure: {
            kind: 'table',
            head: [
              t('Intuition story', '常见解释故事'),
              t('Where it helps', '为何有启发'),
              t('Empirical test needed', '需要对照检验的边界'),
            ],
            rows: [
              [
                t(
                  'Regularization favors small weights',
                  '正则偏爱小权重、更简单模型',
                ),
                t('Suppresses noise spikes', '确实能抑制高频抖动'),
                t(
                  'Too large λ underfits real signal',
                  'λ 过大反而欠拟合真实规律',
                ),
              ],
              [
                t('tanh outperforms sigmoid', 'tanh 零中心通常学得更快'),
                t('Avoids same-sign updates', '减缓同向权重锯齿更新'),
                t(
                  'Task & init still decide winner',
                  '仍取决于初始化与任务本身',
                ),
              ],
              [
                t('Momentum always speeds training', '动量总是加速训练'),
                t('Damps ravine oscillations', '在狭谷维度比普通 SGD 快'),
                t('Too high μ overshoots minima', 'μ 接近 1 时可能越过极小点'),
              ],
            ],
            highlight: 0,
          },
        },
      ]
    },
    challenge: [
      'Why can momentum (μ = 0.9) beat plain SGD in a narrow ravine without computing a single second derivative?',
      '动量法（如 μ = 0.9）连一个二阶偏导都不算，为什么在狭长山谷里能比普通 SGD 快得多？',
    ],
    answer: [
      'Opposite-sign gradients across the steep wall cancel in the moving velocity average v, while consistent gradients along the shallow valley reinforce.',
      '因为在陡壁两侧来回反转的梯度在速度累积中相互抵消，而沿谷底始终同向的微弱梯度则不断叠加放大。',
    ],
  },
]
