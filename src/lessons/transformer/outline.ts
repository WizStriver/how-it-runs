import type { Locale } from '../../i18n/locale'

export type Bilingual = Record<Locale, string>
export const text = (en: string, zh: string): Bilingual => ({ en, 'zh-CN': zh })
export const courseName = text('Transformer, step by step', '从零理解 Transformer')

export const outline = [
  {
    slug: 'tokens', short: text('Tokens', '词元'),
    title: text('How does a sentence enter a model?', '一句话怎样进入模型？'),
    intro: text('Cover the word after “the cat sat”. Before we guess, turn the three words we can see into three numbers we can look up again.', '把 the cat sat（那只猫坐下了）后面的词遮住。先试着给眼前的三个词各编一个号，再按号找回来。'),
  },
  {
    slug: 'embeddings', short: text('Embeddings & order', '向量与顺序'),
    title: text('How does a word get a position?', '模型怎样知道一个词在哪里？'),
    intro: text('Move cat from second place to first. Which numbers belong to the word, and which tell us where it sits?', '把 cat 从第二个位置移到第一个。哪些数跟着这个词走，哪些数跟着位置走？'),
  },
  {
    slug: 'queries', short: text('Queries, keys & values', '查询、键与值'),
    title: text('How does one token score another?', '一个词元怎样给另一个打分？'),
    intro: text('Pick two words. One asks a question and the other offers a clue. Follow two small multiplications to see how well they match.', '选两个词。一个提出问题，另一个提供线索。亲手做两次乘法，看看它们有多匹配。'),
  },
  {
    slug: 'attention', short: text('Causal attention', '因果注意力'),
    title: text('Which tokens can share information?', '哪些词元可以交换信息？'),
    intro: text('If you are guessing what comes after “the cat”, peeking at “sat” would give the answer away. Cover it, then split 100% of your attention among the words you can see.', '猜 the cat 后面的词时，偷看 sat 就知道答案了。先把它遮住，再把 100% 的注意力分给能看到的词。'),
  },
  {
    slug: 'block', short: text('Inside a block', '一个完整的层'),
    title: text('What does a whole Transformer block do?', '一个完整的 Transformer 层做了什么？'),
    intro: text('Two readers take notes on the same word. Keep the original word, bring their notes together and see what the next reader receives.', '两位读者各自给同一个词做笔记。保留原来的词，把两份笔记合起来加工，看看下一层会收到什么。'),
  },
  {
    slug: 'generation', short: text('Generation', '逐词生成'),
    title: text('How is the next token chosen?', '模型怎样选出下一个词元？'),
    intro: text('Divide a strip of paper among six words. Give likely words more space. If you point at random, could your finger land on a shorter piece?', '把一条纸带按概率分给六个词。每个词能分多长？在纸带上随机点一下，短的那段有机会被选中吗？'),
  },
  {
    slug: 'learning', short: text('Learning from error', '从误差中学习'),
    title: text('How does a wrong prediction teach the model?', '一次预测怎样让模型学到东西？'),
    intro: text('Hide one word and guess. Uncover the real ending, change six small numbers and check whether the same ending gets a better chance.', '遮住最后一个词，猜一次。揭开答案后改动六个数，再看同一个词被猜中的机会有没有变大。'),
  },
  {
    slug: 'architectures', short: text('Three architectures', '三种架构'),
    title: text('Why do Transformers come in different shapes?', '为什么 Transformer 有不同的架构？'),
    intro: text('When you translate, you can see the whole original sentence. How much of the translation can you see before you write the next word?', '翻译时可以看完整句原文。动笔写下一个译词之前，你能看到多少译文？沿着连线试一试。'),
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
    en: 'Can a translator remember a color until it needs it? Follow one word from the input to the answer.',
    'zh-CN': '翻译时，怎样把颜色记到最后？跟着一个词，从输入走到答案。',
  },
}
