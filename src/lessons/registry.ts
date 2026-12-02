import { lessons } from '../knowledge/generated/lessons'
import type { RegisteredLesson } from './definition'

export { lessons }
export type { RegisteredLesson, LessonInfo } from './definition'

export const catalogGroups = new Map<string, RegisteredLesson[]>()
for (const lesson of lessons) {
  const key = lesson.series?.id ?? lesson.id
  const group = catalogGroups.get(key)
  if (group) group.push(lesson)
  else catalogGroups.set(key, [lesson])
}
