import { useState } from 'react'
import type { LessonInfo } from '../registry'
import {
  buildExperiment,
  queries,
  defaultBudget,
  minBudget,
  maxBudget,
} from './lessonData'
import { Workbench } from './Workbench'

export default function VectorLesson({ lesson }: { lesson: LessonInfo }) {
  const [run, setRun] = useState(() =>
    buildExperiment(queries[0], defaultBudget),
  )
  return (
    <Workbench
      lesson={lesson}
      run={run}
      parameters={{
        queries,
        query: run.query,
        budget: run.visits,
        min: minBudget,
        max: maxBudget,
        change(query, budget) {
          const next = buildExperiment(query, budget)
          setRun(next)
          return next
        },
      }}
    />
  )
}
