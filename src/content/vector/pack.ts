import { encoderInitializationNode } from '../../knowledge/encoderInitialization'
import { encoderNode } from '../../knowledge/encoder'
import { vectorNodes, vectorEdges } from '../../knowledge/vector'
import type { PackMetadata } from '../../knowledge/content'

import { withFirstLooks } from '../../knowledge/firstLook'
import { firstLooks } from './firstLook'

export const nodes = withFirstLooks([encoderNode, encoderInitializationNode, ...vectorNodes], firstLooks)

export default {
  group: ['Vector search', '向量检索'],
  aliases: {
    'encoder-to-index': [
      '向量从哪里来',
      '向量是怎么来的',
      '向量数据库里的向量是怎么来的',
      '向量怎么生成',
      'where do vectors come from',
      'how do documents become vectors',
    ],
    'encoder-initialization': [
      '初始坐标', '词向量初始值', '嵌入表初始化', 'initial coordinates', 'embedding initialization',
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
  },
  questions: vectorEdges,
  related: {
    'concept/vec-embed-learn': [{
      id: 'concept/bahdanau-credit',
      kind: 'analogy',
      bidirectional: true,
      reason: [
        'Compare what a training pair changes in a retrieval vector with what a target word changes in an alignment score. Which parameter moves after each loss?',
        '比较检索里的正负样本和翻译里的目标词。各自的损失会让哪个参数发生变化？',
      ],
    }],
  },
} satisfies PackMetadata
