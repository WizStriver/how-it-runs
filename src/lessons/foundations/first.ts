import {
  embeddings,
  endings,
  examples,
  fmt,
  nouns,
  predict,
  trainOne,
} from './predict'
import type { Experiment, Knob } from './types'

const nounControl: Knob = {
  label: ['Word after “the”', 'the 后面的词'],
  min: 0,
  max: 2,
  step: 1,
  initial: 0,
  options: nouns.map((w) => [w, w]),
}
const weightControl: Knob = {
  label: ['Weight on the first coordinate', '第一个坐标的权重'],
  min: -1,
  max: 3,
  step: 0.25,
  initial: 1,
}
export const basics: Record<string, Experiment> = {
  examples: {
    controls: [
      nounControl,
      {
        label: ['Extra “the cat runs” examples', '新增 “the cat runs” 样本数'],
        min: 0,
        max: 4,
        step: 1,
        initial: 0,
      },
    ],
    frames: ([noun, extra], t, inspected = {}) => {
      const raw = inspected[2] ?? 0
      const adjusted = inspected[3] ?? 0
      const { samples, counts } = examples(noun, extra),
        total = samples.length,
        prefix = 'the ' + nouns[noun]
      const chance = counts.map((c) => (total ? c / total : 0))
      const smooth = counts.map((c) => (c + 1) / (total + 2))
      const fraction = (i: number) =>
        total ? fmt(100 * chance[i]) + '%' : t('No estimate', '无法估计')
      return [
        {
          title: t('Hide the ending', '遮住句尾'),
          body: t(
            `Cover the last word of “${prefix} …”. Which ending would you try first? The cards below show all the examples that begin the same way. You can change the noun and see which cards still count.`,
            `遮住「${prefix} …」的最后一个词，你会先猜什么？下方列出的卡片都以这几个词开头。换个名词，看看还剩哪些卡片可以参考。`,
          ),
          formula: prefix + ' → ?',
          figure: {
            kind: 'table',
            head: [t('Input', '输入'), t('Ending', '结尾')],
            rows: samples.map((w) => [prefix, w]),
            highlight: Math.min(samples.length - 1, inspected[0] ?? 0),
          },
          sampleView: {
            prefix,
            label: t('Matching training sentences', '匹配的训练句子'),
            empty: t(
              'This prefix has no examples. Try cat or dog to see the records.',
              '这段开头没有样本。换成 cat 或 dog 可以看见记录。',
            ),
          },
        },
        {
          title: t('Count the matches', '只数开头相同的句子'),
          body: t(
            `Sort the cards into two piles by their last word. There are ${counts[0]} for naps and ${counts[1]} for runs. Even identical cards count separately. A language model uses what it has seen to estimate what comes next.`,
            `按最后一个词把卡片分成两堆。naps 有 ${counts[0]} 张，runs 有 ${counts[1]} 张。两张卡片即使写得一样，也各算一次。用见过的例子来猜下一个词，就做出了一个小语言模型。`,
          ),
          formula: counts.join(' + ') + ' = ' + total,
          figure: {
            kind: 'bars',
            label: t('Observed endings', '实际出现的结尾'),
            labels: endings,
            values: counts,
          },
        },
        {
          title: t('Turn counts into chances', '把计数变成概率'),
          body: t(
            `Imagine picking one matching card at random. The chance it ends in ${endings[raw]} is the ${endings[raw]} pile divided by all matching cards. Read the vertical line in P(${endings[raw]} | ${prefix}) as “given”. With no cards, there is nothing to draw.`,
            `从匹配的卡片中随机抽一张。抽到 ${endings[raw]} 的机会，就是这一堆张数除以匹配的总张数。P(${endings[raw]} | ${prefix}) 里的竖线表示「已知开头是 ${prefix}」。一张都没有就没法抽。`,
          ),
          formula: total
            ? `P(${endings[raw]} | ${prefix}) = ${counts[raw]} / ${total} ≈ ${fraction(raw)}`
            : t('0 / 0 has no defined value', '0 / 0 没有定义'),
          figure: {
            kind: 'table',
            head: [
              t('Ending', '结尾'),
              t('Count', '次数'),
              t('Estimated chance', '估计概率'),
            ],
            rows: endings.map((w, i) => [w, counts[i], fraction(i)]),
            highlight: raw,
          },
        },
        {
          title: t('Try a word with no examples', '遇到从没见过的词'),
          body: t(
            `Try kitten. Pretend we add one naps card and one runs card. Each pile gains 1, so the total gains 2. With no real cards each answer now gets half. This trick is called add-one smoothing. Could what we know about cat help us do better?`,
            `选 kitten 试试。假设额外补一张 naps、一张 runs。两堆各加 1，总数就加 2。即使原来一张也没有，两边现在也各得一半。这叫加一平滑。要是能借用 cat 的经验呢？`,
          ),
          formula: `P(${endings[adjusted]} | ${prefix}) = (${counts[adjusted]}+1) / (${total}+2) ≈ ${fmt(smooth[adjusted])}`,
          figure: {
            kind: 'bars',
            label: t(
              'Chance after adding one to each count',
              '各加一次后的概率',
            ),
            labels: endings,
            values: smooth,
          },
        },
      ]
    },
    challenge: [
      'With cat selected, add two runs examples. What happens to the unsmoothed chance of naps?',
      '选 cat，再添加两个 runs 样本。平滑前，naps 的概率会怎样？',
    ],
    answer: [
      'It goes from 3/4 to 3/6. The naps count stays at three. Only the denominator grows.',
      '从 3/4 变成 3/6。naps 仍出现三次，增大的是分母。',
    ],
  },
  coordinates: {
    controls: [
      nounControl,
      {
        label: ['Compare with', '用来比较的词'],
        min: 0,
        max: 2,
        step: 1,
        initial: 2,
        options: nouns.map((w) => [w, w]),
      },
    ],
    frames: ([a, b], t) => {
      const x = embeddings[a],
        y = embeddings[b],
        products = x.map((v, j) => v * y[j]),
        sum = products[0] + products[1]
      return [
        {
          title: t('Use an ID as an address', '用编号找到词'),
          body: t(
            `Look down the word list until you reach ${nouns[a]}. We start counting at 0, so its row number is ${a}. This is its ID. If we move the word and its row together, we can still find exactly the same contents at its new address.`,
            `沿着名单找到 ${nouns[a]}。从 0 开始数，它排在 ${a} 号，这个行号就是 ID。如果把名字和整行内容一起搬走，换到新地址仍然能找到原来的东西。`,
          ),
          formula: nouns[a] + ' → ' + a,
          figure: {
            kind: 'table',
            head: ['ID', t('Word', '词')],
            rows: nouns.map((w, i) => [i, w]),
            highlight: a,
          },
        },
        {
          title: t('Read a pair of coordinates', '取出两个坐标'),
          body: t(
            `Open row ${a}. We chose [${x.join(", ")}] for ${nouns[a]} by hand and put kitten close to cat. Training can change such rows. A row of numbers is a vector. The table of all three rows and two columns is the embedding matrix E.`,
            `打开 ${a} 号行。作者事先给 ${nouns[a]} 填了 [${x.join(", ")}]，特意让 kitten 和 cat 靠得近。训练能改变这些数。一行有序的数叫向量。把三行两列放到一起，就是嵌入矩阵 E。`,
          ),
          formula: `E[${a}] = [${x.join(', ')}]　 E: 3 × 2`,
          figure: {
            kind: 'table',
            head: [t('Word', '词'), 'x₁', 'x₂'],
            rows: nouns.map((w, i) => [w, ...embeddings[i]]),
            highlight: a,
          },
        },
        {
          title: t('Multiply matching positions', '对应相乘，再相加'),
          body: t(
            `Compare ${nouns[a]} with ${nouns[b]}. Multiply the first pair, then the second pair. The bars show what each pair contributes to the total, called a dot product. Longer vectors can also raise this score, so read it in the context of these particular rows.`,
            `比较 ${nouns[a]} 和 ${nouns[b]}。第一对相乘，第二对也相乘。两根柱子显示各自贡献了多少，加起来叫点积。向量本身有多长也会影响这个分数。`,
          ),
          formula: `${x[0]} × ${y[0]} + ${x[1]} × ${y[1]} = ${fmt(sum)}`,
          figure: {
            kind: 'bars',
            label: t('Contributions to the dot product', '点积中每项的贡献'),
            labels: ['x₁ × y₁', 'x₂ × y₂', 'x · y'],
            values: [...products, sum],
          },
          trail: [
            { label: nouns[a], value: '[' + x.join(', ') + ']' },
            { label: nouns[b], value: '[' + y.join(', ') + ']' },
            { label: t('Dot product', '点积'), value: fmt(sum) },
          ],
        },
        {
          title: t('Apply one rule to all rows', '一条规则作用于所有行'),
          body: t(
            `Keep ${nouns[b]} fixed. Do the same two multiplications and one addition for each word. That gives three scores. Stacking them in a column is what the short formula E × v means here. Try a new comparison word and watch all three scores.`,
            `把比较对象固定为 ${nouns[b]}。每个词都做两次乘法、一次加法，总共得到三个分数。把它们竖着排起来，就是这里的矩阵乘向量 E × v。换个比较词，看看三个分数怎么变。`,
          ),
          formula: '(3 × 2) × (2 × 1) → (3 × 1)',
          figure: {
            kind: 'table',
            head: [
              t('Row', '行'),
              t('Score against', '比较对象') + ' ' + nouns[b],
            ],
            rows: embeddings.map((row, i) => [
              nouns[i],
              Number(fmt(row[0] * y[0] + row[1] * y[1])),
            ]),
            highlight: a,
          },
        },
      ]
    },
    challenge: [
      'Using kitten as the comparison word, does cat or dog receive the higher score? Can you reproduce it without the diagram?',
      '以 kitten 为比较对象，cat 和 dog 谁的得分更高？能不看图算出来吗？',
    ],
    answer: [
      'cat scores 0.75×0.65 + 0.25×0.35 = 0.575. dog scores 0.425. This result follows from the chosen coordinates.',
      'cat 得到 0.75×0.65 + 0.25×0.35 = 0.575，dog 得到 0.425。这是当前坐标算出来的结果。',
    ],
  },
  network: {
    controls: [
      nounControl,
      weightControl,
      {
        label: ['Starting offset (bias)', '起始偏移（偏置）'],
        min: -1,
        max: 1,
        step: 0.25,
        initial: 0,
      },
    ],
    frames: ([word, w, b], t, inspected = {}) => {
      const ending = inspected[3] ?? 0
      const m = predict(word, w, b)
      const gateInputs = [...new Set([-3, -2, -1, 0, 1, 2, 3, m.sum])].sort(
        (a, b) => a - b,
      )
      return [
        {
          title: t('Weigh the evidence', '给两项证据加权'),
          body: t(
            `We chose the row [${m.x}, ${m.y}] for ${nouns[word]}. Multiply its first number by the slider value ${w} and its second by −1. These multipliers are the weights. Add the starting offset ${b}, called a bias. One unit that adds these contributions is a neuron.`,
            `作者给 ${nouns[word]} 填的数是 [${m.x}, ${m.y}]。第一个数乘滑块上的 ${w}，第二个数固定乘 −1。这两个乘数叫权重。再加上起始值 ${b}，它叫偏置。把这些贡献合在一起的小单元就是一个神经元。`,
          ),
          formula: `z = ${w} × ${m.x} − ${m.y} + (${b}) = ${fmt(m.sum)}`,
          figure: {
            kind: 'bars',
            label: t('Signed contributions', '各项带符号的贡献'),
            labels: ['w × x₁', '−x₂', 'b', 'z'],
            values: [w * m.x, -m.y, b, m.sum],
          },
        },
        {
          title: t('Pass through a gate', '让总分经过一道门'),
          body: t(
            `Follow the line from left to right. It stays flat until the total passes zero, then it climbs. This gate sends ${fmt(m.sum)} in and ${fmt(m.hidden)} out. Its name is ReLU. The bend lets a stack of these gates respond differently to different inputs.`,
            `从左往右看这条线。总分没超过零时它是平的，超过零才往上爬。这次输入 ${fmt(m.sum)}，传出 ${fmt(m.hidden)}。这道门叫 ReLU。正因为有这个拐弯，叠起多道门时才能对不同输入采取不同做法。`,
          ),
          formula: `h = max(0, ${fmt(m.sum)}) = ${fmt(m.hidden)}`,
          figure: {
            kind: 'lines',
            xLabel: t('Weighted input z', '加权输入 z'),
            yLabel: t('Hidden value h', '隐藏值 h'),
            x: gateInputs,
            series: [
              { name: 'ReLU', values: gateInputs.map((z) => Math.max(0, z)) },
            ],
            focus: gateInputs.indexOf(m.sum),
          },
        },
        {
          title: t('Give each ending a score', '分别为候选词打分'),
          body: t(
            `Give naps the number that came through the gate. Give runs the same number with its sign reversed. That choice of +1 and −1 is built into this example. The two scores are called logits. Which one can ever get ahead?`,
            `把门传来的数直接给 naps，换个正负号再给 runs。这是作者给两个出口各选了 +1 和 −1 作为乘数。得到的两个分数叫 logits。想一想，谁可能领先？`,
          ),
          formula: `[s₀, s₁] = [h, −h] = [${m.scores.map(fmt).join(', ')}]`,
          figure: {
            kind: 'network',
            label: t(
              'Coordinates → hidden unit → naps / runs',
              '坐标 → 隐藏单元 → naps / runs',
            ),
            layers: [[m.x, m.y], [m.hidden], m.scores],
            weights: [[[w, -1]], [[1], [-1]]],
            activeLayer: 2,
          },
        },
        {
          title: t('Share a total of one', '把总概率一分为二'),
          body: t(
            `To divide a whole pie, we need positive amounts. Applying exp turns the two scores into ${fmt(m.mass[0])} and ${fmt(m.mass[1])}. Divide each by their sum. This is softmax. When both scores are zero each gets 1 out of 2. Our gate makes naps win or tie.`,
            `想分一整块饼，先得把分数变成正数。用指数函数 exp 得到 ${fmt(m.mass[0])} 和 ${fmt(m.mass[1])}，各自除以总和，这就叫 softmax。两边都得零分时，取指数都变成 1，所以各分一半。这里的门让 naps 要么领先，要么打平。`,
          ),
          formula: `P(${endings[ending]}) ≈ ${fmt(m.mass[ending])} / (${fmt(m.mass[0])} + ${fmt(m.mass[1])}) ≈ ${fmt(m.p[ending])}`,
          figure: {
            kind: 'bars',
            label: t('Probability (%)', '概率（%）'),
            labels: endings,
            values: m.p.map((p) => 100 * p),
          },
          trail: [
            {
              label: t('Scores', '原始分数'),
              value: m.scores.map(fmt).join(' / '),
            },
            {
              label: t('Positive masses', '取指数'),
              value: m.mass.map(fmt).join(' / '),
            },
            {
              label: t('Probabilities', '概率'),
              value: m.p.map(fmt).join(' / '),
            },
          ],
        },
      ]
    },
    challenge: [
      'With cat, bias 0 and weight 0, how much probability goes to each ending? Explain the gate’s role.',
      '选 cat，将偏置和权重都设为零。两个候选各分到多少概率？门在其中起什么作用？',
    ],
    answer: [
      'z is −0.25, so ReLU gives zero. Both scores are zero, both exponentials are one, and the probabilities are ½ and ½.',
      'z 为 −0.25，经过 ReLU 变为零。两个原始分数都是零，取指数后都为一，概率各为一半。',
    ],
  },
  learning: {
    controls: [
      {
        label: ['Observed answer', '样本给出的答案'],
        min: 0,
        max: 1,
        initial: 1,
        step: 1,
        options: endings.map((w) => [w, w]),
      },
      weightControl,
      {
        label: ['Step size', '更新步长'],
        min: 0,
        max: 1,
        step: 0.1,
        initial: 0.5,
      },
    ],
    frames: ([target, w, rate], t, inspected = {}) => {
      const label = inspected[0] ?? target
      const comparison = Math.floor((inspected[5] ?? 4) / 2)
      const m = trainOne(0, w, target, rate),
        p = m.before.p[target]
      const nudge = 0.001
      const nudgedLoss = -Math.log(predict(0, w + nudge, 0).p[target])
      const slopeEstimate = (nudgedLoss - m.lossBefore) / nudge
      return [
        {
          title: t('Reveal the target', '揭开真正的末词'),
          body: t(
            `The model guessed using only “the cat”. Now uncover “${endings[target]}”. Put 1 beside that answer and 0 beside the other. The highlighted row shows the word you are checking. The row with a 1 marks the answer. Change the answer and watch which row we grade.`,
            `模型刚才只看到了 the cat。现在揭开末词 ${endings[target]}，给这一行记 1，另一行记 0。高亮行跟着你选的词移动，标签为 1 的行才是实际出现的词。换个答案，看看我们改查哪一行。`,
          ),
          formula: `the cat → ${endings[target]}　 y(${endings[label]}) = ${Number(label === target)}　 p(${endings[label]}) ≈ ${fmt(m.before.p[label])}`,
          figure: {
            kind: 'table',
            head: [
              t('Word', '词'),
              t('Probability', '预测概率'),
              t('Observed', '真实标签'),
            ],
            rows: endings.map((e, i) => [
              e,
              Number(fmt(m.before.p[i])),
              Number(i === target),
            ]),
            highlight: label,
          },
        },
        {
          title: t('Measure the cost of the guess', '给这次猜测计一次损失'),
          body: t(
            `Read the first three rows. A guess of 99% for the answer costs almost nothing. At 1% it costs about 4.6. The rule is −ln(p). Each time the answer’s probability halves, we charge about 0.69 more. That cost is the loss for this example.`,
            `先读表里前三行。把 99% 的概率给了正确词，几乎不扣分。只给 1%，就要扣约 4.6 分。这里按 −ln(p) 扣分，每当正确词的概率减半，就多扣约 0.69 分。这笔扣分就是本例的损失。`,
          ),
          detail: {
            title: t('Why does each halving cost the same?', '为什么每减半一次，扣分都一样？'),
            body: t(
              'The natural logarithm ln reverses exp. It turns division by 2 into subtraction of ln(2). The minus sign in our loss turns that into an extra charge of ln(2) ≈ 0.693. This single-answer rule is cross-entropy.',
              '自然对数 ln 能把 exp 的结果倒推回去。概率每除以 2，取对数后就减去 ln(2)。损失公式前面还有个负号，这就变成多扣 ln(2) ≈ 0.693 分。这是只有一个正确答案时的交叉熵。',
            ),
          },
          formula: `C = −ln(${fmt(p)}) ≈ ${fmt(m.lossBefore)}`,
          figure: {
            kind: 'table',
            head: [
              t('Probability on observed word', '正确词的概率'),
              t('Loss', '损失'),
            ],
            rows: [
              [0.01, 4.6052],
              [0.5, 0.6931],
              [0.99, 0.0101],
              [Number(fmt(p)), Number(fmt(m.lossBefore))],
            ],
            highlight: 3,
          },
        },
        {
          title: t(
            'Nudge a weight and measure the slope',
            '轻推一下权重，量出斜率',
          ),
          body: t(
            `Try a tiny increase of 0.001 in the weight and repeat the guess. Subtract the old loss from the new one and divide by 0.001. This tells you how steep the path is. A positive slope means going right costs more, a negative slope means it costs less, and a flat path gives zero.`,
            `把权重调大 0.001，再猜一次。用新损失减旧损失，再除以 0.001，就知道这段路有多陡。斜率为正，往右更费分。斜率为负，往右更省分。路是平的，斜率就为零。`,
          ),
          formula: `ΔC / Δw ≈ (${nudgedLoss.toFixed(6)} − ${m.lossBefore.toFixed(6)}) / 0.001 ≈ ${fmt(slopeEstimate)}`,
          figure: {
            kind: 'table',
            head: [t('Weight', '权重'), t('Loss', '损失')],
            rows: [
              [w, m.lossBefore.toFixed(6)],
              [w + nudge, nudgedLoss.toFixed(6)],
            ],
            highlight: inspected[2] ?? 0,
          },
        },
        {
          title: t('Trace the slope backward', '沿计算路径向后求斜率'),
          body: t(
            `Trace both guesses back to the gate. Subtract each label from its probability. Raising h raises one score and lowers the other, so subtract the two results. Multiply by the gate slope (1 above zero, 0 elsewhere here) and by the first input ${m.before.x}. This backwards calculation is backpropagation.`,
            `从两个猜测倒着走回门口。各用概率减标签。调大 h，一个分数会上升，另一个会下降，所以两路结果要相减。再乘门的斜率（正数区取 1，其他地方本例取 0）和第一个输入 ${m.before.x}，就追到了权重。这种倒着算的方法叫反向传播。`,
          ),
          detail: {
            title: t(
              'Why does probability minus label appear?',
              '为什么会出现「概率减标签」？',
            ),
            body: t(
              'Let s₀ and s₁ be the two scores, and S = exp(s₀) + exp(s₁). The observed word gets p = exp(its score) / S. Taking −ln gives C = ln(S) − its score. If we nudge score i, the first term has slope exp(sᵢ)/S, its probability. The subtracted score has slope 1 only if i is the observed word. Together the slope is pᵢ − yᵢ.',
              '把两个分数记作 s₀、s₁，令 S = exp(s₀) + exp(s₁)。真实词的概率等于 exp(真实词分数) / S。取负对数得到 C = ln(S) − 真实词分数。轻推第 i 个分数时，第一项的斜率是 exp(sᵢ)/S，正好是它的概率；减去的那一项只有在 i 是真实词时才有斜率 1。两部分相减就是 pᵢ − yᵢ。',
            ),
          },
          formula: `∂C/∂w = (${fmt(m.error[0])} − (${fmt(m.error[1])})) × ${m.gateSlope} × ${m.before.x} ≈ ${fmt(m.gradient)}`,
          figure: {
            kind: 'bars',
            label: t(
              'Backward factors and resulting slope',
              '反向传播的各项与最终斜率',
            ),
            labels: ['∂C/∂h', '∂h/∂z', '∂z/∂w', '∂C/∂w'],
            values: [m.readoutSlope, m.gateSlope, m.before.x, m.gradient],
          },
        },
        {
          title: t('Update, then predict again', '改一个权重，再算一遍'),
          body: t(
            `Use the slope as a direction sign. A positive slope tells us to lower the weight. A negative slope tells us to raise it. Our step size ${rate} controls how far to go. This is one gradient descent step. Set the step size to zero and compare the two losses.`,
            `把斜率当成路标。斜率为正就把权重调小，为负就调大。步长 ${rate} 控制一次调多少。这叫走一步梯度下降。把步长调到零，对比两次损失。`,
          ),
          formula: `w′ = ${w} − ${rate} × (${fmt(m.gradient)}) ≈ ${fmt(m.nextWeight)}`,
          figure: {
            kind: 'table',
            highlight: [0, 0, 1, 2][inspected[4] ?? 0],
            head: [
              t('Quantity', '观察量'),
              t('Before', '更新前'),
              t('After', '更新后'),
            ],
            rows: [
              ['w', w, Number(fmt(m.nextWeight))],
              [
                'P(' + endings[target] + ')',
                Number(fmt(p)),
                Number(fmt(m.after.p[target])),
              ],
              ['C', Number(fmt(m.lossBefore)), Number(fmt(m.lossAfter))],
            ],
          },
          trail: [
            { label: t('Old loss', '原损失'), value: fmt(m.lossBefore) },
            { label: t('New weight', '新权重'), value: fmt(m.nextWeight) },
            { label: t('New loss', '新损失'), value: fmt(m.lossAfter) },
          ],
        },
        {
          title: t(
            'Try the updated weight on kitten',
            '用改过的权重再猜 kitten',
          ),
          body: t(
            `Only the cat example supplied an answer. But kitten uses the same weight. Compare the last row before and after the change. A different guess tells us that learning carried over. To tell whether it helped, we would need real kitten answers.`,
            `刚才只有 cat 提供了答案，可是 kitten 也在用同一个权重。对比最后一行的两个数。如果猜测变了，说明刚学到的东西也影响到了 kitten。想知道有没有帮上忙，得找真实的小猫样本来核对。`,
          ),
          formula: `w: ${fmt(w)} → ${fmt(m.nextWeight)}　 P(${endings[target]} | the ${nouns[comparison]})`,
          figure: {
            kind: 'table',
            head: [
              t('Input word', '输入词'),
              t('Chance before', '更新前概率'),
              t('Chance after', '更新后概率'),
            ],
            rows: nouns.map((word, i) => [
              word,
              fmt(predict(i, w, 0).p[target]),
              fmt(predict(i, m.nextWeight, 0).p[target]),
            ]),
            highlight: comparison,
          },
        },
        {
          title: t(
            'Let the word learn its own coordinates',
            '让词也能学出自己的坐标',
          ),
          body: t(
            `Start over. This time keep the weight fixed. Adjust only the two numbers the model read for cat. The first number enters the sum multiplied by ${w}, the second by −1. These multipliers tell us how to pass the slope back to each number. Check which rows stayed put.`,
            `从头再试一次。固定权重，只调整模型查到的 cat 那两个数。第一个数乘 ${w} 进入总分，第二个数乘 −1。沿这两个乘数可以把斜率传回各自的坐标。看看另外两行有没有动。`,
          ),
          detail: {
            title: t('How did the first number move?', '第一个坐标具体怎么改？'),
            body: t(
              `The slope at the gate input is ${fmt(m.readoutSlope)} × ${m.gateSlope}. Multiply by ${w} to reach the first coordinate. Starting at ${m.before.x}, subtract the step size ${rate} times that slope to get about ${fmt(m.rowAfter[0])}.`,
              `进门前的斜率是 ${fmt(m.readoutSlope)} × ${m.gateSlope}，再乘 ${w} 就追到了第一个坐标。从原值 ${m.before.x} 减去「步长 ${rate} × 第一个坐标的斜率」，得到约 ${fmt(m.rowAfter[0])}。`,
            ),
          },
          formula: `E′[cat] = [${m.rowAfter.map(fmt).join(', ')}]　 P(${endings[target]}) ≈ ${fmt(m.rowPrediction.p[target])}`,
          figure: {
            kind: 'table',
            head: [
              t('Word', '词'),
              t('Original row', '更新前'),
              t('After this example', '本样本更新后'),
            ],
            rows: nouns.map((word, i) => [
              word,
              embeddings[i].map(fmt).join(', '),
              (i === 0 ? m.rowAfter : embeddings[i]).map(fmt).join(', '),
            ]),
            highlight: 0,
          },
        },
      ]
    },
    challenge: [
      'Predict two ways to get exactly the same weights after the update. Try each one.',
      '预测两种让更新前后权重完全相同的办法，然后分别验证。',
    ],
    answer: [
      'Set the step size to zero. Alternatively, give the hidden gate a negative input (try w = 0). Its slope then blocks this weight’s gradient, even with a nonzero step size.',
      '一是把步长调为零。二是让门的输入为负（例如 w = 0），斜率为零会阻断这个权重的梯度，哪怕步长非零也不会更新。',
    ],
  },
}
