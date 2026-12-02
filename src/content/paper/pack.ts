import { allNodes, chapters } from '../../lessons/attention-paper/course'
import type { PackMetadata } from '../../knowledge/content'

export const nodes = allNodes

export default {
  group: ['Transformer paper', 'Transformer 原论文'],
  aliases: {
    'attention-mask-probe': ['因果遮罩', 'mask leakage', '未来词'],
    'overlap-counts': [
      'precision and recall',
      '精确率和召回率',
      '查准率',
      '查全率',
    ],
  },
  notebook: 'transformer-paper',
  topics: { 'transformer-paper': chapters.map(ch => ({ id: ch.id, ask: ch.name })) },
} satisfies PackMetadata
