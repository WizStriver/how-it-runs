import type { ConceptNode, Pair } from './model'

/** A tiny prediction the reader can make before learning the technical vocabulary. */
export type FirstLook = {
  prompt: Pair
  choices: [Pair, Pair]
  correct: 0 | 1
  why: Pair
}

export function withFirstLooks(nodes: readonly ConceptNode[], examples: Record<string, FirstLook>) {
  return nodes.map(node => ({ ...node, firstLook: examples[node.id] }))
}
