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
    weights: w,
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
  fullLogit: number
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
    fullLogit,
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
    if (step === 25) break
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
          title: t('Watch two guesses move toward zero', '看两个猜测怎样靠近 0'),
          body: t(
            `Both guesses begin at ${cmp.quadOutputs[0]}. A squared penalty multiplies the correction by the slope of the S-curve, just ${n(cmp.sp0, 4)} here. With cross-entropy, the slope cancels. Follow both lines to step 60. Lower means closer to the correct answer, 0.`,
            `两次都从 ${cmp.quadOutputs[0]} 开始猜。按差的平方扣分，修正量还要乘上 S 形曲线的斜率，这里是 ${n(cmp.sp0, 4)}。换成交叉熵扣分，这个倍率会抵消。看第 60 步，哪条线更接近正确答案 0？`,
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
          title: t('How surprising was the right answer?', '正确答案有多出乎意料？'),
          body: t(
            `The machine gave 1 a chance of ${n(sigmoid(z0), 4)}, so it allowed ${n(1 - sigmoid(z0), 4)} for the correct answer 0. The less likely that answer seemed, the larger its penalty. Taking the negative logarithm gives this scale. The book’s digit results are a separate comparison.`,
            `机器给 1 的概率是 ${n(sigmoid(z0), 4)}，留给正确答案 0 的就有 ${n(1 - sigmoid(z0), 4)}。正确答案越出乎意料，扣分越多。取概率的负对数就能这样计分。表里原书的数字识别成绩来自另一组实验。`,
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
          title: t('Divide one vote three ways', '三类平分一票吗？'),
          body: t(
            `Start with three scores. Turn each into a positive number using exp, then divide by their sum. This is softmax. Class 1 now gets ${n(probs[1] * 100, 1)}%. Increase its score. Since the three shares add up to 100%, the others must give up some of theirs.`,
            `先用指数函数把三个分数各变成正数，再分别除以它们的总和，这叫 Softmax。第 1 类现在分到 ${n(probs[1] * 100, 1)}%。试着抬高它的分数。三类的份额合起来始终是 100%，其他两类就得让出一部分。`,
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
          title: t('Find which score needs a boost', '哪一类需要加分？'),
          body: t(
            `The correct class is 0, so the target shares are [1, 0, 0]. Subtract these from the predicted shares to get the three slopes. The first is ${n(probs[0], 3)} − 1. Subtracting this negative slope lifts the correct score. The other two scores move down.`,
            `答案是第 0 类，所以三类的目标份额是 [1, 0, 0]。用预测份额逐个减去目标，得到三个斜率。第一个是 ${n(probs[0], 3)} − 1。更新时减掉这个负数，第 0 类就会加分，另两类则减分。`,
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
      'Set the starting score to 4 when the right answer is 0. Why does one rule barely correct such a bad guess?',
      '正确答案是 0，把起始分设成 4。明明错得很远，为什么有一种办法几乎不改？',
    ],
    answer: [
      'The guess is about 0.982. For squared loss the signal is about 0.982 × 0.982 × (1 − 0.982) ≈ 0.017. Cross-entropy cancels the last switch’s slope, leaving a much stronger signal of about 0.982.',
      '这时猜的是 0.982 左右。平方代价的纠错信号约为 0.982 × 0.982 × (1 − 0.982) ≈ 0.017。交叉熵抵消了最后一道开关的斜率，留下约 0.982，力道大得多。',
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
          title: t('Try the curve on new points', '换一批新点考一考'),
          body: t(
            'The seven practice points include small errors. The 20 check points come from the clean curve. To score each set, square every miss and average the squares. A falling practice score alongside a rising check score warns that the curve may be memorizing noise.',
            '七个练习点带着人为加入的偏差，另取 20 个干净的点来检验。每组都把猜错的差逐个平方，再取平均，叫均方误差。若练习误差下降、验证误差上升，曲线就可能把手抖也学进去了。',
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
          title: t('Which bends are worth keeping?', '哪些弯值得保留？'),
          body: t(
            'Compare the fitted line with the original wave. A large weight can make a small wiggle matter a lot. Switch the penalty off, then try L2. Does charging for large weights help the line follow the clean wave at the same noise level?',
            '把拟合线和原来的波浪线对照。权重大，一点小起伏也可能被放大。保持噪声不变，先关掉惩罚，再选 L2 给大权重多扣分。哪条线更像原来的波浪？',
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
          title: t('Shrink by a share or by an amount?', '按比例缩小，还是扣固定量？'),
          body: t(
            'Try a weight of 0.05 with a shrink setting of 0.1. L2 takes a tenth, leaving 0.045. The L1 rule here takes up to 0.1 and stops at zero. The chart applies the selected rule to six weights, leaving the starting offset alone.',
            '拿 0.05 的权重试算，设收缩强度为 0.1。L2 去掉十分之一，还剩 0.045。这里的 L1 最多扣 0.1，碰到 0 就停。图中按所选设置处理六个权重，起始偏置不参与收缩。',
          ),
          formula: t(
            `Weights with |w| > 0.0001 (w₁..w₆): ${curRes.nonZeroCount} / 6,   ||w||₁ = ${n(curRes.l1Norm, 3)}`,
            `|w| > 0.0001 的特征权重 (w₁..w₆)：${curRes.nonZeroCount} / 6，||w||₁ = ${n(curRes.l1Norm, 3)}`,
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
          title: t('Check whether the penalty helped', '限制权重真的有用吗？'),
          body: t(
            `Read the validation row before celebrating a smaller weight. Without the penalty the error is ${noneRes.valHistory[5]}. Your current choice gives ${curRes.valHistory[5]}. Too strong a penalty can flatten a useful bend. The separate digit example comes from the book.`,
            `先看验证误差。没有惩罚时是 ${noneRes.valHistory[5]}，按当前设置是 ${curRes.valHistory[5]}。试着加大惩罚，看看有没有把有用的弯也抹平。表里的手写数字例子来自原书。`,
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
      'With no push from the data, which can erase a weight of 0.05 in one step, taking 10% or taking up to 0.1?',
      '先不考虑数据的影响。权重是 0.05，去掉 10% 和最多去掉 0.1，哪种能一步归零？',
    ],
    answer: [
      'A proportional L2 step leaves 0.05 × 0.9 = 0.045. The L1 soft-threshold step used here takes away up to 0.1 and stops at zero. A fresh push from the training data can change the next result.',
      '按比例缩小的 L2 还剩 0.05 × 0.9 = 0.045。这里用的 L1 软阈值更新最多扣掉 0.1，扣到 0 就停。下一步如果训练数据也来推动，结果还会变。',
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

      return [
        {
          title: t('Let some helpers sit out', '让几个帮手暂时休息'),
          body: t(
            `Each helper has a ${n(keepProb * 100)}% chance of working during practice. A 1 keeps its vote, a 0 removes it. This picture shows one possible group with ${4 - analysis.maskedCount} helpers. In dropout training the group can change on each try.`,
            `练习时，每个帮手有 ${n(keepProb * 100)}% 的机会参与。写 1 就计入这一票，写 0 就略过。图里举了一种有 ${4 - analysis.maskedCount} 人参与的组合。训练时每次都可以重新抽，这种做法叫随机丢弃。`,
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
          title: t('Why do the last two bars match?', '最后两根柱子为什么一样高？'),
          body: t(
            `Each of four helpers can vote or sit out, giving 2⁴ = 16 groups. Weight each group’s sum by its chance of appearing. Each helper works a fraction ${n(keepProb, 2)} of the time on average. For a simple sum, multiply the full score ${n(analysis.fullLogit, 3)} by that fraction to get the same result.`,
            `四个人各有来或不来两种选择，共 2 × 2 × 2 × 2 = 16 种组合。按出现概率给每组总分取平均。每人平均参与的比例都是 ${n(keepProb, 2)}，把全员参与的总分 ${n(analysis.fullLogit, 3)} 乘这个比例，这里得到的加权和也一样。`,
          ),
          formula: t(
            `Σ P·f = ${n(analysis.exactEnsembleMean, 4)} = p·f_full = ${n(analysis.scaledFullPass, 4)}`,
            `Σ P·f_子网 = ${n(analysis.exactEnsembleMean, 4)} = p·f_整网 = ${n(analysis.scaledFullPass, 4)}`,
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
          title: t('Change just one helper’s vote', '只改一票试试看'),
          body: t(
            `The first vote carries weight 1.2. Changing it by ${n(noise, 2)} shifts the full sum by ${n(analysis.noisyErrorUnscaled, 3)} in magnitude. Multiply by the chance that this helper takes part to get the shift in the average. Compare the last two rows.`,
            `第一票的权重是 1.2。把这一票调动 ${n(noise, 2)}，总分就会变动 ${n(analysis.noisyErrorUnscaled, 3)}。再乘上这位帮手参与的概率，就得到平均分的变动幅度。对照表中最后两行。`,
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
                n(analysis.fullLogit, 3),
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
          title: t('Practice with variations', '换个写法再练习'),
          body: t(
            `A slightly tilted 7 can still be a 7. Such variations give a learner extra practice. This illustration starts with eight examples and assumes more examples reduce one part of the error. It estimates 0.025 + 4 × ${n(noise, 2)}² ÷ (8 × ${mult}). The digit experiments in the book used real images.`,
            `稍微写斜一点，7 还是 7。这样的变体可以拿来多练习。图里从 8 个样本出发，假定增加样本能减小一部分误差，用 0.025 + 4 × ${n(noise, 2)}² ÷ (8 × ${mult}) 来估算。原书的数字识别实验用的是真实图片。`,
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
      'A helper contributes 4 points on half the practice rounds and zero on the rest. What should count when everyone shows up?',
      '一个帮手只参加一半的练习，到场贡献 4 分，缺席是 0 分。全员到齐时，该给他算几分？',
    ],
    answer: [
      'Count 2 points to match the practice average, (4 + 0) ÷ 2. In this version we keep each vote unscaled during practice and multiply by its chance of participating at test time. That matches the average sum before the next switch.',
      '算 2 分，和练习时的平均值 (4 + 0) ÷ 2 一样。本例练习时每票按原值计算，测试时乘参加概率，就能对齐下一道开关之前的平均总分。',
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
          title: t('Why do the totals spread out?', '总分为什么越来越分散？'),
          body: t(
            `Here ${Math.round(nIn * activeFrac)} of ${nIn} inputs are on. Their random weights can reinforce or cancel. Four independent contributions of equal spread double the typical spread of their sum. Divide each starting weight by √${nIn} to offset this growth.`,
            `${nIn} 路输入中约有 ${Math.round(nIn * activeFrac)} 路打开。随机权重有时相加，有时抵消。四路互相独立、波动一样大的数相加，整体波动幅度会变成两倍。把起始权重分别除以 √${nIn}，能抵消输入多带来的扩张。`,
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
          title: t('Count the nearly stuck switches', '数一数几乎拨不动的开关'),
          body: t(
            'Once the score passes 4 or falls below −4, the S-curve is nearly flat. A little change barely moves the output. We call this saturation. Count how many of the 200 simulated units land there before and after shrinking the starting weights.',
            '总分高于 4 或低于 −4 时，S 形曲线几乎变平。轻轻拨动输入，输出也几乎不变，这叫饱和。比较两根柱子，看 200 个模拟神经元中，缩小起始权重前后各有多少落在这里。',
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
          title: t('Measure how much gets through', '还能传回多少变化？'),
          body: t(
            'A unit with output a passes back a fraction a × (1 − a) through this curve. At a = 0.5 that is 0.25. Near 0 or 1 it is tiny. The last column averages these fractions for each way of choosing weights.',
            '一个输出为 a 的单元，会把传回的变化乘上 a × (1 − a)。当 a = 0.5 时，倍率就是 0.25。接近 0 或 1 时就小得多。表格最后一列把每种起点下的这些倍率分别取平均。',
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
          title: t('Give both starts 20 tries', '让两种起点各练 20 次'),
          body: t(
            'Pick a starting score one measured spread above zero for each group. Each unit aims for 0 and takes the same size step. Watch the penalty after 20 rounds. A line that barely falls means that this starting score left little room for a correction.',
            '每组都从比 0 高一个实测标准差的分数起步。两边都以 0 为目标，用同样的步长练 20 次。若扣分曲线几乎没往下走，说明这个起点让每次修正都很小。',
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
      'If the last switch passes the correction clearly, can an earlier switch still block it?',
      '最后一道开关把纠错信号传清楚了，前面的开关还会拦住它吗？',
    ],
    answer: [
      'Yes. If a previous slope is 0.01, this factor alone turns 1 into 0.01. Cross-entropy removes a slope at the output. Each earlier layer still has its own slope to multiply by.',
      '会。假如上一层斜率是 0.01，单是这个乘数就会把 1 缩到 0.01。交叉熵抵消的是输出层的斜率，前面的每层仍要乘各自的斜率。',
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
          title: t('Which step gets closer to the bottom?', '哪种步长能靠近碗底？'),
          body: t(
            `On this bowl, each step multiplies the distance to the bottom by the size of 1 − 1.2η. Below 1 the distance shrinks. At η = ${n(eta, 2)} the path ${regimeOf(eta)}. Compare the lines for one tenth and twice that step. The plot stops at 5.`,
            `在这个碗里，每走一步，到碗底的距离就乘上 1 − 1.2η 的绝对值。倍率小于 1 就越走越近。步长 η = ${n(eta, 2)} 时，曲线${regimeOf(eta)}。再看十分之一步和两倍步长的线。图中上限是 5。`,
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
          title: t('Save the best practice round', '保留表现最好的一轮'),
          body: t(
            `The check questions test what practice has taught you. In this example their lowest penalty is ${valCurve[bestEpoch]} at round ${bestEpoch}. Wait ${patience} rounds for an improvement. At round ${stopEpoch} stop and restore the best version. Keep the final exam untouched.`,
            `用单独的验证题检查练习效果。这组示例中，第 ${bestEpoch} 轮扣分最低，为 ${valCurve[bestEpoch]}。再等 ${patience} 轮还没进步，就在第 ${stopEpoch} 轮停下，拿回最好的一版。最后的考试题继续留着。`,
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
          title: t('How often do the weights change?', '多久改一次权重？'),
          body: t(
            `Group 1,000 examples into sets of ${m}. You get ${1000 / m} updates. Averaging independent examples from the same source cuts the variance of the suggested change to 1/${m} of a single example’s. The times illustrate possible speedups on parallel hardware.`,
            `1,000 道题每 ${m} 道一组，共能改 ${1000 / m} 次权重。从同一来源独立抽题，把建议取平均，建议的波动用方差衡量，就剩单题的 1/${m}。耗时一列是并行计算的示意值。`,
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
          title: t('Read what each score measured', '先看每个分数怎么考出来的'),
          body: t(
            'Look at the middle column before comparing percentages. Does each row use the same number of hidden units, the same training data and the same exam? These fixed results come from the book. The live controls above only change the small practice experiments.',
            '比较百分数前先看中间一列。每行用了多少个隐藏单元、多少练习题，最后考的是同一套题吗？表里是书中记录的成绩。上方的旋钮只改变这堂课的小实验。',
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
      'Can we use the same exam to pick the best round and to report a fresh score?',
      '已经靠一套题挑出最佳轮数，还能用它当作全新的考试吗？',
    ],
    answer: [
      'Each time you choose a setting from the result, you use information from those questions. Use practice examples to learn weights, validation examples to choose a round and untouched test examples for the final score.',
      '每次照着分数挑设置，都已经用到了这套题的信息。拿训练题练权重，拿验证题挑轮数，最后用一直没碰过的测试题报成绩。',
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
          title: t('Keep a little of the last step', '把上一步的速度留一点'),
          body: t(
            `The slope is 16 times steeper across this valley than along it at equal distances from the center. Plain updates follow today’s slope. Momentum keeps ${n(mu * 100)}% of the last move too. Compare the lines after 25 steps. Lower means closer to the bottom.`,
            `离中心一样远时，横穿山谷的坡度是顺着谷底方向的 16 倍。普通更新只看眼前的坡度。动量还保留上一步移动量的 ${n(mu * 100)}%。看第 25 步，哪条线更低，就离谷底更近。`,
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
          title: t('What must the machine remember?', '机器需要记住多少东西？'),
          body: t(
            'For 100 dials, momentum stores 100 previous moves. A full table of how each slope changes with every dial needs 100 × 100 = 10,000 entries. This table is called a Hessian. On our exact quadratic bowl it lets a Newton step reach the bottom in one go.',
            '有 100 个旋钮，动量只需记 100 个上次的移动量。要记录每个旋钮怎样影响每条斜率，就要 100 × 100 = 10,000 格。这张表叫海森矩阵。在本例的二次曲面上，用它算牛顿步可以一步到谷底。',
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
          title: t('Which switch still responds?', '哪个开关还能传递变化？'),
          body: t(
            'Compare the slopes at the same input. Sigmoid and tanh flatten at both ends. ReLU passes positive values straight through and blocks negative ones. At the corner, zero, the plot uses slope 0 by convention. Move the input to see how that choice matters.',
            '在同一输入处比较斜率。Sigmoid 和 tanh 在两端都会变平。ReLU 让正数原样通过，把负数挡住。折角 0 处没有唯一斜率，图中约定取 0。挪动输入看看差别。',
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
          title: t('Put an explanation to the test', '给直觉出一道考题'),
          body: t(
            'Suppose smaller weights always helped. Would shrinking them almost to zero improve every guess? Keep the practice data fixed, change only the penalty, and check on fresh questions. Look for a case where your prediction fails.',
            '假设权重越小越好。那把它们几乎都缩到 0，每次预测都会更准吗？固定练习题，只改惩罚强度，再用新题检验。试着找出一个和猜想相反的例子。',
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
      'A cart keeps zigzagging across a valley. How could remembering the last move help?',
      '小车在山谷里左右摇摆，记住上一步怎么走会有什么帮助？',
    ],
    answer: [
      'Left and right pushes partly cancel. Small pushes along the valley keep adding in the same direction. Momentum can help there, although keeping too much speed can make the cart overshoot. Compare two settings after 25 steps.',
      '左右推力会部分抵消，沿着谷底的几次小推力却能同向累积。动量有时能帮上忙，保留太多速度也会冲过头。试两种设置，看第 25 步的结果。',
    ],
  },
]
