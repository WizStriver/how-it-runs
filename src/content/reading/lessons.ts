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
        summary: '“I agree” takes two words in English and three in French. How does a translator know when to stop? Pause on a word and switch papers to see which clues each translator can still use.',
      },
      'zh-CN': {
        category: '深度学习', topic: readingEntry.short['zh-CN'],
        title: '从 Seq2Seq 读到 Transformer',
        summary: '“我同意”用英语说是两个词 I agree，用法语说却要三个词 je suis d’accord。翻译器怎么知道何时停笔？停在一个词上切换论文，看看三种翻译器各自能回看哪些线索。',
      },
    },
    View: lazy(() => import('../../lessons/reading/Lesson')),
  },
]
