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
        summary: 'In English the color comes first in “red ink”. In French it comes last in “encre rouge”. How can a translator keep track of a word until it needs it?',
      },
      'zh-CN': {
        category: '深度学习', topic: paperEntry.short['zh-CN'],
        title: '读懂《Attention Is All You Need》',
        summary: '英语 red ink 先说“红”，法语 encre rouge 先说“墨水”。翻译器读到开头的颜色，怎么等写到最后才用上它？',
      },
    },
    View: lazy(() => import('../../lessons/attention-paper/Lesson')),
  },
]
