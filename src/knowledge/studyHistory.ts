import type { Trail } from '../lessons/attention-paper/notebook'
import type { LiveQuestion, Pair } from './types'
import { flushLessonInputs } from './useLessonState'

export const studyChanged = 'knowledge-navigation'
export type Proof = { claim: Pair; answer: number | null }
export type StudyRecord = {
  version: 1
  origin: string
  question?: LiveQuestion
  trail: Trail
  proof?: Proof
}

export function storedStudy(origin: string): StudyRecord | undefined {
  const data = history.state?.knowledgeStudy
  return data?.version === 1 &&
    data.origin === origin &&
    Array.isArray(data.trail)
    ? data
    : undefined
}

export function recordStudy(
  origin: string,
  record: StudyRecord,
  method: 'pushState' | 'replaceState',
) {
  flushLessonInputs()
  const path = record.trail.map((v) => v.id).join('/')
  const url = '#' + origin + (path ? '?study=' + path : '')
  history[method]({ ...history.state, knowledgeStudy: record }, '', url)
  if (method === 'pushState') window.dispatchEvent(new Event(studyChanged))
}

export function sameProblem(a: LiveQuestion, b: LiveQuestion) {
  return (
    a.id === b.id &&
    a.ask[0] === b.ask[0] &&
    JSON.stringify(a.check) === JSON.stringify(b.check) &&
    a.choice === b.choice
  )
}
