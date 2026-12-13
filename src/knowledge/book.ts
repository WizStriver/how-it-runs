import { bookPrimitives } from './book-primitives'
import { bookPatterns } from './book-patterns'
import { bookOperators } from './book-operators'
import { bookOptimization } from './book-optimization'

import type { ConceptNode } from './model'

export const bookNodes: ConceptNode[] = [...bookPrimitives, ...bookPatterns, ...bookOptimization, ...bookOperators].map(node => ({
  ...node,
  view: {
    ...node.view,
    figure: async () => (await import('../lessons/nielsen/ConceptStrip')).bindStrip(node),
  },
}))
export { bookEdges } from '../lessons/nielsen/knowledge'
