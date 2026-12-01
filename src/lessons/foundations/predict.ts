// A closed teaching vocabulary with explicit, hand-set starting coordinates.
export const nouns = ['cat', 'dog', 'kitten']
export const endings = ['naps', 'runs']
export const embeddings = [
  [0.75, 0.25],
  [0.25, 0.75],
  [0.65, 0.35],
]
export const fmt = (x: number) => String(Number(x.toFixed(4)))
export function examples(noun: number, extra: number) {
  const samples = [
    ['naps', 'naps', 'naps', 'runs', ...Array<string>(extra).fill('runs')],
    ['naps', 'runs', 'runs', 'runs'],
    [],
  ][noun]
  return {
    samples,
    counts: endings.map((w) => samples.filter((s) => s === w).length),
  }
}
export function predict(word: number, weight: number, bias: number) {
  return predictRow(embeddings[word], weight, bias)
}
export function predictRow(
  [x, y]: readonly number[],
  weight: number,
  bias: number,
) {
  const sum = weight * x - y + bias
  const hidden = Math.max(0, sum)
  // Class 0 uses hidden as its score, class 1 uses its negative.
  const scores = [hidden, -hidden]
  const mass = scores.map((s) => Math.exp(s))
  const total = mass[0] + mass[1]
  return { x, y, sum, hidden, scores, mass, p: mass.map((m) => m / total) }
}
export function trainOne(
  word: number,
  weight: number,
  target: number,
  rate: number,
) {
  const before = predict(word, weight, 0)
  // ∂C/∂s = p − oneHot(target), and the two scores depend on h with slopes +1 and −1.
  const error = before.p.map((p, i) => p - Number(i === target))
  const readoutSlope = error[0] - error[1]
  const gateSlope = Number(before.sum > 0)
  const gradient = readoutSlope * gateSlope * before.x
  const nextWeight = weight - rate * gradient
  const after = predict(word, nextWeight, 0)
  // A separate experiment from the same starting point: keep w fixed and learn the selected row.
  const inputSlope = readoutSlope * gateSlope
  const rowAfter = [
    before.x - rate * inputSlope * weight,
    before.y + rate * inputSlope,
  ]
  const rowPrediction = predictRow(rowAfter, weight, 0)
  return {
    before,
    after,
    error,
    readoutSlope,
    gateSlope,
    gradient,
    rowAfter,
    rowPrediction,
    nextWeight,
    lossBefore: -Math.log(before.p[target]),
    lossAfter: -Math.log(after.p[target]),
  }
}
