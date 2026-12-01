import { lazy, type ComponentType, type LazyExoticComponent } from 'react'

export interface LessonInfo {
  id: string
  category: string
  topic: string
  title: string
  summary: string
}
interface RegisteredLesson extends LessonInfo {
  View: LazyExoticComponent<ComponentType<{ lesson: LessonInfo }>>
}

export const lessons: RegisteredLesson[] = [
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
