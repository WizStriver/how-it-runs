import type { ConceptNode } from './model'
import { fmt, panel, p, row, scalar, step } from './book-primitives'

const branches: ConceptNode = {
  id: 'book-branches',
  section: 'Nielsen · 2, 6',
  title: p('What if one knob moves two scores?', '一个旋钮同时影响两个分数，怎么算总变化？'),
  intro: p(
    'Turn one knob up by 0.1. The first display multiplies the change by 2. The second multiplies it by 3. The scoreboard adds both displays. Can you choose a second multiplier that leaves the total unchanged?',
    '把旋钮调大 0.1。第一块牌把变化乘 2，第二块乘 3，总分是两块牌相加。把第二个倍率换成几，就能让总分纹丝不动？',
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
          [panel('Turn','调大',[[0.1]]), panel('Multipliers','倍率',[[2],[b]]), panel('Changes','两处变化',[[0.2],[0.1*b]])],
          p('Watch both displays', '同一次拧动，两块牌分别变多少？'),
          p(
            `Both displays read the same knob w. Each receives the original 0.1 change. The second display multiplies 0.1 by ${b}, so it changes by ${fmt(0.1 * b)}.`,
            `两块牌都接在同一个旋钮 w 上，各自收到最初的 0.1。第二块牌用 0.1 乘 ${b}，所以变化是 ${fmt(0.1 * b)}。`,
          ),
          row('First path', '第一条路径', '2 × 0.1 = 0.2'),
          row('Second path', '第二条路径', b + ' × 0.1 = ' + fmt(b * 0.1)),
        ),
        step(
          [panel('Changes','两处变化',[[0.2,0.1*b]]), panel('Total','总变化',[[0.1*total]]), panel('÷ 0.1','÷ 0.1',[[total]])],
          p('Add the two changes', '把两块牌的变化加起来'),
          p(
            `The total changes by 0.2 + (${fmt(0.1 * b)}) = ${fmt(0.1 * total)}. Divide by the original 0.1 to get the slope. This is why a reused weight gets a contribution from every place that used it.`,
            `总分变化是 0.2 + (${fmt(0.1 * b)}) = ${fmt(0.1 * total)}。再除以最初的 0.1，就得到总斜率。这就是反向传播时，共用权重要把各处影响都加起来的原因。`,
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
  title: p('Can the cart keep rolling uphill?', '小车到了上坡，为什么还能往前走？'),
  intro: p(
    'A cart moved 0.4 to the right. It keeps half that motion. A slope now pushes it 0.1 to the left. Predict where it goes, then try a flat road. We use this same idea, momentum, when adjusting a weight.',
    '小车上次往右走了 0.4，这次保留一半。上坡又把它往左推了 0.1。猜猜它还会往哪边走，再试试平路。把这种惯性用在权重调整上，就叫动量。',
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
          [panel('Old','上一步',[[0.4]]), panel('Keep half','留一半',[[0.2]])],
          p('Keep half the old move', '先留住上一步的一半'),
          p(
            'Right is positive. The cart kept 50% of its previous +0.4. Even before the slope has a say, that gives +0.2. The number 0.5 is the momentum setting.',
            '往右记正数。小车保留了上次 +0.4 的一半。还没算坡度的影响，就有了 +0.2。这里的 0.5 就是动量系数。',
          ),
          row('Carried movement', '保留的位移', '0.5 × 0.4 = 0.2'),
        ),
        step(
          [panel('Kept','保留',[[0.2]]), panel('Push','新推力',[[-0.1*g]]), panel('Now','合计',[[v]])],
          p('Now add the effect of the slope', '再把坡度带来的变化算进去'),
          p(
            `Choose a step size of 0.1. The downhill push goes against the slope, so it adds −0.1 × (${g}) = ${fmt(-0.1 * g)}. Combine that with the +0.2 still left from the last step.`,
            `步长取 0.1。下坡方向和斜率符号相反，因此这次要加上 −0.1 × (${g}) = ${fmt(-0.1 * g)}。再和上次留下的 +0.2 合在一起。`,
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
