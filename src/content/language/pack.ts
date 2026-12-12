import { languageNodes, languageEdges } from '../../knowledge/language'
import type { PackMetadata } from '../../knowledge/content'

import { withFirstLooks } from '../../knowledge/firstLook'
import { firstLooks } from './firstLook'

export const nodes = withFirstLooks(languageNodes, firstLooks)

export default {
  group: ['Language models', '语言模型'],
  questions: languageEdges,
} satisfies PackMetadata
