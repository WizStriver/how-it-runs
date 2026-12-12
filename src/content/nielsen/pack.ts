import { bookNodes, bookEdges } from '../../knowledge/book'
import type { PackMetadata } from '../../knowledge/content'

import { withFirstLooks } from '../../knowledge/firstLook'
import { firstLooks } from './firstLook'

export const nodes = withFirstLooks(bookNodes, firstLooks)

export default {
  group: ['Neural networks', '神经网络'],
  questions: bookEdges,
} satisfies PackMetadata
