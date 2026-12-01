import { useMemo, useState } from 'react'
import type { LessonInfo } from '../registry'
import {
  buildExperiment,
  queries,
  defaultBudget,
  minBudget,
  maxBudget,
} from './lessonData'
import type { Phase } from './scene'
import { Workbench } from './Workbench'

export default function VectorLesson({ lesson }: { lesson: LessonInfo }) {
  const [query, setQuery] = useState(queries[0])
  const [budget, setBudget] = useState(defaultBudget)
  const [phase, setPhase] = useState<Phase>('encode')
  const run = useMemo(() => buildExperiment(query, budget), [query, budget])
  return (
    <Workbench
      lesson={lesson}
      run={run}
      initialPhase={phase}
      parameters={{
        queries,
        query,
        budget,
        min: minBudget,
        max: maxBudget,
        change: (q, b, p) => {
          setQuery(q)
          setBudget(b)
          setPhase(p)
        },
      }}
    />
  )
}
