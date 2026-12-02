// @Author: XieBaoBin

import { useMemo } from 'react'
import { useLanguage } from '../../i18n/Language'
import type { Locale } from '../../i18n/locale'
import { useLessonState } from '../../knowledge/useLessonState'
import type { LessonInfo } from '../registry'
import {
  buildExperiment,
  queriesFor,
  localizeQuery,
  defaultBudget,
  minBudget,
  maxBudget,
  tokenize,
} from './lessonData'
import { Workbench } from './Workbench'

type SavedVectorInputs = {
  query: string
  budget: number
  locale: Locale
}

export default function VectorLesson({ lesson }: { lesson: LessonInfo }) {
  const { locale } = useLanguage()
  const [saved, setSaved] = useLessonState<SavedVectorInputs>(
    'vector-inputs',
    () => ({
      query: queriesFor(locale)[0],
      budget: defaultBudget,
      locale,
    }),
  )
  const run = useMemo(() => {
    const candidate =
      saved.locale === locale ? saved.query : localizeQuery(saved.query, locale)
    const safeQuery = tokenize(candidate, locale).length
      ? candidate
      : queriesFor(locale)[0]
    return buildExperiment(safeQuery, saved.budget, locale)
  }, [saved, locale])
  return (
    <Workbench
      lesson={lesson}
      run={run}
      parameters={{
        queries: queriesFor(locale),
        query: run.query,
        budget: run.visits,
        min: minBudget,
        max: maxBudget,
        change(query, budget) {
          const next = buildExperiment(query, budget, locale)
          setSaved({ query: next.query, budget: next.visits, locale })
          return next
        },
      }}
    />
  )
}
