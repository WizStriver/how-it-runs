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
      'Imagine you have four sentence cards. Three end in naps and one ends in runs. What would you guess on the next card?',
      '拿出四张写着 the cat 的卡片。三张接 naps（打盹），一张接 runs（奔跑）。再来一张，你会猜哪个词？',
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
      'You have seen cat but never kitten. Can a table of two numbers per word give them similar scores? Compare both with dog.',
      '见过 cat（猫），却没见过 kitten（小猫）。怎样给它们相近的分数？试着给每个词配两个数，再和 dog（狗）比一比。',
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
      'A cat might nap or run. Use its two numbers to divide a 100% chance between those endings. Can you make them tie?',
      '猫可能去打盹，也可能跑起来。拿它的两个数，把 100% 的机会分给两种结尾。能让两边打平吗？',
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
      'The cat ran, but the model was leaning toward a nap. Turn one dial, repeat the guess, then try the same dial with kitten.',
      '这次猫跑了，模型却更看好它去打盹。只调一个数，再猜一次。然后换成小猫，看看它的结果会不会也变。',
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
      'Dog bites cat. Cat bites dog. Count the words in each, then try reading them in order while keeping just two numbers.',
      '狗咬猫，猫咬狗。两句用的词一样，意思却反过来了。每次只记两个数，按顺序读能分清谁咬谁吗？',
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
      'Read “big red cat”, put the paper away and pass on just two numbers. Can a second reader recover the first word? Try adding “slept”.',
      '读完 big red cat（大红猫）就把原文收起来，只递给同伴两个数。它能想起第一个词吗？再加上 slept（睡了）试试。',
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
      'French puts “black” last in “le chat noir”. English needs it second in “the black cat”. How can a reader find it out of order?',
      '法语 le chat noir 里，表示黑色的 noir 排最后。英语 the black cat 却要第二个写 black。怎样跳到原文末尾找它？',
    ],
  },
]
