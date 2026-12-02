import type { Locale } from '../../i18n/locale'

export type Bilingual = Record<Locale, string>
export const text = (en: string, zh: string): Bilingual => ({ en, 'zh-CN': zh })
export const courseName = text('Transformer, step by step', '从零理解 Transformer')

export const outline = [
  {
    slug: 'tokens', short: text('Tokens', '词元'),
    title: text('How does a sentence enter a model?', '一句话怎样进入模型？'),
    intro: text('Start with “the cat sat”. Hide the next word, split the sentence into pieces, and find each piece in a six-entry dictionary.', '从「the cat sat」（那只猫坐下了）开始。遮住下一个词，把输入切成小块，再到六项词表里找到每一块。'),
  },
  {
    slug: 'embeddings', short: text('Embeddings & order', '向量与顺序'),
    title: text('How does a word get a position?', '模型怎样知道一个词在哪里？'),
    intro: text('Look up four numbers for a token. Move it to another position and see which numbers change before attention begins.', '给一个词元查出四个数。把它移到另一个位置，看看注意力计算开始前，哪些数会改变。'),
  },
  {
    slug: 'queries', short: text('Queries, keys & values', '查询、键与值'),
    title: text('How does one token score another?', '一个词元怎样给另一个打分？'),
    intro: text('Follow one token as it issues a query. Multiply two pairs of numbers by hand to see where an attention score comes from.', '跟随一个词元发出查询。亲手算两次乘法，追踪注意力分数从哪里来。'),
  },
  {
    slug: 'attention', short: text('Causal attention', '因果注意力'),
    title: text('Which tokens can share information?', '哪些词元可以交换信息？'),
    intro: text('Read one row of the attention map. Block the future, turn the remaining scores into shares, and mix the values.', '读懂注意力图的一行。先挡住未来，再把其余分数变成份额，最后按份额混合各位置携带的信息。'),
  },
  {
    slug: 'block', short: text('Inside a block', '一个完整的层'),
    title: text('What does a whole Transformer block do?', '一个完整的 Transformer 层做了什么？'),
    intro: text('Follow two attention heads into one output. Track the original input through the shortcuts and the per-token network.', '跟着两个注意力头走到同一个输出。沿着两条捷径和一个小网络，追踪原来的输入怎样得到更新。'),
  },
  {
    slug: 'generation', short: text('Generation', '逐词生成'),
    title: text('How is the next token chosen?', '模型怎样选出下一个词元？'),
    intro: text('Give each vocabulary entry a score, turn scores into probabilities, and feed the chosen token back for another prediction.', '给词表里的每一项打分，把得分变成概率，再把选中的词元接回原句，计算下一轮预测。'),
  },
  {
    slug: 'learning', short: text('Learning from error', '从误差中学习'),
    title: text('How does a wrong prediction teach the model?', '一次预测怎样让模型学到东西？'),
    intro: text('Reveal the next token in a training example. Measure the surprise, adjust one group of parameters, and run the same example again.', '揭开训练样本里的下一个词元，算出模型有多意外，调整一组参数，再对同一条样本做一次预测。'),
  },
  {
    slug: 'architectures', short: text('Three architectures', '三种架构'),
    title: text('Why do Transformers come in different shapes?', '为什么 Transformer 有不同的架构？'),
    intro: text('Trace who may read which positions in an encoder, a causal decoder, and the original translation architecture.', '追踪编码器、因果解码器和最初的翻译架构各自允许读取哪些位置，再把前七篇的计算串起来。'),
  },
] as const

export type Topic = typeof outline[number]['slug']
export const routeFor = (slug: Topic) => 'transformer-' + slug

export const transformerSections = {
  core: { id: 'core', name: text('Core lessons', '核心课程') },
  paper: { id: 'paper', name: text('Paper readings', '论文研读') },
} as const

export const paperReadings = [
  {
    slug: 'reading-path',
    id: 'transformer-reading-path',
    short: text('Paper reading path', '论文阅读路线'),
  },
  {
    slug: 'paper',
    id: 'transformer-paper',
    short: text('Original paper', '原论文研读'),
  },
] as const

export const transformerSeriesCount = outline.length + paperReadings.length

export const transformerSeries = {
  id: 'transformer', name: courseName,
  description: {
    en: 'Know vectors and weights? Follow a small language model one token at a time.',
    'zh-CN': '了解向量和权重后，跟着一个小模型逐词计算。',
  },
}
