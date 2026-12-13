// @Author: XieBaoBin

/**
 * Hand-calculable 4D 2-head causal decoder Transformer for interactive step-by-step tracing.
 */

export const vocab: readonly string[] = ['the', 'cat', 'dog', 'sat', 'ran', 'home']

export const defaultPrompts: readonly (readonly string[])[] = [
  ['the', 'cat', 'sat'],
  ['the', 'dog', 'ran'],
  ['cat', 'the', 'sat'],
]

export interface AttentionHeadTrace {
  q: number[][]
  k: number[][]
  v: number[][]
  scores: number[][]
  weights: number[][]
  output: number[][]
}

export interface ForwardTrace {
  ids: number[]
  embeddings: number[][]
  positions: number[][]
  input: number[][]
  heads: AttentionHeadTrace[]
  concat: number[][]
  projected: number[][]
  residual: number[][]
  norm1: number[][]
  hidden: number[][]
  ff: number[][]
  residual2: number[][]
  output: number[][]
  logits: number[]
}

export interface TrainBiasResult {
  before: number[]
  after: number[]
  gradient: number[]
  bias: number[]
  lossBefore: number
  lossAfter: number
}

export const LAYER_NORM_EPS = 1e-5
const PROBABILITY_FLOOR = 1e-15
const ZERO_CLAMP_EPS = 1e-12
const HEAD_SCALE = Math.SQRT2

const EMBEDDINGS: readonly (readonly number[])[] = [
  [0, 0, -1.5, 0], // the (0)
  [1.5, 1, 0, -0.5], // cat (1)
  [-1.5, 1, 0, 0.5], // dog (2)
  [0.5, -1, 0.5, -1], // sat (3)
  [-0.5, -1, 0.5, 1], // ran (4)
  [0, 0.5, 1.5, 0], // home (5)
]

interface HeadWeights {
  wq: readonly (readonly number[])[]
  wk: readonly (readonly number[])[]
  wv: readonly (readonly number[])[]
}

const HEAD_WEIGHTS: readonly HeadWeights[] = [
  // Head 0: subject-verb semantic head (4 -> 2, zero bias)
  {
    wq: [
      [0.5, 0.5],
      [-1, 0],
      [0.5, 0],
      [0, -0.5],
    ],
    wk: [
      [0, 1],
      [1, 0],
      [0.5, 0],
      [0, -0.5],
    ],
    wv: [
      [1, 0],
      [0, 0],
      [0, 0],
      [0, 1],
    ],
  },
  // Head 1: determiner & word-order head (4 -> 2, zero bias)
  {
    wq: [
      [0, 0.5],
      [1, 0],
      [-0.5, 0.5],
      [-0.5, 0],
    ],
    wk: [
      [0, 0],
      [0, 0],
      [1, -0.5],
      [0, 0],
    ],
    wv: [
      [0, -3],
      [0, 3],
      [-0.5, 0],
      [0, 0],
    ],
  },
]

const WO: readonly (readonly number[])[] = [
  [1, 0, 0, 0],
  [0, 0, 0, 1],
  [0, 0, 0.5, 0],
  [0, 0, 2, 0],
]

const FFN_W1: readonly (readonly number[])[] = [
  [0, 1.5, -1.5, 2, -2, 0],
  [0.5, 1.5, 1.5, -0.5, -0.5, -0.5],
  [-1.5, -0.5, -0.5, 1, 1, -2],
  [0, -0.5, 0.5, -2, 2, 0],
]

const FFN_B1: readonly number[] = [-0.5, -0.5, -0.5, -0.5, -0.5, -0.5]

const FFN_W2: readonly (readonly number[])[] = [
  [0, 2, -0.5, 0],
  [1, -2, -0.5, -2],
  [-1, -2, -0.5, 2],
  [1, 0.5, 2.5, -1.5],
  [-1, 0.5, 3, 1.5],
  [0.5, 1, -3, 0],
]

const FFN_B2: readonly number[] = [0, 0, 0, 0]

const W_LM: readonly (readonly number[])[] = [
  [0, 1, -1, 0.5, -0.5, 0],
  [0, 1, 1, -1, -1, 0],
  [-1, 0, 0, 0, 0, 1.5],
  [0, -0.5, 0.5, -1, 1, 0],
]

// Expose the same coefficients the model uses for the worked examples in the player.
export const workedColumns = {
  projected: WO.map((row) => row[2]),
  hidden: FFN_W1.map((row) => row[0]),
  hiddenBias: FFN_B1[0],
  home: W_LM.map((row) => row[vocab.indexOf('home')]),
}

export const matrices = {
  projection: WO, expand: FFN_W1, reduce: FFN_W2, shift: FFN_B1, output: W_LM,
} as const

export function projection(head: number, kind: 'q' | 'k' | 'v', column: number) {
  return HEAD_WEIGHTS[head][`w${kind}`].map(row => row[column])
}

function clampNearZero(value: number): number {
  return Math.abs(value) < ZERO_CLAMP_EPS ? 0 : value
}

function positionVector(pos: number, enabled: boolean): number[] {
  if (!enabled) {
    return [0, 0, 0, 0]
  }
  return [
    clampNearZero(0.5 * Math.sin((pos * Math.PI) / 2)),
    clampNearZero(0.5 * Math.cos((pos * Math.PI) / 2)),
    clampNearZero(0.5 * Math.sin((pos * Math.PI) / 4)),
    clampNearZero(0.5 * Math.cos((pos * Math.PI) / 4)),
  ]
}

function matMul(
  a: readonly (readonly number[])[],
  b: readonly (readonly number[])[],
): number[][] {
  const rows = a.length
  const cols = b[0].length
  const inner = b.length
  const result: number[][] = Array.from({ length: rows }, () =>
    new Array<number>(cols).fill(0),
  )
  for (let i = 0; i < rows; i += 1) {
    for (let k = 0; k < inner; k += 1) {
      const aik = a[i][k]
      for (let j = 0; j < cols; j += 1) {
        result[i][j] += aik * b[k][j]
      }
    }
  }
  return result
}

function addMatrices(
  a: readonly (readonly number[])[],
  b: readonly (readonly number[])[],
): number[][] {
  return a.map((row, i) => row.map((value, j) => value + b[i][j]))
}

function addBias(
  matrix: readonly (readonly number[])[],
  bias: readonly number[],
): number[][] {
  return matrix.map((row) => row.map((value, j) => value + bias[j]))
}

function dot(a: readonly number[], b: readonly number[]): number {
  let sum = 0
  for (let i = 0; i < a.length; i += 1) {
    sum += a[i] * b[i]
  }
  return sum
}

function layerNormRows(matrix: readonly (readonly number[])[]): number[][] {
  return matrix.map((row) => {
    const dim = row.length
    const mean = row.reduce((acc, value) => acc + value, 0) / dim
    const variance =
      row.reduce((acc, value) => acc + (value - mean) ** 2, 0) / dim
    const invStd = 1 / Math.sqrt(variance + LAYER_NORM_EPS)
    return row.map((value) => (value - mean) * invStd)
  })
}

function causalSoftmaxRow(scoresRow: readonly number[], maxVisibleIndex: number): number[] {
  let maxScore = -Infinity
  for (let j = 0; j <= maxVisibleIndex; j += 1) {
    if (scoresRow[j] > maxScore) {
      maxScore = scoresRow[j]
    }
  }
  const weights = new Array<number>(scoresRow.length).fill(0)
  let sumExp = 0
  for (let j = 0; j <= maxVisibleIndex; j += 1) {
    const expVal = Math.exp(scoresRow[j] - maxScore)
    weights[j] = expVal
    sumExp += expVal
  }
  for (let j = 0; j <= maxVisibleIndex; j += 1) {
    weights[j] /= sumExp
  }
  return weights
}

function runHead(input: readonly (readonly number[])[], spec: HeadWeights): AttentionHeadTrace {
  const q = matMul(input, spec.wq)
  const k = matMul(input, spec.wk)
  const v = matMul(input, spec.wv)
  const seqLen = input.length

  // Store full unmasked scaled dot-product scores so future masked entries stay inspectable in UI.
  const scores: number[][] = Array.from({ length: seqLen }, (_, i) =>
    Array.from({ length: seqLen }, (_, j) => dot(q[i], k[j]) / HEAD_SCALE),
  )
  const weights: number[][] = scores.map((row, i) => causalSoftmaxRow(row, i))
  const output = matMul(weights, v)

  return { q, k, v, scores, weights, output }
}

/**
 * Returns the first output column of a head's Q projection weight matrix (zero bias).
 */
export function queryColumn(head: number): readonly number[] {
  if (!Number.isInteger(head) || head < 0 || head >= HEAD_WEIGHTS.length) {
    throw new RangeError(`head must be 0 or 1, got ${head}`)
  }
  return HEAD_WEIGHTS[head].wq.map((row) => row[0])
}

/**
 * Runs one 4D 2-head Post-Norm causal decoder forward pass and returns intermediate traces.
 */
export function forward(tokens: readonly string[], positions = true): ForwardTrace {
  if (tokens.length === 0) {
    throw new RangeError('tokens must contain at least one token')
  }

  const ids = tokens.map((token) => {
    const id = vocab.indexOf(token)
    if (id === -1) {
      throw new RangeError(`unknown token "${token}"`)
    }
    return id
  })

  const embeddings = ids.map((id) => [...EMBEDDINGS[id]])
  const positionVectors = ids.map((_, pos) => positionVector(pos, positions))
  const input = addMatrices(embeddings, positionVectors)

  const heads = HEAD_WEIGHTS.map((spec) => runHead(input, spec))
  const concat = input.map((_, i) => [...heads[0].output[i], ...heads[1].output[i]])
  const projected = matMul(concat, WO)
  const residual = addMatrices(input, projected)
  const norm1 = layerNormRows(residual)

  const hidden = addBias(matMul(norm1, FFN_W1), FFN_B1).map((row) =>
    row.map((value) => Math.max(0, value)),
  )
  const ff = addBias(matMul(hidden, FFN_W2), FFN_B2)
  const residual2 = addMatrices(norm1, ff)
  const output = layerNormRows(residual2)

  const logits = matMul([output[output.length - 1]], W_LM)[0]

  return {
    ids,
    embeddings,
    positions: positionVectors,
    input,
    heads,
    concat,
    projected,
    residual,
    norm1,
    hidden,
    ff,
    residual2,
    output,
    logits,
  }
}

/**
 * Converts logits into next-token probabilities at a given temperature (0 gives greedy argmax).
 */
export function probabilities(logits: readonly number[], temperature: number): number[] {
  if (logits.length === 0) {
    throw new RangeError('logits must not be empty')
  }
  if (!logits.every(Number.isFinite)) {
    throw new RangeError('logits must all be finite numbers')
  }
  if (!Number.isFinite(temperature) || temperature < 0) {
    throw new RangeError(`temperature must be finite and >= 0, got ${temperature}`)
  }

  const maxLogit = Math.max(...logits)
  if (temperature === 0) {
    const maxCount = logits.reduce((count, value) => count + (value === maxLogit ? 1 : 0), 0)
    return logits.map((value) => (value === maxLogit ? 1 / maxCount : 0))
  }

  const exps = logits.map((value) => Math.exp((value - maxLogit) / temperature))
  const sumExp = exps.reduce((acc, value) => acc + value, 0)
  return exps.map((value) => value / sumExp)
}

/**
 * Takes one cross-entropy gradient step on the 6D output bias while keeping earlier layers fixed.
 */
export function trainBias(
  logits: readonly number[],
  target: number,
  rate: number,
): TrainBiasResult {
  if (logits.length === 0) {
    throw new RangeError('logits must not be empty')
  }
  if (!Number.isInteger(target) || target < 0 || target >= logits.length) {
    throw new RangeError(`target must be an integer in [0, ${logits.length - 1}], got ${target}`)
  }
  if (!Number.isFinite(rate) || rate < 0) {
    throw new RangeError(`rate must be finite and >= 0, got ${rate}`)
  }

  const before = probabilities(logits, 1)
  const lossBefore = -Math.log(Math.max(before[target], PROBABILITY_FLOOR))
  const gradient = before.map((prob, index) => prob - (index === target ? 1 : 0))
  const bias = gradient.map((grad) => clampNearZero(-rate * grad))
  const updatedLogits = logits.map((logit, index) => logit + bias[index])
  const after = probabilities(updatedLogits, 1)
  const lossAfter = -Math.log(Math.max(after[target], PROBABILITY_FLOOR))

  return {
    before,
    after,
    gradient,
    bias,
    lossBefore,
    lossAfter,
  }
}
