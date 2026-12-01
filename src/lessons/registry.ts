import { lazy } from 'react'

export const lessons = [
  {
    id: 'vector-search',
    category: '数据库',
    topic: '向量检索',
    title: '向量数据库怎样找到相似内容？',
    summary:
      '跟随一条咖啡风味查询，看文字变成坐标，再观察数据库如何找到最相似的三条记录。',
    View: lazy(() => import('./vector/Lesson')),
  },
]
export type LessonInfo = (typeof lessons)[number]
