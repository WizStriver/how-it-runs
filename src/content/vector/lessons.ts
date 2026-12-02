import { lazy } from 'react'
import type { RegisteredLesson } from '../../lessons/definition'

export const order = 10
export const lessons: RegisteredLesson[] = [
  {
    id: 'vector-search',
    copy: {
      en: {
        category: 'Databases',
        topic: 'Vector search',
        title: 'How does a vector database find similar items?',
        summary:
          'Follow a coffee query from words to coordinates, then watch the search find its three nearest neighbors.',
      },
      'zh-CN': {
        category: '数据库',
        topic: '向量检索',
        title: '向量数据库怎样找到相似内容？',
        summary:
          '跟随一条咖啡风味查询，看文字变成坐标，再观察数据库如何找到最相似的三条记录。',
      },
    },
    View: lazy(() => import('../../lessons/vector/Lesson')),
  },
]
