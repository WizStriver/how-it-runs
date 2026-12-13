export const scan = (side: number, fn: (r: number, c: number) => number) =>
  Array.from({ length: side }, (_, r) =>
    Array.from({ length: side }, (_, c) => fn(r, c)),
  )

export function stroke(shape: number) {
  return scan(6, (r, c) =>
    Number(
      shape === 0
        ? c === 2
        : shape === 1
          ? r === 2
          : c === 2 || (r === 4 && c > 2),
    ),
  )
}
export const edges = [
  [
    [-1, 0, 1],
    [-1, 0, 1],
    [-1, 0, 1],
  ],
  [
    [-1, -1, -1],
    [0, 0, 0],
    [1, 1, 1],
  ],
]
export function convolve(image: number[][], kernel: number[][]) {
  return scan(image.length - kernel.length + 1, (r, c) =>
    kernel.reduce(
      (s, row, i) =>
        s + row.reduce((v, w, j) => v + w * image[r + i][c + j], 0),
      0,
    ),
  )
}
export function pooling(map: number[][]) {
  return scan(map.length / 2, (r, c) =>
    Math.max(
      map[2 * r][2 * c],
      map[2 * r][2 * c + 1],
      map[2 * r + 1][2 * c],
      map[2 * r + 1][2 * c + 1],
    ),
  )
}

// Two trainable 3×3 filters and a linear readout of eight pooled features.
export function convUpdate(shape: number, rate: number) {
  const image = stroke(shape),
    label = shape
  const filters = edges.map((kernel) =>
    kernel.map((row) => row.map((w) => w * 0.35)),
  )
  const readout = [
    Array.from({ length: 8 }, (_, i) => (i < 4 ? -0.12 : 0.18)),
    Array.from({ length: 8 }, (_, i) => (i < 4 ? 0.09 : -0.08)),
  ]
  const mapBias = [0.05, 0.05],
    bias = [0, 0]
  function evaluate() {
    const maps = filters.map((kernel, h) =>
      convolve(image, kernel).map((row) =>
        row.map((v) => Math.max(0, v + mapBias[h])),
      ),
    )
    const flat = maps.flatMap((map) => pooling(map).flat())
    const logits = readout.map((row, j) =>
      row.reduce((s, w, i) => s + w * flat[i], bias[j]),
    )
    const exp = logits.map((z) => Math.exp(z - Math.max(...logits))),
      sum = exp[0] + exp[1],
      probs = exp.map((v) => v / sum)
    return { maps, flat, logits, probs, loss: -Math.log(probs[label]) }
  }
  const before = evaluate()
  const errors = before.probs.map((p, i) => p - Number(i === label))
  const featureGrad = before.flat.map((_, i) =>
    errors.reduce((s, d, j) => s + d * readout[j][i], 0),
  )
  const winners = filters.map(() => [] as { grad: number; row: number; column: number }[])
  const kernelGrad = filters.map(() => scan(3, () => 0)),
    biasGrad = [0, 0]
  for (let h = 0; h < 2; h++) {
    for (let r = 0; r < 2; r++)
      for (let c = 0; c < 2; c++) {
        const candidates = [
          [2 * r, 2 * c],
          [2 * r, 2 * c + 1],
          [2 * r + 1, 2 * c],
          [2 * r + 1, 2 * c + 1],
        ]
        const peak = before.flat[4 * h + 2 * r + c]
        if (peak <= 0) continue
        const [y, x] = candidates.find(
          ([i, j]) => before.maps[h][i][j] === peak,
        )!
        const grad = featureGrad[4 * h + 2 * r + c]
        winners[h].push({ grad, row: y, column: x })
        biasGrad[h] += grad
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 3; j++)
            kernelGrad[h][i][j] += grad * image[y + i][x + j]
      }
  }
  for (let h = 0; h < 2; h++) {
    mapBias[h] -= rate * biasGrad[h]
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) filters[h][i][j] -= rate * kernelGrad[h][i][j]
    bias[h] -= rate * errors[h]
    for (let i = 0; i < 8; i++)
      readout[h][i] -= rate * errors[h] * before.flat[i]
  }
  return { before, after: evaluate(), kernelGrad, errors, winners, image }
}
