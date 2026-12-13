import { lessons } from '../knowledge/generated/lessons'
import type { RegisteredLesson } from './definition'

export { lessons }
export type { RegisteredLesson, LessonInfo } from './definition'

function groupLessons(items: RegisteredLesson[], keyFor: (lesson: RegisteredLesson) => string | undefined) {
  const groups = new Map<string | undefined, RegisteredLesson[]>()
  for (const item of items) {
    const key = keyFor(item)
    const group = groups.get(key)
    if (group) group.push(item)
    else groups.set(key, [item])
  }
  return Array.from(groups.values())
}

export const catalogTopics = groupLessons(lessons, lesson =>
  lesson.series ? 'series/' + lesson.series.id : 'lesson/' + lesson.id,
).map(items => {
  const { id, series, copy } = items[0]
  let startIndex = 0
  return {
    id: series?.id ?? id,
    name: series?.name ?? { en: copy.en.topic, 'zh-CN': copy['zh-CN'].topic },
    description: series?.description ?? items[0].catalogHint,
    collapsibleSections: series?.collapsibleSections,
    count: items.length,
    sections: groupLessons(items, item => item.section?.id).map(lessons => {
      const section = { section: lessons[0].section, lessons, startIndex }
      startIndex += lessons.length
      return section
    }),
  }
})
