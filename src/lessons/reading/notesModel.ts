// Classroom values only. Neither the next reference token nor the sentence length enters a score.
const signals: Record<string, number> = {
  I: 1, agree: -1, red: 1, ink: -1, cats: 1, sleep: -.5, here: -1,
  BOS: 0, je: 1, suis: -1, 'd’accord': .5, encre: -1, rouge: 1,
  les: -.5, chats: 1, dorment: -1, ici: .5,
}

function read(inputs: number[]) {
  let old = 0
  return inputs.map(x => old = Math.tanh(x + old / 2))
}

function blend(scores: number[], values: number[]) {
  const votes = scores.map(Math.exp)
  const total = votes.reduce((a, b) => a + b, 0)
  const weights = votes.map(x => x / total)
  const result = weights.reduce((s, w, i) => s + w * values[i], 0)
  return { votes, total, weights, result }
}

// One coordinate, identity projections. The target mask is implemented by passing only the prefix.
function selfAttention(x: number, inputs: number[]) {
  return blend(inputs.map(y => x * y), inputs)
}

export function noteTrace(stop: number, source: string[], prefix: string[]) {
  const words = stop === 0 ? source.slice().reverse() : source
  const inputs = words.map(word => signals[word])
  const forward = read(inputs)
  const backward = read(inputs.slice().reverse()).reverse()
  const encoded = inputs.map(x => selfAttention(x, inputs))
  const notes = inputs.map((_, i) => stop === 0 ? forward[i] :
    stop === 1 ? (forward[i] + backward[i]) / 2 : encoded[i].result)
  const visible = prefix.map(word => signals[word])
  let state = stop === 0 ? notes.at(-1)! : 0
  const turns = visible.map((previous, i) => {
    const old = state
    const target = selfAttention(previous, visible.slice(0, i + 1))
    const query = stop === 2 ? target.result : old
    const scores = notes.map(h => stop === 1 ? Math.tanh(query + h) : query * h)
    const mix = blend(scores, notes)
    state = stop === 0 ? Math.tanh(old / 2 + previous)
      : stop === 1 ? Math.tanh(old / 2 + previous + mix.result) : mix.result
    return { old, query, previous, target, scores, mix, state }
  })
  return { words, inputs, forward, backward, encoded, notes, visible, turn: turns.at(-1)! }
}
