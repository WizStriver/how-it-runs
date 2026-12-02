import { lazy } from 'react'
import type { RegisteredLesson } from '../../lessons/definition'
import { paperReadings, transformerSections, transformerSeries } from '../../lessons/transformer/outline'

const paperEntry = paperReadings[1]

export const order = 40
export const lessons: RegisteredLesson[] = [
  {
    id: paperEntry.id,
    series: transformerSeries,
    section: transformerSections.paper,
    copy: {
      en: {
        category: 'Deep learning', topic: paperEntry.short.en,
        title: 'Attention Is All You Need',
        summary: 'Follow one translated word through the 2017 Transformer. When a step is unfamiliar, take its question into a smaller experiment, then bring the result back.',
      },
      'zh-CN': {
        category: '深度学习', topic: paperEntry.short['zh-CN'],
        title: '读懂《Attention Is All You Need》',
        summary: '跟着一个译词走过 2017 年的 Transformer。遇到陌生的计算，就带着眼前的问题去做一个更小的实验，再拿结果回来解题。',
      },
    },
    View: lazy(() => import('../../lessons/attention-paper/Lesson')),
  },
]
