import { languageNodes, languageEdges } from '../../knowledge/language'
import type { PackMetadata } from '../../knowledge/content'

export const nodes = languageNodes

export default {
  group: ['Language models', '语言模型'],
  questions: languageEdges,
} satisfies PackMetadata
