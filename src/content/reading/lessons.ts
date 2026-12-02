import { lazy } from 'react'
import type { RegisteredLesson } from '../../lessons/definition'
import { paperReadings, transformerSections, transformerSeries } from '../../lessons/transformer/outline'

const readingEntry = paperReadings[0]

export const order = 30
export const lessons: RegisteredLesson[] = [
  {
    id: readingEntry.id,
    series: transformerSeries,
    section: transformerSections.paper,
    copy: {
      en: {
        category: 'Deep learning', topic: readingEntry.short.en,
        title: 'From Seq2Seq to the Transformer',
        summary: 'Follow the same translation through Seq2Seq, Bahdanau attention and the Transformer. Carry what you learned from Nielsen into the paper, one question at a time.',
      },
      'zh-CN': {
        category: '深度学习', topic: readingEntry.short['zh-CN'],
        title: '从 Seq2Seq 读到 Transformer',
        summary: '用同一句翻译，对照 Seq2Seq、Bahdanau 注意力和 Transformer。带上从 Nielsen 学到的知识，一次解决一个读论文时会遇到的问题。',
      },
    },
    View: lazy(() => import('../../lessons/reading/Lesson')),
  },
]
