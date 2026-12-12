import { probabilities } from '../transformer/model'

export type JourneyChoice = 0 | 1
export type JourneyProgress = { choice: JourneyChoice; frame: number }
export type Coordinates = readonly [number, number]

export const sourcePhrases = ['red ink', 'blue ink'] as const
export const adjectives = ['rouge', 'bleue'] as const
export const prefix = ['〈start〉', 'encre'] as const

export const colorInputs: readonly Coordinates[] = [[1, 1], [-1.2, 0.7]]
const ink: Coordinates = [0, 0.4]
export const targetInputs: readonly Coordinates[] = [[0, 0], [0, 2]]

// With identity projections, the same two coordinates can serve as key and value.
function attention(query: Coordinates, inputs: readonly Coordinates[], visible = inputs.length) {
  const scores = inputs.slice(0, visible).map(
    key => (query[0] * key[0] + query[1] * key[1]) / Math.SQRT2,
  )
  const weights = probabilities(scores, 1)
  const value: Coordinates = [
    weights.reduce((sum, weight, i) => sum + weight * inputs[i][0], 0),
    weights.reduce((sum, weight, i) => sum + weight * inputs[i][1], 0),
  ]
  return { scores, weights: [...weights, ...Array(inputs.length - visible).fill(0) as number[]], value }
}

export function maskedPrefixStates(inputs: readonly Coordinates[]) {
  return inputs.map((query, position) => attention(query, inputs, position + 1))
}

// Follow one adjective decision with a supplied target prefix. The full paper's
// projections, positional encoding, stacks, residuals and FFNs are explored separately.
export function traceJourney(choice: JourneyChoice) {
  const source = [sourcePhrases[choice].split(' ')[0], 'ink']
  const inputs = [colorInputs[choice], ink]
  const encoded = inputs.map(query => attention(query, inputs))
  const prefixStates = maskedPrefixStates(targetInputs)
  const decoder = prefixStates[prefixStates.length - 1]
  const cross = attention(decoder.value, encoded.map(row => row.value))
  const color = cross.value[0]
  const logits = [3 * color, -3 * color]
  const chances = probabilities(logits, 1)
  const winner = chances[0] >= chances[1] ? 0 : 1
  return { source, inputs, encoded, decoder, cross, logits, chances, winner, word: adjectives[winner] }
}
