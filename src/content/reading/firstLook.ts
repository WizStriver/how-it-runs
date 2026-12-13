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
    prompt: ['You turn a focus knob a little and the picture gets sharper. Can that help you choose which way to turn next?', '你把对焦旋钮往右拧了一点，照片清楚了些。没人告诉你该拧几格，这个变化能帮你决定下一步吗？'],
    choices: [['Yes, try that direction', '能，试着沿用这个方向'], ['No clue yet', '还没有线索']],
    correct: 0,
    why: [
      'You can see which move helped. In the translator we can trace how a better word score depends on the focus knob, even without a marked place to look.',
      '照片变清楚，说明刚才那一小步有用。翻译时也能从正确译词的得分往回追，算出注意力旋钮该怎么调，老师不用标出该看哪儿。',
    ],
  },
  'luong-global': {
    prompt: ['One judge rewards speed and another rewards accuracy. Must the same child win both contests?', '一位裁判比谁更快，另一位比谁更准。两次比赛的第一名一定是同一个孩子吗？'],
    choices: [['Yes', '一定是'], ['No', '不一定']],
    correct: 1,
    why: [
      'The fastest child can make more mistakes. Keep the word cards fixed and switch the three scoring rules. Does the same word stay on top?',
      '最快的孩子也可能出错更多。下面让词卡保持原样，只换三种打分规则，看看第一名是不是同一个词。',
    ],
  },
}
