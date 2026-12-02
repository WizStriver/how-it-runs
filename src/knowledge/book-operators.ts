import type { ConceptNode } from './model'
import { fmt, p, row, scalar, step } from './book-primitives'

const pooling: ConceptNode = {
  id: 'book-pool',
  section: 'Nielsen · 6',
  title: p('What survives when four responses share one cell?', '四个响应合成一格时，留下了什么？'),
  intro: p(
    'A filter produced four neighboring activations. A maximum-pooling cell reports the strongest, discarding its exact location within that block.',
    '一个滤镜在四个相邻位置产生响应。最大池化只报告其中最强的响应，舍去它在块内的精确位置。',
  ),
  control: p('Four values in the block', '块内的四个值'),
  options: [scalar('[4, 1; 0, 2]'), scalar('[1, 0; 2, 4]'), scalar('[1, 0; 2, 1]')],
  needs: [
    {
      id: 'book-window',
      ask: p(
        'Where do these localized filter responses come from?',
        '这些位于不同位置的滤镜响应从哪里来？',
      ),
      apply: (i) =>
        p(
          'Filter the image at four nearby windows first. Here their responses are ' +
            ['[4,1,0,2]', '[1,0,2,4]', '[1,0,2,1]'][i] +
            '. Pooling combines the four resulting numbers.',
          '先让滤镜读四个相邻窗口。当前四个响应为 ' +
            ['[4,1,0,2]', '[1,0,2,4]', '[1,0,2,1]'][i] +
            '，接下来由池化合成一个数。',
        ),
    },
  ],
  run(i) {
    const v = [
        [4, 1, 0, 2],
        [1, 0, 2, 4],
        [1, 0, 2, 1],
      ][i],
      max = Math.max(...v)
    return {
      frames: [
        step(
          p('Read one 2 × 2 block', '读取一个 2 × 2 块'),
          p(
            'Compare all four values within this block. The next nonoverlapping block will produce another output.',
            '只比较这个块中的四格。下一个互不重叠的块会生成下一项输出。',
          ),
          row('Top row', '上行', v.slice(0, 2).join('  ·  ')),
          row('Bottom row', '下行', v.slice(2).join('  ·  ')),
        ),
        step(
          p('Copy the maximum', '复制最大值'),
          p(
            'Moving a strong response inside the same block preserves its maximum, although the source location changes.',
            '强响应在同一块内平移时，最大值可以不变，即使它在原图中的位置变了。',
          ),
          row('Winning slot, row-major from 1', '胜出格（逐行、从 1 起）', v.indexOf(max) + 1),
          row('Pooled output', '池化输出', max),
        ),
      ],
      question: p(
        'What single activation does this block send onward?',
        '这个块向后传出的单个激活值是多少？',
      ),
      answers: [scalar(2), scalar(4), scalar(7)],
      correct: max === 4 ? 1 : 0,
      reason: p(
        'The maximum of [' + v + '] is ' + max + '. A 2 × 2 block now occupies one output position.',
        '[' + v + '] 中最大的是 ' + max + '，原先的 2 × 2 块只占一个输出位置。',
      ),
    }
  },
}
const shrink: ConceptNode = {
  id: 'book-shrink',
  section: 'Nielsen · 3',
  title: p(
    'How can a penalty turn a small weight exactly to zero?',
    '惩罚项怎样把一个小权重变成精确的零？',
  ),
  intro: p(
    'Set aside the data gradient for one update. Compare proportional L2 decay with an L1 soft-threshold step at the same effective strength.',
    '先把这一步的数据梯度固定为零。在相同的有效强度下，对比 L2 的比例衰减和 L1 的软阈值一步。',
  ),
  control: p('Starting weight', '起始权重'),
  options: [scalar(0.05), scalar(0.4), scalar(-0.4)],
  needs: [],
  run(i) {
    const w = [0.05, 0.4, -0.4][i],
      strength = 0.1,
      l2 = w * (1 - strength),
      l1 = Math.sign(w) * Math.max(0, Math.abs(w) - strength)
    return {
      frames: [
        step(
          p('Shrink in proportion to size', '按自身大小衰减'),
          p(
            'Here ηλ/n = 0.1. The L2 penalty removes one tenth of the current weight. A nonzero weight keeps its sign in this step.',
            '这里 ηλ/n = 0.1。L2 去掉当前权重的十分之一，非零权重在这一步保留符号。',
          ),
          row('L2 coefficient', 'L2 系数', '1 − 0.1 = 0.9'),
          row('L2 result', 'L2 结果', w + ' × 0.9 = ' + fmt(l2)),
        ),
        step(
          p('Take away a fixed amount of magnitude', '从绝对值中扣固定量'),
          p(
            'An L1 proximal update reduces magnitude by 0.1. If that would pass zero, stop at zero. The bias in the parent experiment is exempt from both penalties.',
            'L1 近端更新让绝对值减少 0.1；若会穿过零，就停在零。原实验的偏置不受这两种惩罚。',
          ),
          row('Remaining magnitude', '剩余绝对值', 'max(0, ' + Math.abs(w) + ' − 0.1)'),
          row('L1 result', 'L1 结果', fmt(l1)),
        ),
      ],
      question: p(
        'What signed weight remains after this L1 step?',
        '这次 L1 更新后，带符号的权重是多少？',
      ),
      answers: [0, 0.3, -0.3].map(scalar),
      correct: i,
      reason: p(
        'The starting magnitude ' +
          Math.abs(w) +
          ' shrinks by at most 0.1. With its original sign the new weight is ' +
          fmt(l1) +
          '.',
        '起始绝对值 ' + Math.abs(w) + ' 最多减去 0.1，然后恢复原符号，得到 ' + fmt(l1) + '。',
      ),
    }
  },
}
export const bookOperators = [pooling, shrink]
