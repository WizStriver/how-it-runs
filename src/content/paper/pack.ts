import { allNodes, chapters } from '../../lessons/attention-paper/course'
import type { PackMetadata } from '../../knowledge/content'

export const nodes = allNodes

export default {
  group: ['Transformer paper', 'Transformer 原论文'],
  aliases: {
    architecture: ['encoder decoder', '编码器', '解码器', 'Figure 1'],
    'self-attention': ['self-attention', 'scaled dot product', '自注意力', '缩放点积'],
    'causal-attention': ['masked self-attention', '因果掩码', '遮挡'],
    'cross-attention': ['cross-attention', '交叉注意力', '跨注意力'],
    scaling: ['attention scaling', '缩放', 'sqrt d_k'],
    'multi-head': ['multi-head attention', '多头注意力', '输出投影'],
    'positional-encoding': ['sinusoidal positional encoding', '正弦位置编码', '余弦'],
    'ffn-postnorm': ['feed-forward network', 'FFN', 'Post-Norm', '逐词前馈网络', '后归一化'],
    'weight-tying': ['weight tying', 'shared embeddings', '共享权重', '词嵌入共享矩阵'],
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
