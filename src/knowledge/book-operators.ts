import type { ConceptNode } from './model'
import { fmt, panel, p, row, scalar, step } from './book-primitives'

const pooling: ConceptNode = {
  id: 'book-pool',
  section: 'Nielsen · 6',
  title: p('What survives when we keep just the biggest number?', '四个数只报最大的，会丢掉什么？'),
  intro: p(
    'Four neighboring squares score 4, 1, 0 and 2. Move the 4 to a different corner. If a friend hears only the biggest number, can they tell which corner it came from?',
    '相邻四格分别得 4、1、0、2 分。把 4 挪到另一个角。如果只把最大值报给朋友，他还能知道 4 原来在哪个角吗？',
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
          [panel('Block','原块',[v.slice(0,2),v.slice(2)]), panel('Row winners','每行最大',[[Math.max(v[0],v[1])],[Math.max(v[2],v[3])]])],
          p('Pick a winner in each row', '每行先挑一个大数'),
          p(
            `Look at just this square of four. The upper row gives ${Math.max(v[0], v[1])}, the lower row gives ${Math.max(v[2], v[3])}. Compare these two winners next.`,
            `只看这一小块四格。上面一行最大的数是 ${Math.max(v[0], v[1])}，下面一行是 ${Math.max(v[2], v[3])}。再把这两个数比一比。`,
          ),
          row('Top row', '上行', v.slice(0, 2).join('  ·  ')),
          row('Bottom row', '下行', v.slice(2).join('  ·  ')),
        ),
        step(
          [panel('Winning square','胜出格',[v.slice(0,2),v.slice(2)],[v.indexOf(max)]), panel('Output','输出',[[max]])],
          p('Pass along the winning score', '最后只传冠军的分数'),
          p(
            `Send ${max} onward and leave the location behind. This is max pooling. The first two arrangements put the 4 in different corners and give the same result. Try the third arrangement to see when the answer changes.`,
            `往下只传 ${max}，省掉它的位置，这叫最大池化。前两种摆法把 4 放在不同的角，结果相同。再试第三种，看看怎样才会改变答案。`,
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
  title: p('How could a little weight disappear in one step?', '同样是缩小，哪个办法能让小数一步归零？'),
  intro: p(
    'Draw a line of length 0.05. Try erasing a tenth of it, then try erasing up to 0.1 from a fresh copy. Which line survives? Here we let those rules alone change the weight for one step.',
    '画两条长 0.05 的线。一条擦掉自身的十分之一，另一条最多擦去 0.1，擦完就停。哪条还有剩？这一步先让样本带来的调整为零，只比较两种缩小权重的办法。',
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
          [panel('Weight','权重',[[w]]), panel('Take 10%','扣十分之一',[[w*0.1]]), panel('L2','L2',[[l2]])],
          p('Erase one tenth of what is there', '按比例擦掉十分之一'),
          p(
            `Removing 10% leaves 90%. Here the step size and penalty together give a fraction of 0.1. Multiply ${w} by 0.9 and its sign stays the same. This is the L2 update in our example.`,
            `擦掉 10% 就剩 90%。这次步长和惩罚强度合起来让权重缩小十分之一。把 ${w} 乘 0.9，正负号保留。这就是本例的 L2 更新。`,
          ),
          row('L2 coefficient', 'L2 系数', '1 − 0.1 = 0.9'),
          row('L2 result', 'L2 结果', w + ' × 0.9 = ' + fmt(l2)),
        ),
        step(
          [panel('Size','长度',[[Math.abs(w)]]), panel('Stop at 0','最多扣到零',[[Math.abs(l1)]]), panel('Signed','恢复符号',[[l1]])],
          p('Erase a fixed length and stop at zero', '固定擦去一段，擦到零就停'),
          p(
            `Start from length ${Math.abs(w)}. Subtract 0.1, stop at zero if necessary and put the original sign back. This L1 soft-threshold step can erase small weights completely. Both rules leave the bias alone here.`,
            `从长度 ${Math.abs(w)} 开始减去 0.1，最多减到 0，再恢复原来的正负号。这种 L1 软阈值更新能让小权重直接归零。本例的两种规则都跳过偏置。`,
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
