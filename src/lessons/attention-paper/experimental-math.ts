export const scheduleSteps = [2000, 4000, 16000] as const

export function pathFrontier(choice: number, frameIndex: number) {
  const hops = [0, 1, choice === 0 ? 7 : 1][frameIndex]
  const reachable = choice === 0 ? hops + 1 : hops === 0 ? 1 : 8
  return { hops, reachable }
}

export function learningRate(step: number, width = 512, warmup = 4000) {
  return width ** -0.5 * Math.min(step ** -0.5, step * warmup ** -1.5)
}

export function adamSteps(gradients: number[], rate: number) {
  let first = 0
  let second = 0
  let weight = 0
  return gradients.map((gradient, i) => {
    first = 0.9 * first + 0.1 * gradient
    second = 0.98 * second + 0.02 * gradient ** 2
    const mean = first / (1 - 0.9 ** (i + 1))
    const square = second / (1 - 0.98 ** (i + 1))
    const delta = -rate * mean / (Math.sqrt(square) + 1e-9)
    weight += delta
    return { first, second, mean, square, delta, weight }
  })
}

function counts(tokens: string[], size: number) {
  const found = new Map<string, number>()
  for (let i = 0; i + size <= tokens.length; i++) {
    const key = tokens.slice(i, i + size).join(' ')
    found.set(key, (found.get(key) ?? 0) + 1)
  }
  return found
}

// One reference per candidate. Count within each sentence before adding to corpus totals.
export function corpusBleu(pairs: { candidate: string[]; reference: string[] }[]) {
  const matches = [0, 0, 0, 0]
  const totals = [0, 0, 0, 0]
  let candidateLength = 0
  let referenceLength = 0
  for (const { candidate, reference } of pairs) {
    candidateLength += candidate.length
    referenceLength += reference.length
    for (let n = 1; n <= 4; n++) {
      const expected = counts(reference, n)
      for (const [key, count] of counts(candidate, n)) {
        totals[n - 1] += count
        matches[n - 1] += Math.min(count, expected.get(key) ?? 0)
      }
    }
  }
  const bp = candidateLength === 0 ? 0 : Math.min(1, Math.exp(1 - referenceLength / candidateLength))
  const precisions = matches.map((m, i) => totals[i] ? m / totals[i] : 0)
  const score = precisions.includes(0) ? 0 :
    100 * bp * Math.exp(precisions.reduce((s, p) => s + Math.log(p), 0) / 4)
  return { matches, totals, precisions, bp, score, candidateLength, referenceLength }
}

const branches = [
  { prefix: 'he', chance: 0.6, next: [['runs', 0.51], ['rests', 0.49]] },
  { prefix: 'it', chance: 0.4, next: [['runs', 0.95], ['rests', 0.05]] },
] as const

export function beamTrace(width: number) {
  const kept = branches.slice(0, width)
  const expanded = kept.flatMap(({ prefix, chance, next }) =>
    next.map(([word, conditional]) => ({ text: prefix + ' ' + word, chance: chance * conditional })),
  ).sort((a, b) => b.chance - a.chance)
  return { kept, expanded, winner: expanded[0] }
}

export function spanScore(predicted: string[], gold: string[]) {
  const found = new Set(predicted)
  const reference = new Set(gold)
  const hits = [...found].filter(span => reference.has(span)).length
  return {
    hits,
    precision: found.size ? hits / found.size : 0,
    recall: reference.size ? hits / reference.size : 0,
    f1: found.size + reference.size ? 2 * hits / (found.size + reference.size) : 0,
  }
}
