type Triple = readonly [number, number, number]
const inputs: readonly Triple[] = [
  [2, 1, -1],
  [0, 2, -1],
  [2, 1, -1],
]
export const gains: Triple = [1, 2, 0.5]
export const offsets: Triple = [0, -0.5, 0.25]

export function normalizeRow(row: readonly number[], gamma: Triple = gains, beta: Triple = offsets) {
  const mean = row.reduce((sum, v) => sum + v, 0) / row.length
  const variance = row.reduce((sum, v) => sum + (v - mean) ** 2, 0) / row.length
  const divisor = Math.sqrt(variance + 1e-6)
  const standardized = row.map((v) => (v - mean) / divisor)
  return {
    mean,
    variance,
    divisor,
    standardized,
    result: standardized.map((v, j) => gamma[j] * v + beta[j]),
  }
}

// The same nonlinear update is used on both sides of the comparison.
function update(v: readonly number[], enabled: boolean) {
  if (!enabled) return [0, 0, 0]
  return [Math.max(0, v[1] + 1), Math.max(0, v[0] - 1), -v[2] / 2]
}

export function compareNormOrder(preset: number) {
  const input = inputs[preset],
    enabled = preset !== 2
  const postUpdate = update(input, enabled)
  const postSum = input.map((v, j) => v + postUpdate[j])
  const post = normalizeRow(postSum)
  const pre = normalizeRow(input)
  const preUpdate = update(pre.result, enabled)
  const preSum = input.map((v, j) => v + preUpdate[j])
  return { input, enabled, postUpdate, postSum, post, pre, preUpdate, preSum }
}
