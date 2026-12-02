import { lessons } from '../lessons/registry'
import {
  allNodes as paperNodes,
  chapters,
} from '../lessons/attention-paper/course'
import { alignmentPaperNodes } from './alignment-papers'
import { bidirectionalNode } from './bidirectional'
import { seq2seqPaperNodes } from './seq2seq-papers'
import { readingEdges, readingId } from '../lessons/reading/route'
import { encoderNode } from './encoder'
import { vectorNodes, vectorEdges } from './vector'
import { bookNodes, bookEdges } from './book'
import { languageNodes, languageEdges } from './language'
import type { GraphEntry, GraphEdge } from './graph'
import type { LessonEdges, Pair } from './types'

export const lessonEdges: LessonEdges = {
  [readingId]: readingEdges,
  ...vectorEdges,
  ...bookEdges,
  ...languageEdges,
}
const groups = [
  {
    nodes: paperNodes,
    name: ['Transformer paper', 'Transformer 原论文'] as Pair,
  },
  {
    nodes: [encoderNode, ...vectorNodes],
    name: ['Vector search', '向量检索'] as Pair,
  },
  {
    nodes: [bidirectionalNode, ...seq2seqPaperNodes, ...alignmentPaperNodes],
    name: ['Before the Transformer', '读 Transformer 之前'] as Pair,
  },
  { nodes: languageNodes, name: ['Language models', '语言模型'] as Pair },
  { nodes: bookNodes, name: ['Neural networks', '神经网络'] as Pair },
]
const aliases: Record<string, string[]> = {
  'seq2seq-chain': ['Seq2Seq', 'EOS', '变长翻译', '条件概率链'],
  'lstm-memory': ['LSTM', '遗忘门', '输出门', 'cell state'],
  'bidir-annotations': ['BiRNN', '双向循环神经网络', '双向编码器'],
  'bahdanau-credit': ['Bahdanau', '加性注意力', '对齐训练', 'alignment without labels'],
  'luong-global': ['Luong', '点积打分', '全局注意力'],
  'attention-mask-probe': ['因果遮罩', 'mask leakage', '未来词'],
  'encoder-to-index': [
    '向量从哪里来',
    '向量是怎么来的',
    '向量数据库里的向量是怎么来的',
    '向量怎么生成',
    'where do vectors come from',
    'how do documents become vectors',
  ],
  'vec-embed-learn': [
    '训练如何改变向量',
    '对比学习',
    'how are embeddings learned',
    'contrastive learning',
  ],
  'vec-doc-pooling': [
    '怎么把一段话变成向量',
    '句向量',
    '文档向量',
    'sentence embeddings',
    'document vectors',
    'pooling',
  ],
  'overlap-counts': [
    'precision and recall',
    '精确率和召回率',
    '查准率',
    '查全率',
  ],
}
export const concepts = new Map(
  groups.flatMap((group) => group.nodes.map((n) => [n.id, n] as const)),
)
export const graphEntries: GraphEntry[] = [
  ...lessons.map((lesson): GraphEntry => {
    const en = lesson.copy.en,
      zh = lesson.copy['zh-CN']
    const needs: GraphEdge[] =
      lesson.id === 'transformer-paper'
        ? chapters.map((ch) => ({
            id: 'concept/' + ch.id,
            ask: ch.name,
            relation: 'topic',
          }))
        : (lessonEdges[lesson.id] ?? []).map((edge) => ({
            id: 'concept/' + edge.id,
            ask: edge.ask,
          }))
    return {
      id: 'lesson/' + lesson.id,
      kind: 'lesson',
      title: [en.title, zh.title],
      summary: [en.summary, zh.summary],
      group: lesson.series
        ? [lesson.series.name.en, lesson.series.name['zh-CN']]
        : [en.category, zh.category],
      href: '#' + lesson.id,
      needs,
    }
  }),
  ...groups.flatMap((group) =>
    group.nodes.map(
      (n): GraphEntry => ({
        id: 'concept/' + n.id,
        title: n.title,
        summary: n.intro,
        group: group.name,
        kind: 'concept',
        aliases: aliases[n.id],
        href:
          group.nodes === paperNodes
            ? '#transformer-paper/' + n.id
            : '#concept/' + n.id,
        needs: n.needs.map((edge) => ({
          id: 'concept/' + edge.id,
          ask: edge.ask,
        })),
      }),
    ),
  ),
]
