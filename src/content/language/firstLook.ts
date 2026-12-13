import type { FirstLook } from '../../knowledge/firstLook'

export const lessonLooks: Record<string, FirstLook> = {
  'before-transformer-examples': {
    prompt: ['Four cards start with “the cat”. Three end in “naps” and one in “runs”. Which ending wins the vote?', '四张卡片都以 the cat 开头。三张接 naps（打盹），一张接 runs（跑）。按票数选，哪个词赢？'],
    choices: [['runs', 'runs（跑）'], ['naps', 'naps（打盹）']],
    correct: 1,
    why: [
      'Each matching card gets one vote. Three of the four say “naps”. Add two “runs” cards and the vote is tied.',
      '每张开头相同的卡投一票，naps 拿到四票中的三票。再添两张接 runs 的卡，两边就各有三票。',
    ],
  },
  'before-transformer-coordinates': {
    prompt: ['Two closed toy boxes are labeled 5 and 9. Can the labels alone tell us which holds more toys?', '两只玩具箱的编号是 5 和 9。只看箱上的编号，能看出哪箱玩具更多吗？'],
    choices: [['We can’t tell', '看不出来'], ['Box 9', '9 号箱']],
    correct: 0,
    why: [
      'A number on the lid tells us where to look. To learn what is inside we open the box, just as we look up the numbers stored for a word.',
      '编号只帮你找到箱子。想知道里面有什么，要打开看。词的编号也只负责带你去读对应的那行数。',
    ],
  },
  'before-transformer-network': {
    prompt: ['Two lamps compete for one battery. Both get the same score. If we split the chance fairly, how much does each get?', '两盏灯争一块电池，得分一样。按相同的机会分配，每盏灯拿到电池的可能性是多少？'],
    choices: [['Half', '一半'], ['All of it', '百分之百']],
    correct: 0,
    why: [
      'There is one battery to give out. Equal scores split the whole chance in half. The two possible next words share one chance in the same way.',
      '电池只能给一盏灯。两盏灯平分全部机会，各占一半。下面两个候选词也要分完同一份机会。',
    ],
  },
  'before-transformer-learning': {
    prompt: ['A spelling game shows the correct word. Can it improve the next guess if it keeps all its guessing rules exactly the same?', '拼词游戏揭晓了答案。如果它把所有猜词规则原封不动地留着，下次猜同一道题时，猜对的机会会增加吗？'],
    choices: [['Yes', '会'], ['No', '不会']],
    correct: 1,
    why: [
      'Seeing the answer tells us how far off we were. The lesson changes one number in the rule and checks the chance again.',
      '答案让我们知道猜得有多偏。要改变下一次猜对的机会，还得把规则里的数调一调，再试一次。',
    ],
  },
  'before-transformer-recurrent': {
    prompt: ['Each turn you keep half your old coins and add the new ones. To finish with more, when should you get the bigger pile?', '每轮先把手里的硬币留一半，再收一堆新币。两堆一大一小，要想最后留得多，大堆该什么时候拿？'],
    choices: [['First', '先拿'], ['Last', '后拿']],
    correct: 1,
    why: [
      'Only the earlier pile gets cut in half. When a reader keeps just part of its last note, word order matters too.',
      '先拿的那堆还会减半，后拿的能全部留下。读词时如果只保留一部分旧记忆，换顺序也会改变结果。',
    ],
  },
  'before-transformer-translation': {
    prompt: ['A messenger keeps only the last word. Can the note “kite” tell you whether the order said “red kite” or “blue kite”?', '传话的人只记最后一个词。纸上只剩“风筝”，能分清原来要的是红风筝还是蓝风筝吗？'],
    choices: [['No', '不能'], ['Yes', '能']],
    correct: 0,
    why: [
      'Both orders leave the same note. When two sentences leave an identical final memory, a translator relying on that memory alone loses the difference.',
      '两种订单都留下“风筝”。如果两句话最终留下完全相同的记忆，只看这份记忆的翻译器也分不清它们。',
    ],
  },
  'before-transformer-alignment': {
    prompt: ['You kept every word of “two red kites” on separate cards. When someone asks how many, which card helps most?', '把“两只红风筝”拆成写着数量、颜色和物品的小卡。别人问有多少，哪张最有用？'],
    choices: [['two', '两只'], ['red', '红色']],
    correct: 0,
    why: [
      'Look back at the number card first. If the next question asks for the color, look elsewhere. A translator can shift its focus for every word it writes.',
      '先回看数量卡。下一次问颜色，就换一张。翻译器每写一个词，也能重新决定多看原句的哪一处。',
    ],
  },
  'transformer-tokens': {
    prompt: ['A word list gives “cat” the number 4. What should the second “cat” in “cat cat” get in the same list?', '词表给 cat 编了 4 号。用同一张词表读 cat cat，第二个 cat 应该用几号？'],
    choices: [['4 again', '还是 4 号'], ['5 next', '接着用 5 号']],
    correct: 0,
    why: [
      'We look up the same word twice. The word keeps its number even when it appears in two different places.',
      '两次都查同一个词，所以读到同一个编号。它在句子里出现了两次，分别站在两个位置。',
    ],
  },
  'transformer-embeddings': {
    prompt: ['“Dog chases cat” and “Cat chases dog” use the same words. What tells you who is running after whom?', '“狗追猫”和“猫追狗”用的是同样三个字。要分清是谁追谁，还得看什么？'],
    choices: [['The word count', '一共有几个字'], ['The order', '每个字排在哪里']],
    correct: 1,
    why: [
      'Swap the two names and the chase reverses. The model adds a clue about each place to the numbers it reads for each word.',
      '把猫和狗交换，追在后面的一方也换了。模型给每个词原有的那行数再添一份位置线索。',
    ],
  },
  'transformer-queries': {
    prompt: ['A clue gives two points for a red stripe and one for a blue dot. Each card has only one mark. Which card wins?', '找卡片时，红条纹算两分，蓝圆点算一分。两张卡各有一种图案，哪张得分更高？'],
    choices: [['Red stripe', '红条纹'], ['Blue dot', '蓝圆点']],
    correct: 0,
    why: [
      'The question sets what counts. A card supplies the marks. The model pairs each request with each clue and adds up the points.',
      '问题决定每个特征值几分，卡片提供特征。模型也把要求和线索一项项配对，再把分数加起来。',
    ],
  },
  'transformer-attention': {
    prompt: ['You cover the ending of a story and guess the next word. If a friend changes only the hidden ending, can your clues change?', '你盖住故事结尾，猜下一个词。朋友只改了盖住的部分，你眼前的线索会变吗？'],
    choices: [['They change', '会变'], ['They stay the same', '一样']],
    correct: 1,
    why: [
      'Covered words get no vote. The next-word model shares its attention among the words it can already see.',
      '被遮住的词分不到一票。猜下一个词时，模型把注意力全分给已经能看见的词。',
    ],
  },
  'transformer-block': {
    prompt: ['A page has a drawing and a clear sheet on top for corrections. If the sheet is blank, what can you still see?', '在画上盖一张透明纸，专门画修改的地方。如果透明纸上什么也没画，还看得见什么？'],
    choices: [['The drawing', '原来的画'], ['A blank page', '空白一片']],
    correct: 0,
    why: [
      'The old picture has its own path through. In the addition below, a zero correction leaves the incoming numbers intact before the next operation.',
      '原画仍能透过来。下面也有一条路把原来的数直接送到加法这一步。添上零，下一步就能接到原来的数。',
    ],
  },
  'transformer-generation': {
    prompt: ['A spinner has five equal spaces. Four say “cat” and one says “dog”. Can one spin land on “dog”?', '转盘分成五个一样大的格子，四格写猫，一格写狗。只转一次，有可能选到狗吗？'],
    choices: [['Never', '不可能'], ['Yes', '有可能']],
    correct: 1,
    why: [
      'One of the five spaces still belongs to “dog”. Drawing a word gives even a narrow strip a chance to win.',
      '五格里有一格属于狗。按机会抽词时，即使某个词只占一小段，也可能抽中。',
    ],
  },
  'transformer-learning': {
    prompt: ['Imagine the next word was “sat”. Which change would make the same answer less surprising next time?', '揭开答案，下一词是 sat。怎样改，才会让下次看到 sat 时没那么意外？'],
    choices: [['Give “sat” more chances', '让 sat 更容易被选中'], ['Give it fewer', '让 sat 更难被选中']],
    correct: 0,
    why: [
      'The true word had too little of the available chance. Training adjusts scores and then checks how much of the total now goes to that word.',
      '正确的词原本分到的机会太少。训练会调整分数，再检查这个词现在能分到多少机会。',
    ],
  },
  'transformer-architectures': {
    prompt: ['You have a whole letter to translate. Halfway through writing, can you look back at the end of the original?', '整封原信都摆在桌上。译文只写了一半，你能回看原信的结尾吗？'],
    choices: [['Only after finishing', '得等译完'], ['Yes, right now', '现在就能']],
    correct: 1,
    why: [
      'The original is already there, while the rest of the translation still has to be written. The two sides need different rules about which words are visible.',
      '原信已经写好，译文还要接着写。因此读原文和写译文时，允许看到的词会不一样。',
    ],
  },
}

export const firstLooks: Record<string, FirstLook> = {
  'lang-count': {
    prompt: ['A bag holds two red stars, one red dot and ten blue dots. If the card is red, how many possible cards remain?', '袋里有两张红星、一张红点、十张蓝点。已经知道抽到红色，还剩几张卡可能被抽到？'],
    choices: [['3', '3 张'], ['13', '13 张']],
    correct: 0,
    why: [
      'Set the blue cards aside. Two stars and one dot make three. A clue changes which cards belong in the count.',
      '先把蓝卡拿到一边。两颗星加一个点，留下三张。多知道一个条件，要数的范围也跟着变了。',
    ],
  },
  'lang-gate': {
    prompt: ['A game lets you lose points but never go below zero. You have 2 and lose 5. What does the board show?', '记分牌最低只能到零。现在有 2 分，扣 5 分后显示多少？'],
    choices: [['−3', '负 3 分'], ['0', '0 分']],
    correct: 1,
    why: [
      'The sum would be negative, so the display stops at zero. The gate below passes positive scores and cuts off negative ones.',
      '算出来是负数，记分牌停在零。下面这道门也只让正分通过，负分一律变成零。',
    ],
  },
  'lang-carry': {
    prompt: ['You save half of yesterday’s 4 beads, then get 2 new ones. How many are in the box now?', '昨天有 4 颗珠子，今天只留下昨天的一半，又收到 2 颗。盒里现在有几颗？'],
    choices: [['4', '4 颗'], ['6', '6 颗']],
    correct: 0,
    why: [
      'Keep 2, then add 2. The reader also mixes a faded memory with the newest word.',
      '旧珠子留下 2 颗，再加 2 颗。读词时也能把淡了一点的旧记忆和新词合在一起。',
    ],
  },
  'lang-feedback': {
    prompt: ['You guess “big” but the answer card says “red”. If your teacher always reads the correct word aloud, what do you hear next?', '你猜 big，答案卡写着 red。老师每次都念出正确的词，你接下来听到什么？'],
    choices: [['big', 'big'], ['red', 'red']],
    correct: 1,
    why: [
      'The teacher supplies the next clue. Left on its own, the model would have to continue from what it actually wrote.',
      '练习时老师把正确的词当成下一条线索。独立写句子时，模型得接着自己刚写的词往下写。',
    ],
  },
  'lang-sample': {
    prompt: ['A ribbon is red for the first two handspans and blue for the next three. Which color is three handspans from the start?', '彩带的前两格是红色，接着三格是蓝色。手指落在第三格，选中什么颜色？'],
    choices: [['Red', '红色'], ['Blue', '蓝色']],
    correct: 1,
    why: [
      'The first two spaces end before the third. A random draw works the same way. Find the piece that contains the mark.',
      '红色只占前两格，第三格已经是蓝色。抽词时也看随机落点属于哪一段。',
    ],
  },
  'lang-log-loss': {
    prompt: ['The right word had one chance in two. Now it has one in four. Did seeing it become more surprising?', '正确词原来两次里约有一次能猜中，现在四次里才有一次。看到它时会更意外吗？'],
    choices: [['More surprising', '更意外'], ['Less surprising', '更容易料到']],
    correct: 0,
    why: [
      'Halving its chance makes it harder to predict. This scoring rule adds the same penalty every time the chance halves.',
      '猜中的机会减半，答案就更难料到。这里的计分规则让机会每减半一次，都多扣同样多的分。',
    ],
  },
  'lang-shift': {
    prompt: ['You reveal “the cat” from “the cat naps”. Which word is the next answer to check?', '原句是 the cat naps。读到 the cat 时，下一个要核对的答案是哪一个词？'],
    choices: [['cat', 'cat'], ['naps', 'naps']],
    correct: 1,
    why: [
      'Read just past the last visible word. Moving the cover one place makes the answer to one round part of the next clue.',
      '答案就在露出的文字后面。把遮板右移一格，这一轮的答案就成了下一轮的线索。',
    ],
  },
  'lang-squash': {
    prompt: ['Two sponges get a spoonful of water. One is nearly full. Which can soak up more?', '给两块海绵各加一勺水。一块快吸满了，一块还很干。哪块更能吸进水？'],
    choices: [['The dry one', '干的那块'], ['The nearly full one', '快满的那块']],
    correct: 0,
    why: [
      'The full sponge has little room left. A number close to its upper limit can also respond very little to a bigger input.',
      '快满的海绵只剩一点空间。下面的输出也有上下限，靠近极限时，再加一点输入也很难看出改变。',
    ],
  },
}
