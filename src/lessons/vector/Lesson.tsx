import { useMemo, useState } from 'react'
import { useLanguage } from '../../i18n/Language'
import type { LessonInfo } from '../registry'
import {
  buildExperiment,
  queriesFor,
  localizeQuery,
  defaultBudget,
  minBudget,
  maxBudget,
} from './lessonData'
import { Workbench } from './Workbench'

export default function VectorLesson({ lesson }: { lesson: LessonInfo }) {
  const { locale } = useLanguage()
  const [selection, setSelection] = useState(() => ({
    locale,
    run: buildExperiment(queriesFor(locale)[0], defaultBudget, locale),
  }))
  const run = useMemo(
    () =>
      selection.locale === locale
        ? selection.run
        : buildExperiment(
            localizeQuery(selection.run.query, locale),
            selection.run.visits,
            locale,
          ),
    [selection, locale],
  )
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
          setSelection({ locale, run: next })
          return next
        },
      }}
    />
  )
}
