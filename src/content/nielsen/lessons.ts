import { lazy } from 'react'
import type { RegisteredLesson } from '../../lessons/definition'
import { chapterNames, courseEntries, courseName as bookName, routeFor as bookRoute } from '../../lessons/nielsen/catalog'

const BookView = lazy(() => import('../../lessons/nielsen/Lesson'))

const nielsenSeries = {
  id: 'nielsen', name: bookName,
  collapsibleSections: true,
  description: {
    en: 'Read Michael Nielsen’s book with experiments on training, gradients and convolution.',
    'zh-CN': '配合 Michael Nielsen 原书，用实验理解训练、梯度和卷积。',
  },
}

export const order = 50
export const lessons: RegisteredLesson[] = [
  ...courseEntries.map((unit): RegisteredLesson => {
    function copy(i: 0 | 1) {
      const chapter = unit.chapter === 7
        ? ['Appendix', '附录']
        : [`Chapter ${unit.chapter}`, `第 ${unit.chapter} 章`]
      return {
        category: i === 0 ? 'Deep learning' : '深度学习',
        topic: chapter[i] + ' · ' + chapterNames[unit.chapter - 1][i],
        title: unit.title[i],
        summary: unit.intro[i],
      }
    }
    const en = copy(0)
    const zh = copy(1)
    return {
      id: bookRoute(unit.slug),
      series: nielsenSeries,
      section: { id: 'chapter-' + unit.chapter, name: { en: en.topic, 'zh-CN': zh.topic } },
      copy: { en, 'zh-CN': zh },
      View: BookView,
    }
  }),
]
