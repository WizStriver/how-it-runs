import type { FirstLook } from '../../knowledge/firstLook'

export const lessonLooks: Record<string, FirstLook> = {
  'transformer-reading-path': {
    prompt: ['You must translate a long list. You forget the first color. Which would help you check it?', '翻译长长的清单时，你忘了第一件物品的颜色。手边哪种笔记更方便查？'],
    choices: [['Only the last word', '只写最后一个词'], ['A note for each word', '每个词都留一张便条']],
    correct: 1,
    why: [
      'A note for every word lets you return to one detail. Compare how the three translators store the original and read it back.',
      '每个词留一张，就能回头找那一个细节。试试下面三种翻译器，看它们怎样记下原句、再把需要的信息取出来。',
    ],
  },
}

export const firstLooks: Record<string, FirstLook> = {
  'bidir-annotations': {
    prompt: ['In “the apple was delicious”, which side of “apple” tells you it is food?', '读到“苹果很好吃”里的“苹果”，哪个方向能找到它是一种水果的线索？'],
    choices: [['Before it', '往前找'], ['After it', '往后找']],
    correct: 1,
    why: [
      '“Delicious” comes later. Reading the sentence from both ends lets a note about a word include clues from either side.',
      '“好吃”在后面。从两端各读一遍，一个词的笔记里就能同时带上前面和后面的线索。',
    ],
  },
  'seq2seq-chain': {
    prompt: ['A storyteller can add another word or ring a bell to finish. What keeps a short story from going on forever?', '讲故事时，每轮可以再添一个词，也可以按铃结束。短故事讲完了，该选什么？'],
    choices: [['Ring the bell', '按铃'], ['Keep adding words', '一直添词']],
    correct: 0,
    why: [
      'The bell is one of the possible next choices. A translator can choose a special end sign in just the same way.',
      '按铃本身就是下一步可以做的选择。翻译器也能像选词一样选一个结束符号。',
    ],
  },
  'lstm-memory': {
    prompt: ['Remember a door code while a friend reads out a phone number. What should you do with the code?', '先记住门锁密码，朋友又念了一串电话号码。还想开门，密码该怎么处理？'],
    choices: [['Replace it', '用电话号覆盖'], ['Keep it', '把它留下来']],
    correct: 1,
    why: [
      'Keep the old note and let the distraction pass. A memory cell can separately control what it keeps and what it writes.',
      '保留原来的便条，让干扰过去。下面的小记事本能分开控制旧内容留多少、新内容写多少。',
    ],
  },
  'bahdanau-credit': {
    prompt: ['A translator gets the color wrong. The teacher gives only the right translation. Did she also mark which source word to look at?', '翻译器写错了颜色，老师只交给它一份正确译文。老师还逐个标出了应该回看哪个原词吗？'],
    choices: [['No', '没有'], ['Yes', '标了']],
    correct: 0,
    why: [
      'The right word gives a way to check a guess. By tracing how the guess was made, we can also adjust where the translator looks.',
      '有了正确译词，就能检查猜得怎样。沿着猜词的过程往回追，也能调整翻译器下次往哪里看。',
    ],
  },
  'luong-global': {
    prompt: ['A clue could be anywhere on a page. If you check only the last line, could you miss it?', '线索可能藏在整页的任意一行。只读最后一行，有可能漏掉吗？'],
    choices: [['Yes', '有可能'], ['No', '不可能']],
    correct: 0,
    why: [
      'The first line could hold the answer. Here the translator compares what it has written with every position in the original.',
      '第一行就可能藏着答案。这里的翻译器每写一步，都拿当前的笔记和原句每一处比一比。',
    ],
  },
}
