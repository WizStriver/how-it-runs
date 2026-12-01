import type { Pair } from './types'

export const courseName = {
  en: 'Before the Transformer',
  'zh-CN': '读 Transformer 之前',
}
export const routeFor = (slug: string) => 'before-transformer-' + slug

interface Entry {
  slug: string
  short: Pair
  title: Pair
  intro: Pair
}
export const outline: Entry[] = [
  {
    slug: 'examples',
    short: ['Count examples', '从例子出发'],
    title: ['What might come after “the cat”?', '“the cat” 后面可能接什么词？'],
    intro: [
      'Cover the last word in a few short sentences. Counting the uncovered answers gives you a first language model.',
      '遮住几句短句的最后一个词。数一数答案出现了几次，就能做出第一个语言模型。',
    ],
  },
  {
    slug: 'coordinates',
    short: ['Words as numbers', '词的数字表示'],
    title: [
      'How can a word become a row of numbers?',
      '一个词怎样变成一行数？',
    ],
    intro: [
      'Give each word an address, look up two coordinates and multiply matching entries. This is enough to read a small matrix calculation.',
      '给每个词一个编号，按编号取出两个坐标，再把对应位置的数相乘。这样就能读懂一个小型矩阵运算。',
    ],
  },
  {
    slug: 'network',
    short: ['From scores to chances', '从分数到概率'],
    title: [
      'How can two numbers become a prediction?',
      '两个数怎样变成一次预测？',
    ],
    intro: [
      'Pass the coordinates through a little network. Follow each multiplication and see why the two answers together get exactly 100% of the probability.',
      '把两个坐标送进一个小网络，顺着乘法往前走，看看两个候选答案为什么正好分完 100% 的概率。',
    ],
  },
  {
    slug: 'learning',
    short: ['Learn from an error', '从错误中学习'],
    title: [
      'What changes after you reveal the answer?',
      '揭开正确答案后，模型到底改了哪里？',
    ],
    intro: [
      'Make a prediction, reveal the word that actually followed, then change one number. Measure whether the next prediction improves.',
      '先预测，再揭开真正出现的词，只改一个数字，量一量下一次预测有没有改善。',
    ],
  },
  {
    slug: 'recurrent',
    short: ['Remember word order', '记住词序'],
    title: [
      'How can a reader remember an earlier word?',
      '读到下一个词时，怎样记住上一个词？',
    ],
    intro: [
      'Read one word at a time. Change their order and follow the small memory carried from one step to the next.',
      '每次读一个词。调换词序，追踪从上一步传到下一步的那一点记忆。',
    ],
  },
  {
    slug: 'translation',
    short: ['Translate from memory', '凭记忆翻译'],
    title: [
      'Can one fixed-size message carry a whole sentence?',
      '一份长度固定的笔记，装得下整句话吗？',
    ],
    intro: [
      'Let one network read the source and another write a translation from its last state. Test which distinctions survive the handoff.',
      '让一个网络读原句，另一个网络凭最后留下的状态写译文。亲手检查交接时还分得清哪些信息。',
    ],
  },
  {
    slug: 'alignment',
    short: ['Look back at the source', '回看原句'],
    title: [
      'Which source word helps with the next translation choice?',
      '翻译到这一步，回看原句哪个词最有用？',
    ],
    intro: [
      'Keep a note at each source position. An early recurrent translator can blend those notes differently at each writing step.',
      '在原句的每个位置都留一份笔记。早期循环翻译模型每写一个词，都可以按新的比例取用这些笔记。',
    ],
  },
]
