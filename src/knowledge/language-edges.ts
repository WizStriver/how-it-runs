import { foundationQuestionSets } from '../lessons/foundations/questions'
import { routeFor as foundationRoute } from '../lessons/foundations/catalog'
import { transformerQuestionSets } from '../lessons/transformer/questions'
import { routeFor as transformerRoute, type Topic } from '../lessons/transformer/outline'
import type { LessonEdges } from './types'

export const languageEdges: LessonEdges = Object.fromEntries([
  ...Object.entries(foundationQuestionSets).map(([slug, set]) => [
    foundationRoute(slug),
    set.edges,
  ]),
  ...Object.entries(transformerQuestionSets).map(([slug, set]) => [
    transformerRoute(slug as Topic),
    set.edges,
  ]),
])
