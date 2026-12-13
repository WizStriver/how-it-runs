import type { Frame, Pair, ConceptNode, Reading } from './model'

export const p = (en: string, zh: string): Pair => [en, zh]
export const fmt = (v: number, precision = 3) => String(Number(v.toFixed(precision)))
export const scalar = (v: number | string): Pair => p(String(v), String(v))
export const row = (en: string, zh: string, value: number | string, fraction?: number): Reading => ({
  label: p(en, zh),
  value: String(value),
  magnitude: fraction,
})
export type Snapshot = { label: Pair; cells: number[][]; active?: number[] }
export const panel = (en:string, zh:string, cells:number[][], active?:number[]):Snapshot => ({
  label:p(en,zh), cells, active,
})
export const step = (panels: Snapshot[], title: Pair, detail: Pair, ...rows: Reading[]): Frame & {panels:Snapshot[]} => ({
  title, detail, rows, panels,
})
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x))

const gate: ConceptNode = {
  id: 'book-sigmoid',
  section: 'Nielsen · 1, 3–5',
  title: p('Where is the dimmer most sensitive?', '旋钮在哪一段最灵敏？'),
  intro: p(
    'Turn a lamp from nearly dark to half bright to nearly full. At each setting nudge the dial up by 0.1. Which nudge changes the light most? The curve that turns dial settings into brightness is a sigmoid.',
    '一盏灯从快熄灭到半亮，再到快全亮。在三个位置分别把旋钮拧大 0.1，哪里亮度变化最大？把旋钮读数变成亮度的这条曲线叫 sigmoid。',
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
          [panel('Score','分数',[[z]]), panel('exp(−z)','exp(−z)',[[Math.exp(-z)]]), panel('Brightness','亮度',[[a]])],
          p('Start with half brightness', '先找亮一半的位置'),
          p(
            'Brightness a runs from 0 to 1. At dial reading z = 0, exp(0) = 1, so a = 1 ÷ (1 + 1) = 0.5. Try either end of the dial and check the bar.',
            '亮度 a 在 0 到 1 之间。旋钮读数 z = 0 时，指数函数 exp(0) = 1，所以亮度是 1 ÷ (1 + 1) = 0.5。把读数换成两端的数，看看亮度条。',
          ),
          row('Score', '总分', z),
          row('a = 1 / (1 + exp(−z))', 'a = 1 / (1 + exp(−z))', fmt(a), a),
        ),
        step(
          [panel('Before','原亮度',[[a]]), panel('Add 0.1','读数加 0.1',[[next]]), panel('Gain','亮度变化',[[next-a]])],
          p('Predict how much brighter it gets', '多拧 0.1 会亮多少？'),
          p(
            'The slope of this curve is a × (1 − a). At half brightness that is 0.5 × 0.5 = 0.25. A nudge of 0.1 there should add about 0.025. Compare with the actual change at your setting.',
            '这条曲线的斜率等于 a × (1 − a)。半亮时是 0.5 × 0.5 = 0.25，拧大 0.1，亮度就会增加约 0.025。看看你选的位置实际增加多少。',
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

const chain: ConceptNode = {
  id: 'book-chain',
  section: 'Nielsen · 2, 5, 6',
  title: p('What happens when one dial feeds another?', '两个旋钮前后相连，改动会变多大？'),
  intro: p(
    'Suppose the first box doubles a change and the second triples it. An extra 0.1 enters the first box. Sketch what comes out, then change the second multiplier to −3.',
    '第一个盒子把变化放大 2 倍，第二个再放大 3 倍。入口多送进 0.1，出口会多多少？先算一遍，再把第二个倍率改成 −3。',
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
          [panel('Extra','原变化',[[0.1]]), panel('× '+a,'× '+a,[[middle]])],
          p('Follow just the extra 0.1', '只跟着多出来的 0.1 走'),
          p(
            `The first box multiplies everything by ${a}. The original reading stays in both runs, so subtracting the two results leaves just the extra ${fmt(middle)}.`,
            `第一盒把输入乘 ${a}。两次都有原来那部分，结果相减，原来的部分正好抵消，留下多出来的 ${fmt(middle)}。`,
          ),
          row('Input change', '输入变化', '+0.1'),
          row('Change in the middle', '中间变化', '0.1 × ' + a + ' = ' + fmt(middle)),
        ),
        step(
          [panel('First','第一盒',[[middle]]), panel('× '+b,'× '+b,[[end]])],
          p('Use the middle change as the new input', '把中间多出来的数送进第二盒'),
          p(
            `The second box receives ${fmt(middle)} extra, then multiplies it by ${b}. A negative multiplier reverses the direction. For a curved rule we multiply local slopes to estimate very small changes. This is the chain rule.`,
            `第二盒收到的变化是 ${fmt(middle)}，还要乘 ${b}。如果倍率为负，变化方向就反过来。遇到曲线也能把各处斜率连乘，估算很小的改动，这叫链式法则。`,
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

const mean: ConceptNode = {
  id: 'book-mean',
  section: 'Nielsen · 1–3',
  title: p('What if two examples pull opposite ways?', '两道练习题想把旋钮往相反方向拧，怎么办？'),
  intro: p(
    'One example gets easier if you turn a knob up. The other gets harder. Give each example an equal say, then swap +1 for +3. When would the knob stay put?',
    '旋钮调大一点，一道题错得更少，另一道却错得更多。每道题的话语权一样。先试 −3 和 +1，再把 +1 换成 +3，哪次旋钮会停在原地？',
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
          [panel('Slopes','斜率',[[a,b]]), panel('Add','相加',[[a+b]])],
          p('Read the signs before adding', '先看正负号，再把两票相加'),
          p(
            `A negative slope means raising the weight slightly reduces that example’s loss. A positive slope means it increases. Adding ${a} and ${b} gives ${a + b}. Keep the signs so opposing effects can cancel.`,
            `斜率为负表示稍微调大权重能让这道题的损失下降，为正表示损失上升。把 ${a} 和 ${b} 相加得到 ${a + b}。保留符号，方向相反的作用才能互相抵消。`,
          ),
          row('First slope', '第一票', a),
          row('Second slope', '第二票', b),
          row('Sum', '总和', a + b),
        ),
        step(
          [panel('Total','合计',[[a+b]]), panel('÷ 2','÷ 2',[[g]]), panel('Move','位移',[[-g]])],
          p('Go against the average slope', '取完平均，往反方向走'),
          p(
            `Two examples divide the total by 2. The mean slope is ${fmt(g)}. Choose a step size of 1 and start at 0. Subtracting the slope gives 0 − (${fmt(g)}) = ${fmt(-g)}.`,
            `共两道题，总和除以 2，平均斜率是 ${fmt(g)}。这次步长取 1，从 0 出发，减掉这个斜率就得到 0 − (${fmt(g)}) = ${fmt(-g)}。`,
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

const evaluation: ConceptNode = {
  id: 'book-heldout',
  section: 'Nielsen · 3, 6',
  title: p('Who wins on questions they have never seen?', '练习全对，遇到新题也能赢吗？'),
  intro: p(
    'B gets both practice questions exactly right. A misses each by one. Now compare them on two new questions. Change how far B missed on those questions. Does the winner change?',
    '练习题里 B 两道全对，A 两道都差 1。换两道没练过的题再比。试着改一下 B 在新题上差多少，获胜者会换人吗？',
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
          [panel('A · B','A · B',[[1,-1],[0,0]]), panel('Square','平方',[[1,1],[0,0]]), panel('Mean','各行平均',[[1],[0]])],
          p('Count a miss on either side', '多猜 1 和少猜 1 都算错'),
          p(
            'A missed by +1 and −1. Adding would hide both misses. Square each first, then average to get (1² + (−1)²) ÷ 2 = 1. This mean squared error, or MSE, is 0 for B on the practice questions.',
            'A 一次多猜 1，一次少猜 1，直接相加就把两个错误都藏掉了。先平方，再平均，得到 (1² + (−1)²) ÷ 2 = 1。这叫均方误差，简称 MSE。B 在练习题上是 0。',
          ),
          row('A · training errors', 'A · 训练误差', '[1, −1] → MSE 1'),
          row('B · training errors', 'B · 训练误差', '[0, 0] → MSE 0'),
        ),
        step(
          [panel('B','B',[i?[0,1]:[1,3]]), panel('Square','平方',[i?[0,1]:[1,9]]), panel('÷ 2','和除以 2',[[b]])],
          p('Choose on a fresh pair', '用新题挑选模型'),
          p(
            `On the validation pair B gets ${i ? '(0² + 1²) ÷ 2 = 0.5' : '(1² + 3²) ÷ 2 = 5'}. Compare that with A’s 1. Once you have used this pair to choose, save a separate test pair to check the winner.`,
            `在两道验证题上，B 的均方误差是 ${i ? '(0² + 1²) ÷ 2 = 0.5' : '(1² + 3²) ÷ 2 = 5'}。跟 A 的 1 比一比。用过这两题来挑模型，最后评估获胜者就要另留一套测试题。`,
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
