import type { ConceptNode } from './model'
import { fmt, p, row, scalar, step } from './book-primitives'

const branches: ConceptNode = {
  id: 'book-branches',
  section: 'Nielsen · 2, 6',
  title: p('What if the same weight affects two places?', '同一个权重在两处起作用，怎么算它的影响？'),
  intro: p(
    'One weight w is used twice. One branch multiplies it by 2 and the other by a chosen number. Add the branches to form a single score.',
    '一个权重 w 被用了两次。一条路径把它乘 2，另一条乘以选定的数，两条路径结果相加得到总分。',
  ),
  control: p('Second branch multiplier', '第二条路径的倍率'),
  options: [3, -2, -1].map(scalar),
  needs: [
    {
      id: 'book-chain',
      ask: p(
        'What change travels along one path before the branches meet?',
        '两条路径汇合之前，沿一条路径传播多少变化？',
      ),
      apply: (i) =>
        p(
          'A +0.1 nudge to w changes the second path by 0.1 × ' +
            [3, -2, -1][i] +
            ' = ' +
            fmt(0.1 * [3, -2, -1][i]) +
            '.',
          'w 增加 0.1，第二条路径的变化为 0.1 × ' +
            [3, -2, -1][i] +
            ' = ' +
            fmt(0.1 * [3, -2, -1][i]) +
            '。',
        ),
    },
  ],
  run(i) {
    const b = [3, -2, -1][i],
      total = 2 + b
    return {
      frames: [
        step(
          p('Use the weight twice', '标出权重的两次使用'),
          p(
            'Hold the other numbers fixed. Moving w by 0.1 changes both terms at once.',
            '固定其他数。w 变动 0.1，两项都会改变。',
          ),
          row('First path', '第一条路径', '2 × 0.1 = 0.2'),
          row('Second path', '第二条路径', b + ' × 0.1 = ' + fmt(b * 0.1)),
        ),
        step(
          p('Collect both contributions', '收集两次贡献'),
          p(
            'The score adds its two inputs, so their changes add too. In backpropagation each use of a shared weight contributes to the same gradient accumulator.',
            '总分把这两项相加，它们的变化也相加。反向传播时，共享权重每出现一次，都为同一份梯度贡献一项。',
          ),
          row('Total score change', '总分的变化', fmt(0.1 * total)),
          row('Change per unit of w', 'w 每变一单位', fmt(total)),
        ),
      ],
      question: p(
        'What slope belongs to the single shared weight?',
        '这个共享权重应收到的总斜率是多少？',
      ),
      answers: [5, 0, 1].map(scalar),
      correct: i,
      reason: p(
        'The first use contributes 2 and the second ' + b + '. Together the slope is ' + total + '.',
        '第一次使用贡献 2，第二次贡献 ' + b + '，斜率合计 ' + total + '。',
      ),
    }
  },
}
const velocity: ConceptNode = {
  id: 'book-velocity',
  section: 'Nielsen · 3, 5',
  title: p('How can an earlier gradient still move a weight?', '先前的梯度怎么还会推动权重？'),
  intro: p(
    'With momentum, an update remembers a fraction of the last movement. Change the sign of the new slope while keeping the previous movement fixed.',
    '动量更新保留上一次位移的一部分。固定上一步的位移，改变这次斜率的方向。',
  ),
  control: p('Current slope', '当前斜率'),
  options: [1, -1, 0].map(scalar),
  needs: [
    {
      id: 'gradient',
      ask: p('Which way would this step move with no memory?', '如果不保留历史，这一步会往哪边走？'),
      apply: (i) =>
        p(
          'At step size 0.1 the fresh displacement is −0.1 × ' +
            [1, -1, 0][i] +
            ' = ' +
            fmt(-0.1 * [1, -1, 0][i]) +
            '.',
          '步长 0.1 时，只由当前梯度决定的位移为 −0.1 × ' +
            [1, -1, 0][i] +
            ' = ' +
            fmt(-0.1 * [1, -1, 0][i]) +
            '。',
        ),
    },
  ],
  run(i) {
    const g = [1, -1, 0][i],
      v = 0.2 - 0.1 * g
    return {
      frames: [
        step(
          p('Retain part of the previous move', '保留上一步的一部分'),
          p(
            'The last weight movement was +0.4. A momentum coefficient of 0.5 carries half of that displacement forward.',
            '上次权重位移是 +0.4。动量系数为 0.5，这次先继承一半位移。',
          ),
          row('Carried movement', '保留的位移', '0.5 × 0.4 = 0.2'),
        ),
        step(
          p('Add the new downhill move', '加入这次的下坡位移'),
          p(
            'Subtract the current slope times the learning rate. This can reinforce or oppose the carried movement.',
            '再减去当前斜率乘学习率。新位移可能加强也可能抵消保留的位移。',
          ),
          row('Fresh movement', '当前梯度贡献', fmt(-0.1 * g)),
          row('New velocity', '新速度', '0.2 − 0.1 × ' + g + ' = ' + fmt(v)),
        ),
      ],
      question: p('By how much does the weight move now?', '这次权重移动多少？'),
      answers: [0.1, 0.3, 0.2].map(scalar),
      correct: i,
      reason: p(
        'Carry +0.2, then add ' +
          fmt(-0.1 * g) +
          ' from the current gradient. The new displacement is +' +
          fmt(v) +
          '.',
        '先保留 +0.2，再加上当前梯度贡献的 ' + fmt(-0.1 * g) + '，得到新位移 +' + fmt(v) + '。',
      ),
    }
  },
}
export const bookOptimization = [branches, velocity]
