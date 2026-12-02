import type { Pair } from '../../knowledge/model'
import type { Source } from '../../knowledge/view'

const p = (en: string, zh: string): Pair => [en, zh]
export const papers = {
  seq: {
    name: 'Sutskever, Vinyals & Le',
    title: 'Sequence to Sequence Learning with Neural Networks',
    year: '2014',
    href: 'https://arxiv.org/pdf/1409.3215',
    section: p('Figure 1 · §2, Eq. 1', '图 1 · §2 式 1'),
  },
  bahdanau: {
    name: 'Bahdanau, Cho & Bengio',
    title: 'Neural Machine Translation by Jointly Learning to Align and Translate',
    year: '2014–15',
    href: 'https://arxiv.org/pdf/1409.0473',
    section: p('Figure 1 · §3.1–3.2', '图 1 · §3.1–3.2'),
  },
  luong: {
    name: 'Luong, Pham & Manning',
    title: 'Effective Approaches to Attention-based Neural Machine Translation',
    year: '2015',
    href: 'https://aclanthology.org/D15-1166/',
    section: p('§3.1 · Global Attention', '§3.1 · 全局注意力'),
  },
  luongScores: {
    name: 'Luong et al. · arXiv',
    title: 'Effective Approaches to Attention-based Neural Machine Translation',
    year: '2015',
    href: 'https://arxiv.org/pdf/1508.04025#page=3',
    section: p('§3.1 · Expanded concat formula', '§3.1 · concat 展开式'),
  },
  transformer: {
    name: 'Vaswani et al.',
    title: 'Attention Is All You Need',
    year: '2017',
    href: 'https://arxiv.org/html/1706.03762',
    section: p('Figure 1 · §3.1–3.5', '图 1 · §3.1–3.5'),
  },
  resnet: {
    name: 'He et al.',
    title: 'Deep Residual Learning for Image Recognition',
    year: '2015–16',
    href: 'https://arxiv.org/abs/1512.03385',
    section: p('§3.1–3.2 · Identity shortcut', '§3.1–3.2 · 恒等捷径'),
  },
  layerNorm: {
    name: 'Ba, Kiros & Hinton',
    title: 'Layer Normalization',
    year: '2016',
    href: 'https://arxiv.org/abs/1607.06450',
    section: p('§3 · Normalize one case', '§3 · 单个样本的归一化'),
  },
  annotated: {
    name: 'Harvard NLP',
    title: 'The Annotated Transformer',
    year: '2022',
    href: 'https://nlp.seas.harvard.edu/annotated-transformer/#encoder-and-decoder-stacks',
    section: p('Part 1 · SublayerConnection', '第一部分 · SublayerConnection'),
  },
  lstm: {
    name: 'Graves',
    title: 'Generating Sequences With Recurrent Neural Networks',
    year: '2013',
    href: 'https://arxiv.org/pdf/1308.0850',
    section: p('§2.1 · Cell and gates', '§2.1 · 记忆单元与门'),
  },
}

export function readingSources(...keys: (keyof typeof papers)[]): Source[] {
  return keys.map(key => {
    const paper = papers[key]
    return { href: paper.href, label: p(paper.name + ' · ' + paper.section[0], paper.name + ' · ' + paper.section[1]) }
  })
}
