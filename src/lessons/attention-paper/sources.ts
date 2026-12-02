import type { Source } from '../../knowledge/view'

export const citations = {
  postNorm: { href: 'https://arxiv.org/html/1706.03762#S3.SS1', label: ['Original Add & Norm · §3.1', '原论文 Add & Norm · §3.1'] },
  annotated: { href: 'https://nlp.seas.harvard.edu/annotated-transformer/#encoder-and-decoder-stacks', label: ['Harvard · SublayerConnection code', 'Harvard · SublayerConnection 源码'] },
  norm: { href: 'https://arxiv.org/abs/1607.06450', label: ['Ba et al. · Layer Normalization', 'Ba 等 · 层归一化论文'] },
  shortcut: { href: 'https://arxiv.org/abs/1512.03385', label: ['He et al. · Identity shortcuts, §3.1–3.2', '何恺明等 · 恒等捷径 §3.1–3.2'] },
  mask: { href: 'https://nlp.seas.harvard.edu/annotated-transformer/#decoder', label: ['Harvard · decoder mask code', 'Harvard · 解码器遮罩源码'] },
  transformer: { href: 'https://arxiv.org/html/1706.03762#S3.SS2', label: ['Vaswani et al. · Attention, §3.2', 'Vaswani 等 · 注意力 §3.2'] },
} satisfies Record<string, Source>
