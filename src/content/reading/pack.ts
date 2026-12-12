import { readingEdges, readingId } from '../../lessons/reading/route'
import { alignmentPaperNodes } from '../../knowledge/alignment-papers'
import { seq2seqPaperNodes } from '../../knowledge/seq2seq-papers'
import { bidirectionalNode } from '../../knowledge/bidirectional'
import type { PackMetadata } from '../../knowledge/content'

import { withFirstLooks } from '../../knowledge/firstLook'
import { firstLooks } from './firstLook'

export const nodes = withFirstLooks([bidirectionalNode, ...seq2seqPaperNodes, ...alignmentPaperNodes], firstLooks)

export default {
  group: ['Before the Transformer', '读 Transformer 之前'],
  aliases: {
    'seq2seq-chain': ['Seq2Seq', 'EOS', '变长翻译', '条件概率链'],
    'lstm-memory': ['LSTM', '遗忘门', '输出门', 'cell state'],
    'bidir-annotations': ['BiRNN', '双向循环神经网络', '双向编码器'],
    'bahdanau-credit': ['Bahdanau', '加性注意力', '对齐训练', 'alignment without labels'],
    'luong-global': ['Luong', '点积打分', '全局注意力'],
  },
  questions: { [readingId]: readingEdges },
} satisfies PackMetadata
