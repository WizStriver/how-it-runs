import { lazy } from 'react'
import type { RegisteredLesson } from '../../lessons/definition'
import { outline as foundations, courseName as foundationsName, routeFor as foundationRoute } from '../../lessons/foundations/catalog'
import { outline, routeFor, transformerSections, transformerSeries } from '../../lessons/transformer/outline'
import type { Locale } from '../../i18n/locale'

const TransformerView = lazy(() => import('../../lessons/transformer/Lesson'))

const FoundationsView = lazy(() => import('../../lessons/foundations/Lesson'))

const foundationSeries = {
  id: 'foundations', name: foundationsName,
  description: {
    en: 'New to deep learning? Start by counting words in four sentences.',
    'zh-CN': '第一次学深度学习？从四句话里的词频开始。',
  },
}

export const order = 20
export const lessons: RegisteredLesson[] = [
  ...foundations.map((entry): RegisteredLesson => {
    function copy(i: 0 | 1) {
      return {
        category: i === 0 ? 'Deep learning foundations' : '深度学习基础',
        topic: entry.short[i],
        title: entry.title[i],
        summary: entry.intro[i],
      }
    }
    return {
      id: foundationRoute(entry.slug),
      series: foundationSeries,
      copy: { en: copy(0), 'zh-CN': copy(1) },
      View: FoundationsView,
    }
  }),
  ...outline.map((chapter): RegisteredLesson => {
    function description(locale: Locale) {
      return {
        category: locale === 'en' ? 'Deep learning' : '深度学习',
        topic: chapter.short[locale],
        title: chapter.title[locale],
        summary: chapter.intro[locale],
      }
    }
    return {
      id: routeFor(chapter.slug),
      series: transformerSeries,
      section: transformerSections.core,
      copy: { en: description('en'), 'zh-CN': description('zh-CN') },
      View: TransformerView,
    }
  }),
]
