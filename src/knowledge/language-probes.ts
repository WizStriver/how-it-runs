import { cards, gateOffsets, carryInputs, guesses, chances, draws, sentence, squashStarts } from './language-data'
import { outcomeAt } from './language-sampling'
import type { Frame } from './model'
import type { Pair, PaperNode } from './types'

const p = (en: string, zh: string): Pair => [en, zh]
const digits = (x: number) => String(Number(x.toFixed(3)))
const literal = (v: number | string): Pair => [String(v), String(v)]
const row = (label: Pair, value: string, magnitude?: number) => ({ label, value, magnitude })
const frame = (title: Pair, detail: Pair, ...rows: Frame['rows']): Frame => ({
  title,
  detail,
  rows,
})

const conditional: PaperNode = {
  id: 'lang-count',
  view: { figure: () => import('../lessons/foundations/ProbeFigure').then(m => m.Deck) },
  section: 'P(y | x)',
  title: p('Which examples belong in the denominator?', '分母里应该算哪些样本？'),
  intro: p(
    'You draw a card and see only its red back. The deck has two red stars, one red circle and one blue star. Should the blue star count when you guess the shape?',
    '抽一张卡，只看到背面是红色。整副牌有两张红星、一张红圆、一张蓝星。猜这张卡的图案时，还要把蓝星算进去吗？',
  ),
  control: p('Color already known', '已知的颜色'),
  options: [p('Red', '红色'), p('Blue', '蓝色'), p('Green (unseen)', '绿色（未出现）')],
  needs: [
    {
      id: 'share',
      ask: p('After filtering, how do counts become a fraction?', '筛选之后，怎样把计数写成份额？'),
      apply(i) {
        return [
          p(
            'Two of three red cards are stars, so the red-only estimate is 2/3.',
            '三张红卡里有两张星卡，红色条件下的估计是 2/3。',
          ),
          p(
            'The only blue card is a star, so the observed fraction is 1/1.',
            '唯一一张蓝卡是星卡，观察份额是 1/1。',
          ),
          p(
            'There are zero green cards: 0/0 is undefined. With one extra count for each shape the estimate becomes 1/2.',
            '没有绿卡，0/0 无法定义。给两种形状各加一次计数，估计是 1/2。',
          ),
        ][i]
      },
    },
  ],
  run(i) {
    const subset = cards.filter(card => card.color === i)
    const stars = subset.filter(card => card.symbol === '★').length,
      circles = subset.length - stars,
      total = stars + circles
    const rate = total ? stars + '/' + total : '0/0'
    const smoothed = stars + 1 + '/' + (total + 2)
    const answers = [
      literal('2/3'),
      literal('1/1'),
      p('No observed fraction', '没有可估计的观察份额'),
    ]
    return {
      frames: [
        frame(
          p('Keep only cards of that color', '只留下该颜色的卡'),
          p(
            'Cover every card of another color. A blue star cannot be behind a red back. The bar in P(star ∣ color) means we already saw the color.',
            '把其他颜色的卡都盖住。背面已知是红色，就不可能抽到蓝星。P(星星 ∣ 颜色) 里的竖线表示右边的颜色已经知道了。',
          ),
          row(p('Stars', '星卡'), String(stars)),
          row(p('Circles', '圆卡'), String(circles)),
        ),
        frame(
          p('How many of those cards are stars?', '剩下的卡里星卡占多少？'),
          p(
            `Count ${stars} stars and ${circles} circles. That leaves ${total} cards. Divide the star count by that total. If there are no cards left, 0/0 tells us nothing.`,
            `剩下 ${stars} 张星卡、${circles} 张圆卡，共 ${total} 张。用星卡数除以总张数。要是一张都没剩下，0/0 就算不出比例。`,
          ),
          row(p('Observed fraction', '观察份额'), rate),
        ),
        frame(
          p('Try reserving one count per shape', '试着给每种形状预留一次计数'),
          p(
            `Pretend there was one extra star and one extra circle. Now ${stars} + 1 stars out of ${total} + 2 cards gives ${smoothed}. This guess is called add-one smoothing.`,
            `假想多一张星卡和一张圆卡。星卡数加 1，总数加 2，得到 ${smoothed}。这是人为约定的估法，叫加一平滑。`,
          ),
          row(p('Smoothed estimate', '平滑后的估计'), smoothed),
        ),
      ],
      question: p(
        'Before smoothing, what is the observed chance of a star among the matching cards?',
        '平滑之前，匹配的卡里星卡的观察份额是多少？',
      ),
      answers,
      correct: i,
      reason:
        i === 2
          ? p(
              'No green card entered the subset. Zero observations give no observed fraction.',
              '子集中没有绿卡，零次观察不能估计观察份额。',
            )
          : p(
              'Among ' + total + ' matching cards, ' + stars + ' have a star. Use ' + rate + '.',
              '匹配的 ' + total + ' 张卡里有 ' + stars + ' 张星卡，份额为 ' + rate + '。',
            ),
    }
  },
}

const gate: PaperNode = {
  id: 'lang-gate',
  view: { figure: () => import('../lessons/foundations/ProbeFigure').then(m => m.Gate) },
  section: 'ReLU',
  title: p('When does a score pass a gate?', '一个分数什么时候能通过门？'),
  intro: p(
    'A score display goes no lower than zero. Add a tenth of a point. When would the display stay exactly where it was?',
    '有块计分牌，最低只能显示 0。给分数加上 0.1 分，什么时候计分牌连动都不动？',
  ),
  control: p('Starting bias', '起始偏置'),
  options: [literal(-2), literal(0), literal(1)],
  needs: [
    {
      id: 'affine',
      ask: p('Where did the number entering the gate come from?', '进入门的数是怎样算出来的？'),
      apply(i) {
        const b = gateOffsets[i]
        return p(
          'Two weighted inputs give 2 × 1 − 1 = 1. Add the bias ' +
            b +
            ' to obtain ' +
            (1 + b) +
            '.',
          '两项加权输入给出 2 × 1 − 1 = 1。再加偏置 ' + b + '，得到 ' + (1 + b) + '。',
        )
      },
    },
  ],
  run(i) {
    const b = gateOffsets[i],
      z = 1 + b,
      h = Math.max(0, z),
      changed = Math.max(0, z + 0.1)
    return {
      frames: [
        frame(
          p('Add the three contributions', '把三项贡献相加'),
          p(
            `Two points for a hit, one point off for a miss. One of each gives 2 × 1 − 1 = 1. The starting score (${b}) is another number we can adjust, called the bias.`,
            `投中一次得 2 分，投失一次扣 1 分。各来一次就得 2 × 1 − 1 = 1 分。再加上可以调整的起始分 ${b}，这个起始分叫偏置。`,
          ),
          row(p('Before gate', '进门前'), '2 × 1 − 1 + (' + b + ') = ' + z),
        ),
        frame(
          p('Select the larger of zero and the total', '从零和总和中选较大的'),
          p(
            `The score is ${z}. The display shows ${h} because it keeps the larger of the score and zero. In a network this rule is called ReLU.`,
            `得分是 ${z}，计分牌显示 ${h}。它从得分和 0 中挑较大的一个。神经网络里把这条规则叫 ReLU。`,
          ),
          row(p('After gate', '出门后'), 'max(0, ' + z + ') = ' + h),
        ),
        frame(
          p('Nudge the input by one tenth', '把输入增大十分之一'),
          p(
            `Now the score is ${digits(z + 0.1)}. Check the display again. As long as both scores are below zero, even the next person reading the display cannot tell that anything changed.`,
            `现在得分变成 ${digits(z + 0.1)}。再看一眼计分牌。只要加分前后都在零以下，下一位读计分牌的人就看不出有变化。`,
          ),
          row(p('New output', '新输出'), digits(changed)),
          row(p('Output change', '输出变化'), digits(changed - h)),
        ),
      ],
      question: p('Before the nudge, what did the gate send?', '微调之前，门传出了多少？'),
      answers: [literal(0), literal(1), literal(2)],
      correct: i,
      reason: p(
        'The total was ' + z + '. Taking max(0, ' + z + ') sent ' + h + '.',
        '进门前总和为 ' + z + '，取 max(0, ' + z + ')，传出 ' + h + '。',
      ),
    }
  },
}

const carry: PaperNode = {
  id: 'lang-carry',
  view: { figure: () => import('../lessons/foundations/ProbeFigure').then(m => m.Carry) },
  section: 'hₜ',
  title: p(
    'Why does reading the same two words backward change a memory?',
    '同样两个词倒过来读，记忆为何改变？',
  ),
  intro: p(
    'A is worth 2 and B is worth 4. Both AB and BA add up to 6. Can a single number tell you which letter came last?',
    '给 A 记 2 分，给 B 记 4 分。AB 和 BA 相加都是 6 分。能不能只记一个数，就猜出最后读到哪个字母？',
  ),
  control: p('Reading order', '阅读顺序'),
  options: [literal('A → B'), literal('B → A')],
  needs: [
    {
      id: 'affine',
      ask: p(
        'How does multiplying the old memory by a weight change its contribution?',
        '把旧记忆乘以权重后，它贡献了多少？',
      ),
      apply(i) {
        const first = i ? 4 : 2
        return p(
          'At step two the previous memory ' +
            first +
            ' contributes 0.5 × ' +
            first +
            ' = ' +
            first / 2 +
            '.',
          '第二步时，旧记忆 ' + first + ' 贡献 0.5 × ' + first + ' = ' + first / 2 + '。',
        )
      },
    },
  ],
  run(i) {
    const [a, b] = carryInputs[i],
      h = b + a / 2
    return {
      frames: [
        frame(
          p('Start with an empty memory', '从空记忆开始'),
          p(
            'Start with 0 on a slip of paper. Each time a letter arrives, halve the score on the slip, then add all the points for the new letter.',
            '在纸条上记个 0。每读一个字母，就把纸上的分数减半，再加上新字母的全部分数。',
          ),
          row(p('State at start', '初始状态'), '0'),
        ),
        frame(
          p('Read the first word', '读第一个词'),
          p(
            `Half of 0 is 0, so the first letter gets to keep all ${a} points. Write ${a} on the slip and put the letter away.`,
            `0 的一半还是 0，所以第一个字母的 ${a} 分全部留下。把 ${a} 写在纸条上，收起这个字母。`,
          ),
          row(p('First memory', '第一次记忆'), a + ' + 0.5 × 0 = ' + a),
        ),
        frame(
          p('Read the second word', '读第二个词'),
          p(
            `Only ${a / 2} of the first ${a} points survive. The next ${b} enter in full. Swap the letters and see why the later one counts more. Reusing the updated slip is the key to recurrence.`,
            `原来的 ${a} 分只剩 ${a / 2} 分，刚来的 ${b} 分全部留下。交换字母就能看出越晚来的影响越大。反复读写这张纸条，就是循环网络记东西的办法。`,
          ),
          row(p('Final memory', '最终记忆'), b + ' + 0.5 × ' + a + ' = ' + h),
        ),
      ],
      question: p('What number remains after the second word?', '读完第二个词时留下哪个数？'),
      answers: [literal(5), literal(4)],
      correct: i,
      reason: p(
        'The old memory contributes ' + a / 2 + ' and the new word ' + b + ', giving ' + h + '.',
        '旧记忆贡献 ' + a / 2 + '，当前词贡献 ' + b + '，总计 ' + h + '。',
      ),
    }
  },
}

const feedback: PaperNode = {
  id: 'lang-feedback',
  view: { figure: () => import('../lessons/foundations/ProbeFigure').then(m => m.Feedback) },
  section: 'yₜ₋₁',
  title: p('After a wrong word, who supplies the next input?', '猜错一个词后，下一步读谁给的词？'),
  intro: p(
    'The answer sheet says “red cat”. You guessed “big” for the first word. When you try the second word, do you see “red” or “big”?',
    '答案纸上写着 red cat。你把第一个词猜成了 big。接着猜第二个词时，眼前该放 red 还是 big？',
  ),
  control: p('Source of the previous word', '上一词的来源'),
  options: [
    p('Training with the reference', '训练时喂参考词'),
    p('Generating from predictions', '生成时喂预测词'),
  ],
  needs: [],
  run(i) {
    const given = guesses[i]
    return {
      frames: [
        frame(
          p('Separate the record from the prediction', '分开放置记录与预测'),
          p(
            'Cover “cat”. After the start sign, the model says “big”. Compare it with the first word on the sheet, “red”. Now decide whose word to keep for the next try.',
            '遮住 cat。发出开始信号，模型说 big，对照答案纸的第一个词 red，发现猜错了。下一次猜词时该保留谁的词？',
          ),
          row(p('Reference', '参考词'), 'red'),
          row(p('Model guess', '模型猜测'), 'big'),
        ),
        frame(
          p('Prepare the next prefix', '准备下一步的前缀'),
          i
            ? p(
                'During generation the reference is unavailable. Append the guess “big”.',
                '生成时没有参考译文可用，把模型猜的 big 接上。',
              )
            : p(
                'With teacher forcing, append the observed first word “red”. The wrong guess remains useful for computing training loss.',
                '教学强制把观察到的首词 red 接上。模型猜错的结果仍可用来计算训练损失。',
              ),
          row(p('Next input', '下一步输入'), given),
        ),
      ],
      question: p(
        'Which previous word enters the second prediction?',
        '第二次预测时会读入哪个上一词？',
      ),
      answers: [literal('red'), literal('big')],
      correct: i,
      reason: i
        ? p(
            'At inference the model can feed back only its own “big”. A first mistake can change later steps.',
            '推断时模型只能喂回自己猜的 big，首词的错误可能改变后续步骤。',
          )
        : p(
            'Teacher forcing reads the reference “red”, so the first wrong guess does not replace this training input.',
            '教学强制读参考词 red。这次训练的后续输入仍然来自记录。',
          ),
    }
  },
}

const sample: PaperNode = {
  id: 'lang-sample',
  view: { figure: () => import('../lessons/foundations/ProbeFigure').then(m => m.Sample) },
  section: 'P(next)',
  title: p('How does one random draw choose a word?', '一个随机数怎样选出一个词？'),
  intro: p(
    'A, B and C have chances of 20%, 50% and 30%. Can you draw a word with a ruler? Try landing exactly on the line between A and B.',
    '三个词 A、B、C 的机会分别是 20%、50%、30%。怎么用一把尺子按这个比例抽词？试试正好点在 A 和 B 的分界线上。',
  ),
  control: p('Draw on the ruler', '尺上的抽样点'),
  options: [literal(0.15), literal(0.2), literal(0.85)],
  needs: [
    {
      id: 'probability',
      ask: p('Where can the three strip widths come from?', '三个区间的宽度可以从哪里来？'),
      apply(i) {
        return p(
          'A model converts word scores into probabilities with softmax. Here the three probabilities are 0.2, 0.5, 0.3. Compare the draw ' +
            draws[i] +
            ' with their cumulative ends.',
          '模型用 softmax 把词的分数换成概率。这里的三个概率是 0.2、0.5、0.3。把抽样点 ' +
            draws[i] +
            ' 与三个累积右端点比较。',
        )
      },
    },
  ],
  run(i) {
    const draw = draws[i],
      probs = chances,
      labels = ['A', 'B', 'C'],
      selected = outcomeAt(probs, draw)
    return {
      frames: [
        frame(
          p('Lay out the strips from left to right', '从左到右摆好区间'),
          p(
            'Mark off 0.2 for A. Start B there and add 0.5 to reach 0.7. The last 0.3 takes C to 1. A longer strip gets more hits if every part of the ruler is equally likely.',
            '先给 A 留 0.2 长。B 从这里开始，再往右 0.5，停在 0.7。余下的 0.3 给 C，正好到 1。尺子上各处被点中的机会均等，长段就更容易中。',
          ),
          ...['[0, 0.2)', '[0.2, 0.7)', '[0.7, 1)'].map((interval, j) =>
            row(literal(labels[j]), interval, probs[j]),
          ),
        ),
        frame(
          p('Find the first right boundary past the draw', '找出第一个超过抽样点的右端点'),
          p(
            `A square bracket includes the mark, a round one leaves it out. So 0.2 belongs to B alone. Find ${draw} on the ruler using the same rule.`,
            `方括号表示收下这个端点，圆括号表示让给下一段。所以 0.2 只归 B。照这个办法，找找 ${draw} 在哪一段。`,
          ),
          row(p('Draw', '抽样点'), String(draw)),
          row(p('Hit', '命中词'), labels[selected]),
        ),
      ],
      question: p('Which strip contains your draw?', '哪段区间包含这次的抽样点？'),
      answers: labels.map(literal),
      correct: selected,
      reason: p(
        'The draw ' + draw + ' falls in strip ' + labels[selected] + '.',
        '抽样点 ' + draw + ' 落在 ' + labels[selected] + ' 段。',
      ),
    }
  },
}

const loss: PaperNode = {
  id: 'lang-log-loss',
  view: { figure: () => import('../lessons/foundations/ProbeFigure').then(m => m.Loss) },
  section: '−ln(p)',
  title: p(
    'Why does assigning the answer a low probability cost more?',
    '为什么给正确答案的概率越小，损失越大？',
  ),
  intro: p(
    'You are guessing the next word. If you give the right answer half as much chance each time, how much more should each guess cost you?',
    '猜下一个词，给正确答案的机会从十成降到五成，再降到两成半。两次都减半，应该各多扣多少分？',
  ),
  control: p('Probability assigned to the observed word', '给真实词的概率'),
  options: [literal(1), literal(0.5), literal(0.25)],
  needs: [],
  run(i) {
    const prob = 2 ** -i,
      nats = -Math.log(prob)
    return {
      frames: [
        frame(
          p('Read the cell for the observed word', '读取真实词对应那一格'),
          p(
            `Suppose the answer was “cat”. Read just the chance given to “cat”. You picked ${prob}. Start at 1 and count how many halvings get you there.`,
            `假设答案是 cat，只看模型分给 cat 的机会。这次选的是 ${prob}。从 1 出发，要减半几次才能到这里？`,
          ),
          row(p('Observed word probability', '真实词概率'), String(prob), prob),
        ),
        frame(
          p('Count halvings, then convert units', '数减半次数，再换单位'),
          p(
            'We want the same penalty for each halving. The rule −ln(p) does this because −ln(p/2) = −ln(p) + ln(2). One step costs about 0.693 in units called nats.',
            '约定每减半一次都多扣同样的分数。用负对数 −ln(p) 就办得到，因为 −ln(p/2) = −ln(p) + ln(2)。每步多扣 ln(2)，约 0.693，单位叫 nat。',
          ),
          row(p('Any p above zero, e.g. 0.3', '正概率都适用，例如 0.3'), '−ln(0.3) ≈ ' + digits(-Math.log(.3))),
          row(p('Halvings', '减半次数'), String(i)),
          row(p('Loss in nats', '损失（nat）'), i + ' × ln(2) ≈ ' + digits(nats)),
        ),
      ],
      question: p(
        'For your probability, which loss in nats follows?',
        '按当前概率，损失约为多少 nat？',
      ),
      answers: [literal(0), literal(0.693), literal(1.386)],
      correct: i,
      reason: p(
        'The probability ' +
          prob +
          ' is 1 divided by 2 a total of ' +
          i +
          ' times. Its cost −ln(' +
          prob +
          ') is ' +
          digits(nats) +
          '.',
        '概率 ' +
          prob +
          ' 是 1 连续除以 2 共 ' +
          i +
          ' 次的结果，代价 −ln(' +
          prob +
          ') 约为 ' +
          digits(nats) +
          '。',
      ),
    }
  },
}

const shift: PaperNode = {
  id: 'lang-shift',
  view: { figure: () => import('../lessons/foundations/ProbeFigure').then(m => m.Window) },
  section: 'xₜ → yₜ',
  title: p(
    'Which word labels each prediction in a training sentence?',
    '训练句子里的哪个词给当前预测作答？',
  ),
  intro: p(
    'Cover “the cat naps” with a sheet of paper. Can one short sentence give you three different guessing games without letting you peek?',
    '拿纸遮住 the cat naps。这么短的一句话，怎样出三道猜词题，还不让猜的人偷看答案？',
  ),
  control: p('Last visible word', '最后一个可见词'),
  options: [literal('〈start〉'), literal('the'), literal('cat')],
  needs: [],
  run(i) {
    const words = sentence,
      prefix = ['〈start〉', ...words.slice(0, i)].join(' ')
    return {
      frames: [
        frame(
          p('Reveal only the prefix', '只揭开前缀'),
          p(
            `The first clue is a start sign. Slide the paper to show ${i} more words. These visible clues are the prefix. The word touching the hidden side of the edge is still a secret.`,
            `最开始只有一个起始符。把纸向右挪，露出 ${i} 个正文词。已露出的这一段叫前缀。紧贴纸边藏着的那个词现在还不能看。`,
          ),
          row(p('Model input', '模型输入'), prefix),
        ),
        frame(
          p('Read the next recorded word', '读出记录中的下一词'),
          p(
            `Lift the edge by one word. The answer for this turn is “${words[i]}”. The same word can be a clue on the next turn. This one-place shift pairs each clue with an answer.`,
            `掀开纸边一个词的宽度，这道题的答案是 ${words[i]}。它又能当下一题的提示。提示和答案始终错开一个词。`,
          ),
          row(p('Prefix → label', '前缀 → 标签'), prefix + ' → ' + words[i]),
        ),
      ],
      question: p('With this prefix, which word is the label?', '这段前缀对应的标签是哪个词？'),
      answers: words.map(literal),
      correct: i,
      reason: p(
        'The record places “' + words[i] + '” immediately after “' + prefix + '”.',
        '记录中紧跟在「' + prefix + '」后面的是 ' + words[i] + '。',
      ),
    }
  },
}

const squash: PaperNode = {
  id: 'lang-squash',
  view: { figure: () => import('../lessons/foundations/ProbeFigure').then(m => m.Squash) },
  section: 'tanh(z)',
  title: p('Why can a memory near its limit barely move?', '记忆接近边界时，为什么很难再推动它？'),
  intro: p(
    'A needle can move between −1 and 1. Give the dial the same small turn from three different starting positions. When does the needle barely move?',
    '指针只能在 −1 和 1 之间来回摆。分别从三个位置把旋钮往右拧同样一点，哪次指针几乎不动？',
  ),
  control: p('Sum before storing the memory', '存入记忆前的总和'),
  options: [-2, 0, 2].map(literal),
  needs: [
    {
      id: 'book-sigmoid',
      ask: p(
        'How can a smooth gate compress numbers into a limited range?',
        '怎样用平滑开关把数字压缩到有限范围内？',
      ),
      choiceFor: (i) => i,
      apply(i) {
        const z = squashStarts[i],
          gate = 1 / (1 + Math.exp(-2 * z))
        return p(
          'At 2z = ' +
            2 * z +
            ', sigmoid gives ' +
            digits(gate) +
            '. Stretch its 0-to-1 range to −1…1: 2 × ' +
            digits(gate) +
            ' − 1 ≈ ' +
            digits(Math.tanh(z)) +
            '.',
          '在 2z = ' +
            2 * z +
            ' 处，sigmoid 为 ' +
            digits(gate) +
            '。把 0 到 1 拉伸到 −1 至 1：2 × ' +
            digits(gate) +
            ' − 1 约为 ' +
            digits(Math.tanh(z)) +
            '。',
        )
      },
    },
  ],
  run(i) {
    const z = squashStarts[i],
      value = Math.tanh(z),
      after = Math.tanh(z + 0.1)
    return {
      frames: [
        frame(
          p('Store the signed signal', '存入带符号的信号'),
          p(
            'At the middle the needle reads 0. At either end it slows as it approaches −1 or 1. This response is called tanh. To calculate it, double the input, apply sigmoid, then double the result and subtract 1.',
            '指针在中间时读数为 0，越接近两头的 −1 或 1 就越慢。这条曲线叫 tanh。算时先把输入翻倍，送进 sigmoid，再把结果翻倍减 1。',
          ),
          row(p('Sum z', '总和 z'), String(z)),
          row(p('Stored memory', '存下的记忆'), '2 × sigmoid(' + 2 * z + ') − 1 ≈ ' + digits(value)),
        ),
        frame(
          p('Apply the same nudge', '施加同样的微扰'),
          p(
            `Turn the dial from ${z} to ${digits(z + 0.1)}. Subtract the old reading from the new one. To estimate the change for a tiny turn, multiply the turn by the local slope, 1 minus the old reading squared.`,
            `把旋钮从 ${z} 拧到 ${digits(z + 0.1)}。用新读数减去旧读数，就知道指针动了多少。转得很小时，还可以用转动量乘以当地的斜率来估算，斜率等于 1 减旧读数的平方。`,
          ),
          row(p('Before the turn', '拧动前'), 'tanh(' + z + ') ≈ ' + digits(value)),
          row(p('New memory', '新记忆'), 'tanh(' + digits(z + .1) + ') ≈ ' + digits(after)),
          row(p('Actual change', '实际变化'), digits(after - value)),
          row(p('Local slope', '局部斜率'), '1 − (' + digits(value) + ')² ≈ ' + digits(1 - value ** 2), 1 - value ** 2),
        ),
      ],
      question: p(
        'What memory did the original input store, before adding 0.1?',
        '在施加 0.1 微扰之前，原输入存入了多少？',
      ),
      answers: [-2, 0, 2].map((n) => literal(digits(Math.tanh(n)))),
      correct: i,
      reason: p(
        'Input ' +
          z +
          ' stores ' +
          digits(value) +
          '. After a +0.1 nudge the memory becomes ' +
          digits(after) +
          ', so its change is ' +
          digits(after - value) +
          '.',
        '输入 ' +
          z +
          ' 时存入 ' +
          digits(value) +
          '。再加 0.1 后变为 ' +
          digits(after) +
          '，改变量为 ' +
          digits(after - value) +
          '。',
      ),
    }
  },
}

export const languageNodes: PaperNode[] = [
  conditional,
  gate,
  carry,
  feedback,
  sample,
  loss,
  shift,
  squash,
]
