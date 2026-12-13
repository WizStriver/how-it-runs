import { lazy } from 'react'
import type { RegisteredLesson } from '../../lessons/definition'

export const order = 10
export const lessons: RegisteredLesson[] = [
  {
    id: 'vector-search',
    catalogHint: {
      en: 'Find a coffee you like using a map and a ruler.',
      'zh-CN': '用一张地图、一把尺子，找一杯合口味的咖啡。',
    },
    copy: {
      en: {
        category: 'Databases',
        topic: 'Vector search',
        title: 'How does a vector database find similar items?',
        summary:
          'A café has twelve coffees. Describe a cup you like. Can we find the three closest matches without checking every bag?',
      },
      'zh-CN': {
        category: '数据库',
        topic: '向量检索',
        title: '向量数据库怎样找到相似内容？',
        summary:
          '咖啡店有十二款豆子。说说你想喝什么口味。能不能少看几袋，也找出最合口味的三款？',
      },
    },
    View: lazy(() => import('../../lessons/vector/Lesson')),
  },
]
