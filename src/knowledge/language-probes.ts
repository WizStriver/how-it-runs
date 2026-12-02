import { outcomeAt } from './language-sampling'
import type { Frame } from '../lessons/attention-paper/types'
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
  section: 'P(y | x)',
  title: p('Which examples belong in the denominator?', '分母里应该算哪些样本？'),
  intro: p(
    'A basket has three red cards (two stars, one circle) and one blue star. The card you drew is red. How often is a red card a star?',
    '篮子里有三张红卡（两颗星、一个圆）和一张蓝色星卡。你抽到的是红卡，红卡里星星占多少？',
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
    const stars = [2, 1, 0][i],
      circles = [1, 0, 0][i],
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
            'The vertical bar in P(star | color) means “given”. Keep the subset matching the known color.',
            'P(星星 | 颜色) 中的竖线表示「已知」。先只保留符合已知颜色的卡。',
          ),
          row(p('Stars', '星卡'), String(stars)),
          row(p('Circles', '圆卡'), String(circles)),
        ),
        frame(
          p('Divide within the subset', '用子集里的总数作分母'),
          p(
            'The numerator counts matching stars. The denominator counts every matching card.',
            '分子数匹配的星卡，分母数所有匹配的卡。',
          ),
          row(p('Observed fraction', '观察份额'), rate),
        ),
        frame(
          p('Try reserving one count per shape', '试着给每种形状预留一次计数'),
          p(
            'Add-one smoothing is an assumption. It gives both outcomes some mass, including when the subset was empty.',
            '加一平滑是一项假设。两种结果都先分到一点份额，即使子集原本为空。',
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
  section: 'ReLU',
  title: p('When does a score pass a gate?', '一个分数什么时候能通过门？'),
  intro: p(
    'A tiny neuron adds two contributions and a bias. A gate called ReLU keeps a positive result and sends zero for negative inputs.',
    '一个小神经元加起两项贡献和一个偏置。名为 ReLU 的门保留正的结果，遇到负输入就传出零。',
  ),
  control: p('Starting bias', '起始偏置'),
  options: [literal(-2), literal(0), literal(1)],
  needs: [
    {
      id: 'affine',
      ask: p('Where did the number entering the gate come from?', '进入门的数是怎样算出来的？'),
      apply(i) {
        const b = [-2, 0, 1][i]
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
    const b = [-2, 0, 1][i],
      z = 1 + b,
      h = Math.max(0, z),
      changed = Math.max(0, z + 0.1)
    return {
      frames: [
        frame(
          p('Add the three contributions', '把三项贡献相加'),
          p(
            'The inputs stay fixed. Changing the bias shifts the total before it reaches the gate.',
            '输入固定不动，改变偏置会平移门之前的总和。',
          ),
          row(p('Before gate', '进门前'), '2 × 1 − 1 + (' + b + ') = ' + z),
        ),
        frame(
          p('Select the larger of zero and the total', '从零和总和中选较大的'),
          p(
            'A negative total becomes zero. A positive total passes unchanged.',
            '负总和变为零，正总和原样通过。',
          ),
          row(p('After gate', '出门后'), 'max(0, ' + z + ') = ' + h),
        ),
        frame(
          p('Nudge the input by one tenth', '把输入增大十分之一'),
          p(
            'Compare the two outputs. A small change inside the flat part cannot travel further on this path.',
            '比较两次输出。在平坦区内作小改动，变化传不到这条路径的下一步。',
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
  section: 'hₜ',
  title: p(
    'Why does reading the same two words backward change a memory?',
    '同样两个词倒过来读，记忆为何改变？',
  ),
  intro: p(
    'Give A the number 2 and B the number 4. Each new memory takes the next number plus half the old memory. Trace both words.',
    '给 A 赋值 2，给 B 赋值 4。每一步把当前数加上旧记忆的一半，算出新的记忆。依次读完两个词。',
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
    const [a, b] = i ? [4, 2] : [2, 4],
      h = b + a / 2
    return {
      frames: [
        frame(
          p('Start with an empty memory', '从空记忆开始'),
          p(
            'Both orders have the same plain sum, 6. The memory starts at zero before either word arrives.',
            '两种词序的普通和都是 6。读到第一个词前，记忆为零。',
          ),
          row(p('State at start', '初始状态'), '0'),
        ),
        frame(
          p('Read the first word', '读第一个词'),
          p(
            'Use the same rule at every position. The current word enters directly. The old memory carries weight 0.5.',
            '每格复用同一条规则。当下的词直接进入，旧记忆按 0.5 的权重带入。',
          ),
          row(p('First memory', '第一次记忆'), a + ' + 0.5 × 0 = ' + a),
        ),
        frame(
          p('Read the second word', '读第二个词'),
          p(
            'The first word has now passed through the carry weight. The last word enters at full strength. A recurrent network can further squash this sum with tanh.',
            '第一个词到此已经经过一次延续权重，最后一个词仍全量进入。循环神经网络还可以用 tanh 压缩这笔和。',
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
  section: 'yₜ₋₁',
  title: p('After a wrong word, who supplies the next input?', '猜错一个词后，下一步读谁给的词？'),
  intro: p(
    'A training record contains “red cat”. After a start symbol, a toy decoder guesses “big”. Decide which word it reads on the next step.',
    '一条训练记录写着 red cat。玩具解码器读入起始符后，猜出的却是 big。请判断它下一步读哪个词。',
  ),
  control: p('Source of the previous word', '上一词的来源'),
  options: [
    p('Training with the reference', '训练时喂参考词'),
    p('Generating from predictions', '生成时喂预测词'),
  ],
  needs: [],
  run(i) {
    const given = i ? 'big' : 'red'
    return {
      frames: [
        frame(
          p('Separate the record from the prediction', '分开放置记录与预测'),
          p(
            'The reference belongs to the training data. The guess comes from the model. Both name the first position.',
            '参考词来自训练数据，猜测来自模型。两者对应同一个首词位置。',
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
  section: 'P(next)',
  title: p('How does one random draw choose a word?', '一个随机数怎样选出一个词？'),
  intro: p(
    'Imagine a ruler from 0 to 1. Give three words adjacent strips with widths 0.2, 0.5 and 0.3. One uniform draw lands on exactly one strip.',
    '把 0 到 1 的尺子分给三个词，三段相邻的宽度分别是 0.2、0.5 和 0.3。均匀抽出的一个数只会落进其中一段。',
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
            [0.15, 0.2, 0.85][i] +
            ' with their cumulative ends.',
          '模型用 softmax 把词的分数换成概率。这里的三个概率是 0.2、0.5、0.3。把抽样点 ' +
            [0.15, 0.2, 0.85][i] +
            ' 与三个累积右端点比较。',
        )
      },
    },
  ],
  run(i) {
    const draw = [0.15, 0.2, 0.85][i],
      probs = [0.2, 0.5, 0.3],
      labels = ['A', 'B', 'C'],
      selected = outcomeAt(probs, draw)
    return {
      frames: [
        frame(
          p('Lay out the strips from left to right', '从左到右摆好区间'),
          p(
            'Add each width to the previous right boundary. The first boundary is zero.',
            '把每段宽度加在上一段的右端点上，第一段从零开始。',
          ),
          ...['[0, 0.2)', '[0.2, 0.7)', '[0.7, 1)'].map((interval, j) =>
            row(literal(labels[j]), interval, probs[j]),
          ),
        ),
        frame(
          p('Find the first right boundary past the draw', '找出第一个超过抽样点的右端点'),
          p(
            'Each interval includes its left edge. A draw exactly at 0.2 enters B. Longer intervals are hit more often across many draws.',
            '每段包含左端点，正好抽到 0.2 就选 B。反复均匀抽样，较长的区间会被命中得更频繁。',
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
  section: '−ln(p)',
  title: p(
    'Why does assigning the answer a low probability cost more?',
    '为什么给正确答案的概率越小，损失越大？',
  ),
  intro: p(
    'Suppose a known next word received probability p. A loss turns that probability into a training cost. Compare cases by counting how many times the probability halves.',
    '假设真实的下一个词得到概率 p。损失把这个概率换成训练代价。比较几个概率减半的情形。',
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
            'Choose the probability of the word the record actually contains. A probability of 1 means complete confidence in that word.',
            '只取记录中真实出现词的概率。概率为 1 表示模型把全部把握给了这个词。',
          ),
          row(p('Observed word probability', '真实词概率'), String(prob), prob),
        ),
        frame(
          p('Count halvings, then convert units', '数减半次数，再换单位'),
          p(
            'Starting at 1, each halving adds the same cost. With natural logarithms one halving costs ln(2), about 0.693. These units are called nats.',
            '从 1 开始，每减半一次都加同样的代价。用自然对数时，每减半一次代价为 ln(2)，约 0.693，这个单位叫 nat。',
          ),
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
  section: 'xₜ → yₜ',
  title: p(
    'Which word labels each prediction in a training sentence?',
    '训练句子里的哪个词给当前预测作答？',
  ),
  intro: p(
    'The record is “the cat naps”. Slide a cover one word at a time. At each position the model gets the visible prefix and the trainer keeps the next recorded word as the label.',
    '记录里写着 the cat naps。把遮挡逐词向右移动，每次把已揭开的前缀交给模型，紧随其后的记录词作为标签。',
  ),
  control: p('Last visible word', '最后一个可见词'),
  options: [literal('〈start〉'), literal('the'), literal('cat')],
  needs: [],
  run(i) {
    const words = ['the', 'cat', 'naps'],
      prefix = ['〈start〉', ...words.slice(0, i)].join(' ')
    return {
      frames: [
        frame(
          p('Reveal only the prefix', '只揭开前缀'),
          p(
            'The start symbol supplies an initial input before any real word is visible.',
            '起始符用于尚未读入正文词时的第一次输入。',
          ),
          row(p('Model input', '模型输入'), prefix),
        ),
        frame(
          p('Read the next recorded word', '读出记录中的下一词'),
          p(
            'Move one cell to the right in the record. That word is the answer used to measure this prediction. It can become input at the next training position.',
            '在记录中向右移动一格，该词是衡量当前预测的答案，也可在下一个训练位置成为输入。',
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
  section: 'tanh(z)',
  title: p('Why can a memory near its limit barely move?', '记忆接近边界时，为什么很难再推动它？'),
  intro: p(
    'Compare the same +0.1 nudge at three starting points. The recurrent reader uses tanh to store signed signals between −1 and 1.',
    '在三个不同起点都施加 +0.1 的微扰。循环读者用 tanh 存储 −1 到 1 之间带正负号的信号。',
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
        const z = [-2, 0, 2][i],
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
    const z = [-2, 0, 2][i],
      value = Math.tanh(z),
      after = Math.tanh(z + 0.1)
    return {
      frames: [
        frame(
          p('Store the signed signal', '存入带符号的信号'),
          p(
            'Compute the curved response as 2 × sigmoid(2z) − 1. A zero input gives zero; a large positive input approaches 1 and a large negative input approaches −1.',
            '用 2 × sigmoid(2z) − 1 算出曲线上的值。输入为零，输出为零；很大的正输入接近 1，很大的负输入接近 −1。',
          ),
          row(p('Sum z', '总和 z'), String(z)),
          row(p('Stored memory', '存下的记忆'), digits(value)),
        ),
        frame(
          p('Apply the same nudge', '施加同样的微扰'),
          p(
            'Read the old and new values. The curve is steep near zero and flat near either limit. Its local slope is 1 minus the square of the stored value.',
            '对照微扰前后的值。曲线在零附近较陡，在两侧边界附近较平。局部斜率等于 1 减去已存记忆的平方。',
          ),
          row(p('New memory', '新记忆'), digits(after)),
          row(p('Actual change', '实际变化'), digits(after - value)),
          row(p('Local slope', '局部斜率'), digits(1 - value ** 2), 1 - value ** 2),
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
