import type { Frame, Pair, PaperNode, Reading } from '../lessons/attention-paper/types'

export const p = (en: string, zh: string): Pair => [en, zh]
export const fmt = (v: number, precision = 3) => String(Number(v.toFixed(precision)))
export const scalar = (v: number | string): Pair => p(String(v), String(v))
export const row = (en: string, zh: string, value: number | string, fraction?: number): Reading => ({
  label: p(en, zh),
  value: String(value),
  magnitude: fraction,
})
export const step = (title: Pair, detail: Pair, ...rows: Reading[]): Frame => ({ title, detail, rows })
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x))

const gate: PaperNode = {
  id: 'book-sigmoid',
  section: 'Nielsen · 1, 3–5',
  title: p('When does a smooth gate stop responding?', '平滑的门什么时候对输入不再敏感？'),
  intro: p(
    'Two switches can make the same decision but differ in how much their output moves after a tiny change. Inspect the middle and the tails of a smooth switch.',
    '两个开关的判断可以相同，但当输入轻微改变时，响应幅度可能不同。对比平滑开关的中间和两端。',
  ),
  control: p('Incoming score z', '输入总分 z'),
  options: [-4, 0, 4].map(scalar),
  needs: [
    {
      id: 'affine',
      ask: p(
        'Where did the signed score sent into the gate come from?',
        '进入开关的带符号总分从哪里来？',
      ),
      apply: (i) =>
        p(
          'Here the incoming score is 1 × ' +
            [-4, 0, 4][i] +
            ' + 0 = ' +
            [-4, 0, 4][i] +
            '. The gate transforms that total.',
          '这里的总分为 1 × ' + [-4, 0, 4][i] + ' + 0 = ' + [-4, 0, 4][i] + '，开关再把它变成输出。',
        ),
    },
  ],
  run(i) {
    const z = [-4, 0, 4][i],
      a = sigmoid(z),
      slope = a * (1 - a),
      next = sigmoid(z + 0.1)
    return {
      frames: [
        step(
          p('Read the height of the gate', '读取开关的高度'),
          p(
            'A gate returns a number from zero to one. At zero it is half open. Increasing the score opens it further.',
            '门的开度在零到一之间。总分为零时开一半，分数越高开得越大。',
          ),
          row('Score', '总分', z),
          row('a = 1 / (1 + exp(−z))', 'a = 1 / (1 + exp(−z))', fmt(a), a),
        ),
        step(
          p('Nudge the score by 0.1', '把分数轻推 0.1'),
          p(
            'The local slope describes output change per unit of input, measured over a tiny interval. For this gate the exact slope is a times (1 − a).',
            '局部斜率表示在极小区间，输入每变一个单位对应多少输出变化。这个门的斜率恰好是 a 乘以 (1 − a)。',
          ),
          row('New output', '新开度', fmt(next), next),
          row('Output change', '开度变化', fmt(next - a, 5)),
          row('Local slope', '局部斜率', fmt(slope, 4), slope * 4),
        ),
      ],
      question: p(
        'How far does this gate move after the +0.1 nudge?',
        '分数加 0.1 后，这扇门的开度增加多少？',
      ),
      answers: [-4, 0, 4].map((v) => scalar(fmt(sigmoid(v + 0.1) - sigmoid(v), 5))),
      correct: i,
      reason: p(
        'At z = ' +
          z +
          ' the output rises from ' +
          fmt(a, 5) +
          ' to ' +
          fmt(next, 5) +
          ', a change of ' +
          fmt(next - a, 5) +
          '.',
        '在 z = ' +
          z +
          '，开度由 ' +
          fmt(a, 5) +
          ' 变为 ' +
          fmt(next, 5) +
          '，增加 ' +
          fmt(next - a, 5) +
          '。',
      ),
    }
  },
}

const chain: PaperNode = {
  id: 'book-chain',
  section: 'Nielsen · 2, 5, 6',
  title: p('How does one small change pass through two operations?', '一个小改动怎样连续穿过两道运算？'),
  intro: p(
    'A knob changes a signal. A second knob multiplies the signal again. Follow a +0.1 nudge from input to output, keeping all other knobs fixed.',
    '一个旋钮改变信号，下一道运算再乘一次。给输入加 0.1，固定其他旋钮，追踪最后的变化。',
  ),
  control: p('Gains of the two stages', '两道运算各自的倍率'),
  options: [scalar('2 → 3'), scalar('2 → −3'), scalar('0.5 → 0.5')],
  needs: [
    {
      id: 'gradient',
      ask: p('What does a slope measure if only one knob moves?', '只动一个旋钮时，斜率测量什么？'),
      apply: (i) =>
        p(
          'In the first stage the slope is ' +
            [2, 2, 0.5][i] +
            ': a +0.1 nudge becomes +' +
            fmt([2, 2, 0.5][i] * 0.1) +
            '.',
          '第一段斜率为 ' +
            [2, 2, 0.5][i] +
            '，因此 +0.1 的变化变为 +' +
            fmt([2, 2, 0.5][i] * 0.1) +
            '。',
        ),
    },
  ],
  run(i) {
    const [a, b] = [
        [2, 3],
        [2, -3],
        [0.5, 0.5],
      ][i],
      middle = 0.1 * a,
      end = middle * b
    return {
      frames: [
        step(
          p('Send a small change into stage one', '向第一段送入小改动'),
          p(
            'The first rule is y = ax. Multiplying x by a also multiplies a change in x by a.',
            '第一道规则是 y = ax。输入乘以 a，输入的变化也就乘以 a。',
          ),
          row('Input change', '输入变化', '+0.1'),
          row('Change in the middle', '中间变化', '0.1 × ' + a + ' = ' + fmt(middle)),
        ),
        step(
          p('Carry the change through stage two', '再穿过第二段'),
          p(
            'The next rule takes the changed middle value as its own input. Consecutive gains multiply. For nonlinear rules their local slopes give the first-order approximation.',
            '第二道规则接收已经变过的中间值。连续的倍率相乘。对于非线性规则，把局部斜率相乘可以近似一个微小变化。',
          ),
          row('Output change', '输出变化', fmt(middle) + ' × ' + b + ' = ' + fmt(end)),
          row('Total gain', '全程倍率', a + ' × ' + b + ' = ' + fmt(a * b)),
        ),
      ],
      question: p(
        'How much does the final output change per unit change in the first input?',
        '第一个输入每变一单位，最终输出变化多少？',
      ),
      answers: [6, -6, 0.25].map(scalar),
      correct: i,
      reason: p(
        'One path multiplies each local gain: ' +
          a +
          ' × ' +
          b +
          ' = ' +
          fmt(a * b) +
          '. A +0.1 nudge gives ' +
          fmt(end) +
          '.',
        '沿单条路径把局部倍率相乘：' +
          a +
          ' × ' +
          b +
          ' = ' +
          fmt(a * b) +
          '。输入加 0.1，输出改变 ' +
          fmt(end) +
          '。',
      ),
    }
  },
}

const mean: PaperNode = {
  id: 'book-mean',
  section: 'Nielsen · 1–3',
  title: p('How do several examples vote on a single update?', '几个样本怎样合起来决定一次更新？'),
  intro: p(
    'A signed slope is one example’s vote. A batch update first gives every example equal weight, even when their signs disagree.',
    '每个样本用带符号的斜率投一票。小批量更新先让每个样本占相等份额，即使它们意见相反。',
  ),
  control: p('Slopes in the batch', '小批量中的斜率'),
  options: [scalar('[−3, +1]'), scalar('[−3, +3]'), scalar('[−1, +3]')],
  needs: [
    {
      id: 'gradient',
      ask: p('Why can a single example vote in a negative direction?', '为什么单个样本会给出负斜率？'),
      apply: (i) =>
        p(
          'The first slope here is ' +
            [-3, -3, -1][i] +
            '. Increasing the weight a little reduces that sample’s loss.',
          '本例第一个斜率为 ' + [-3, -3, -1][i] + '，稍微增加权重会让该样本损失降低。',
        ),
    },
  ],
  run(i) {
    const [a, b] = [
        [-3, 1],
        [-3, 3],
        [-1, 3],
      ][i],
      g = (a + b) / 2
    return {
      frames: [
        step(
          p('Keep the signs of both votes', '保留两票的方向'),
          p(
            'Add the two scores before averaging. Opposite signs can cancel.',
            '先把两个带符号的数相加。方向相反的票可以相互抵消。',
          ),
          row('First slope', '第一票', a),
          row('Second slope', '第二票', b),
          row('Sum', '总和', a + b),
        ),
        step(
          p('Give each example half the vote', '每个样本占一半'),
          p(
            'Divide the sum by the number of examples. With a step size of one, subtract the mean from the current weight.',
            '总和除以样本数。若步长为一，就从原权重中减去这个平均值。',
          ),
          row('Mean', '均值', fmt(a + b) + ' / 2 = ' + fmt(g)),
          row('Update from w = 0', '从 w = 0 更新到', fmt(-g)),
        ),
      ],
      question: p(
        'Which signed slope does the batch hand to the optimizer?',
        '这个小批量交给优化器的斜率是多少？',
      ),
      answers: [-1, 0, 1].map(scalar),
      correct: i,
      reason: p(
        '(' + a + ' + ' + b + ') / 2 = ' + g + '. The optimizer moves against this average slope.',
        '(' + a + ' + ' + b + ') / 2 = ' + g + '，优化器沿这个平均斜率的反方向迈步。',
      ),
    }
  },
}

const evaluation: PaperNode = {
  id: 'book-heldout',
  section: 'Nielsen · 3, 6',
  title: p('Which measurements can choose a model?', '选模型时该看哪组测量？'),
  intro: p(
    'Fit two lines on one set of points. Keep a second set aside while fitting. A change that helps one set can hurt the other.',
    '在一组数据上拟合两条线，拟合时留出另一组数据。对其中一组有利的变化，在另一组上可能适得其反。',
  ),
  control: p('Held-out errors of the second fit', '第二次拟合在留出集上的误差'),
  options: [scalar('[1, 3]'), scalar('[0, 1]')],
  needs: [
    {
      id: 'book-mean',
      ask: p(
        'Why divide the total squared error by the number of observations?',
        '为什么把平方误差总和除以观测数？',
      ),
      apply: (i) =>
        p(
          'Here fit B has two validation observations. Its squared-error sum of ' +
            [10, 1][i] +
            ' gives a mean of ' +
            [5, 0.5][i] +
            '.',
          '这里 B 有两个验证样本，平方误差总和 ' + [10, 1][i] + ' 除以二，均值为 ' + [5, 0.5][i] + '。',
        ),
    },
  ],
  run(i) {
    const b = i ? 0.5 : 5
    return {
      frames: [
        step(
          p('Fit on the training points', '用训练点拟合'),
          p(
            'The training errors of B are both zero. That shows how closely it fits the points used to set its weights.',
            'B 的两个训练误差都是零，这反映它对调整权重用过的点的拟合程度。',
          ),
          row('A · training errors', 'A · 训练误差', '[1, −1] → MSE 1'),
          row('B · training errors', 'B · 训练误差', '[0, 0] → MSE 0'),
        ),
        step(
          p('Use fresh points to choose', '用留出的点选择'),
          p(
            'Square each validation error to avoid sign cancellation, then average. Save the final test set until model selection is over.',
            '把各个验证误差平方以免正负抵消，再求平均。最后的测试集留到选完模型后才使用。',
          ),
          row('A · validation errors', 'A · 验证误差', '[1, −1] → MSE 1'),
          row('B · validation errors', 'B · 验证误差', i ? '[0, 1] → MSE 0.5' : '[1, 3] → MSE 5'),
        ),
      ],
      question: p('Which fit has the smaller validation loss?', '哪个模型的验证损失较小？'),
      answers: [scalar('A'), scalar('B')],
      correct: i,
      reason: p(
        'A has validation MSE 1 and B has ' +
          b +
          '. The lower held-out loss selects ' +
          (i ? 'B' : 'A') +
          '.',
        'A 的验证均方误差为 1，B 为 ' + b + '。按较低的验证误差选 ' + (i ? 'B' : 'A') + '。',
      ),
    }
  },
}
export const bookPrimitives = [gate, chain, mean, evaluation]
