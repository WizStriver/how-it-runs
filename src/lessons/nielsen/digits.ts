import { sigmoid } from './types'

// Three original 3×5 glyphs. Each row is a pixel scan, from left to right.
export const glyphs = ['111101101101111', '010110010010111', '111001010010010']
export const classes = ['0', '1', '7']
const images = glyphs.map((glyph) => [...glyph].map(Number))

export function pixelsFor(label: number, flip: number) {
  return images[label].map((v, i) => (i + 1 === flip ? 1 - v : v))
}

export function trainDigits(epochs: number, label: number, flip: number) {
  const hiddenCount = 6
  let seed = 179
  function weight() {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 4294967296 - 0.5
  }
  const matrix = (rows: number, cols: number) =>
    Array.from({ length: rows }, () => Array.from({ length: cols }, weight))
  const w = matrix(hiddenCount, 15),
    v = matrix(3, hiddenCount)
  const b = Array(hiddenCount).fill(0) as number[],
    c = [0, 0, 0]
  function layer(input: number[], weights: number[][], biases: number[]) {
    return weights.map((row, j) =>
      sigmoid(row.reduce((s, k, i) => s + k * input[i], biases[j])),
    )
  }
  function predict(x: number[]) {
    const hidden = layer(x, w, b)
    return { hidden, output: layer(hidden, v, c) }
  }
  const loss = () =>
    images.reduce(
      (sum, x, k) =>
        sum +
        predict(x).output.reduce(
          (s, a, j) => s + 0.5 * (a - Number(k === j)) ** 2,
          0,
        ),
      0,
    ) / 3
  const history = [loss()]
  for (let epoch = 0; epoch < epochs; epoch++) {
    for (const [k, x] of images.entries()) {
      const { hidden, output } = predict(x)
      const deltaOut = output.map((a, j) => (a - Number(k === j)) * a * (1 - a))
      const deltaHidden = hidden.map(
        (a, i) =>
          v.reduce((s, row, j) => s + row[i] * deltaOut[j], 0) * a * (1 - a),
      )
      for (let j = 0; j < 3; j++) {
        c[j] -= deltaOut[j]
        for (let i = 0; i < hiddenCount; i++) v[j][i] -= deltaOut[j] * hidden[i]
      }
      for (let i = 0; i < hiddenCount; i++) {
        b[i] -= deltaHidden[i]
        for (let p = 0; p < 15; p++) w[i][p] -= deltaHidden[i] * x[p]
      }
    }
    history.push(loss())
  }
  const cleanPixels = images[label].slice()
  const clean = predict(cleanPixels)
  const pixels = pixelsFor(label, flip)
  const probe = predict(pixels)
  return {
    pixels,
    cleanPixels,
    history,
    hidden: probe.hidden,
    output: probe.output,
    cleanHidden: clean.hidden,
    cleanOutput: clean.output,
  }
}
