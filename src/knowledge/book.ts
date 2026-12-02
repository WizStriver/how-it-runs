import { bookPrimitives } from './book-primitives'
import { bookPatterns } from './book-patterns'
import { bookOperators } from './book-operators'
import { bookOptimization } from './book-optimization'

export const bookNodes = [...bookPrimitives, ...bookPatterns, ...bookOptimization, ...bookOperators]
export { bookEdges } from '../lessons/nielsen/knowledge'
