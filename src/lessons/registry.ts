import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import {
  courseName,
  outline,
  routeFor,
  type Bilingual,
} from './transformer/outline'
import {
  chapterNames,
  courseEntries,
  courseName as bookName,
  routeFor as bookRoute,
} from './nielsen/catalog'
import {
  outline as foundations,
  courseName as foundationsName,
  routeFor as foundationRoute,
} from './foundations/catalog'
import type { Locale } from '../i18n/locale'

export interface LessonInfo {
  id: string
  category: string
  topic: string
  title: string
  summary: string
}
export interface RegisteredLesson {
  series?: { id: string; name: Bilingual; description?: Bilingual }
  id: string
  copy: Record<Locale, Omit<LessonInfo, 'id'>>
  View: LazyExoticComponent<ComponentType<{ lesson: LessonInfo }>>
}
const TransformerView = lazy(() => import('./transformer/Lesson'))

const FoundationsView = lazy(() => import('./foundations/Lesson'))
const BookView = lazy(() => import('./nielsen/Lesson'))

const foundationSeries = {
  id: 'foundations', name: foundationsName,
  description: {
    en: 'New to deep learning? Start by counting words in four sentences.',
    'zh-CN': '第一次学深度学习？从四句话里的词频开始。',
  },
}
const transformerSeries = {
  id: 'transformer', name: courseName,
  description: {
    en: 'Know vectors and weights? Follow a small language model one token at a time.',
    'zh-CN': '了解向量和权重后，跟着一个小模型逐词计算。',
  },
}
const nielsenSeries = {
  id: 'nielsen', name: bookName,
  description: {
    en: 'Read Michael Nielsen’s book with experiments on training, gradients and convolution.',
    'zh-CN': '配合 Michael Nielsen 原书，用实验理解训练、梯度和卷积。',
  },
}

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
    View: lazy(() => import('./vector/Lesson')),
  },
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
      copy: { en: description('en'), 'zh-CN': description('zh-CN') },
      View: TransformerView,
    }
  }),
  {
    id: 'transformer-reading-path',
    series: transformerSeries,
    copy: {
      en: {
        category: 'Deep learning', topic: 'Paper reading path',
        title: 'From Seq2Seq to the Transformer',
        summary: 'Follow the same translation through Seq2Seq, Bahdanau attention and the Transformer. Carry what you learned from Nielsen into the paper, one question at a time.',
      },
      'zh-CN': {
        category: '深度学习', topic: '论文阅读路线',
        title: '从 Seq2Seq 读到 Transformer',
        summary: '用同一句翻译，对照 Seq2Seq、Bahdanau 注意力和 Transformer。带上从 Nielsen 学到的知识，一次解决一个读论文时会遇到的问题。',
      },
    },
    View: lazy(() => import('./reading/Lesson')),
  },
  {
    id: 'transformer-paper',
    series: transformerSeries,
    copy: {
      en: {
        category: 'Deep learning', topic: 'Original paper',
        title: 'Attention Is All You Need',
        summary: 'Follow one translated word through the 2017 Transformer. When a step is unfamiliar, take its question into a smaller experiment, then bring the result back.',
      },
      'zh-CN': {
        category: '深度学习', topic: '原论文研读',
        title: '读懂《Attention Is All You Need》',
        summary: '跟着一个译词走过 2017 年的 Transformer。遇到陌生的计算，就带着眼前的问题去做一个更小的实验，再拿结果回来解题。',
      },
    },
    View: lazy(() => import('./attention-paper/Lesson')),
  },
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
    return {
      id: bookRoute(unit.slug),
      series: nielsenSeries,
      copy: { en: copy(0), 'zh-CN': copy(1) },
      View: BookView,
    }
  }),
]

export const catalogGroups = new Map<string, RegisteredLesson[]>()
for (const lesson of lessons) {
  const key = lesson.series?.id ?? lesson.id
  const group = catalogGroups.get(key)
  if (group) group.push(lesson)
  else catalogGroups.set(key, [lesson])
}
