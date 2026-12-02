import { bookNodes, bookEdges } from '../../knowledge/book'
import type { PackMetadata } from '../../knowledge/content'

export const nodes = bookNodes

export default {
  group: ['Neural networks', '神经网络'],
  questions: bookEdges,
} satisfies PackMetadata
