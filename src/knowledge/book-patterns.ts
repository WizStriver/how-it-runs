import type { ConceptNode } from './model'
import { fmt, panel, p, row, scalar, step } from './book-primitives'

const window: ConceptNode = {
  id: 'book-window',
  section: 'Nielsen · 6',
  title: p('Which way does this row get brighter?', '沿着这一排灯往右走，哪里变亮了？'),
  intro: p(
    'Four lights have brightness readings 1, 3, 2 and 6. Cover all but two neighbors. The first pair gets brighter by 3 − 1 = 2. Slide the opening one place. Does the next pair still get brighter?',
    '四盏灯的亮度依次是 1、3、2、6。用纸挡住，只露出相邻两盏。第一对往右亮了 3 − 1 = 2。纸往右挪一格，下一对也会变亮吗？',
  ),
  control: p('Start of the two-pixel window', '两格窗口的起点'),
  options: [scalar(0), scalar(1), scalar(2)],
  needs: [
    {
      id: 'dot',
      ask: p(
        'How do two matching pixel–weight pairs produce one response?',
        '两个像素与对应权重配对后怎样合成一个响应？',
      ),
      apply: (i) =>
        p(
          'At offset ' +
            i +
            ' the adjacent readings are ' +
            [1, 3, 2][i] +
            ' and ' +
            [3, 2, 6][i] +
            '. Multiplying by [−1, 1] and adding gives ' +
            [2, -1, 4][i] +
            '.',
          '偏移 ' +
            i +
            ' 时，亮度为 ' +
            [1, 3, 2][i] +
            '、' +
            [3, 2, 6][i] +
            '。与 [−1, 1] 配对相乘再相加，结果为 ' +
            [2, -1, 4][i] +
            '。',
        ),
    },
  ],
  run(i) {
    const pixels = [1, 3, 2, 6],
      a = pixels[i],
      b = pixels[i + 1]
    return {
      frames: [
        step(
          [panel('Image','图像',[pixels],[i,i+1]), panel('Pair','选中',[[a,b]])],
          p('Find the two uncovered lights', '先看露出来的两盏'),
          p(
            `Slide one place at a time. Four lights give just three neighboring pairs, starting at 0, 1 or 2. At start ${i} the left reading is ${a} and the right is ${b}.`,
            `每次往右挪一格。四盏灯能组成三对邻居，从 0、1 或 2 开始。现在从 ${i} 开始，左边读到 ${a}，右边读到 ${b}。`,
          ),
          row('Image row', '图像的一行', '[1, 3, 2, 6]'),
          row('Visible pair', '当前窗口', '[' + a + ', ' + b + ']'),
        ),
        step(
          [panel('Pair','所选两格',[[a,b]]), panel('× [−1, 1]','× [−1, 1]',[[-a,b]]), panel('Sum','合计',[[b-a]])],
          p('Use right minus left every time', '每一对都用右边减左边'),
          p(
            'Subtracting the left value means multiplying it by −1. Keep the right value by multiplying it by 1. Reuse the same pair of weights [−1, 1] in every window. A negative answer means it got darker.',
            '要减去左边的值，就把它乘 −1。右边原样保留，乘 1。每个窗口都用同一对权重 [−1, 1]，这就是一个小滤波器。结果为负，说明往右变暗了。',
          ),
          row('Weighted pixels', '加权后的像素', fmt(-a) + ' + ' + b),
          row('Filter response', '滤镜响应', b - a),
        ),
      ],
      question: p('What is the signed response at this placement?', '当前窗口的带符号响应是多少？'),
      answers: [2, -1, 4].map(scalar),
      correct: i,
      reason: p(
        'The filter stays [−1, 1]; the sampled pair moves. At offset ' +
          i +
          ' the response is −' +
          a +
          ' + ' +
          b +
          ' = ' +
          (b - a) +
          '.',
        '权重始终是 [−1, 1]，移动的是读取位置。偏移 ' +
          i +
          ' 时响应为 −' +
          a +
          ' + ' +
          b +
          ' = ' +
          (b - a) +
          '。',
      ),
    }
  },
}
const pixel: ConceptNode = {
  id: 'book-pixel',
  section: 'Nielsen · 1, 6',
  title: p('Where did the bright dot go?', '把画面排成一行，亮点去哪了？'),
  intro: p(
    'Draw five rows of three squares. Light only the first square of row 3. When you read the whole picture like a book, is the bright dot in slot 3 or slot 7? Try moving it.',
    '画五行格子，每行三格。只点亮第三行的第一格。像读书一样按行往下读，这个亮点在第 3 格还是第 7 格？再换个位置试试。',
  ),
  control: p('Lit pixel · row, column (count from 1)', '亮点的行、列（从 1 数起）'),
  options: [scalar('(1, 3)'), scalar('(3, 1)'), scalar('(5, 2)')],
  needs: [
    {
      id: 'vector',
      ask: p(
        'Why does a number’s slot matter when I flatten an image?',
        '为什么把图像展平之后，读数的格位还很重要？',
      ),
      apply: (i) =>
        p(
          'The lit value 1 goes in slot ' +
            [3, 7, 14][i] +
            ' of fifteen. Moving it to another slot would light a different location.',
          '这个值 1 属于十五格中的第 ' + [3, 7, 14][i] + ' 格。把它挪到其他格会点亮图中另一个位置。',
        ),
    },
  ],
  run(i) {
    const [r, c] = [
        [1, 3],
        [3, 1],
        [5, 2],
      ][i],
      slot = (r - 1) * 3 + c
    return {
      frames: [
        step(
          [panel('Picture','原图',Array.from({length:5},(_,y)=>Array.from({length:3},(_,x)=>Number(x+1===c&&y+1===r))),[slot-1]), panel('Row','当前行',[[1,2,3]],[c-1])],
          p('Count the rows you passed', '先数前面跳过了几格'),
          p(
            `Count rows and columns from 1. The dot sits in row ${r}. Before it there are ${r - 1} whole rows of three squares. Those rows fill the first ${3 * (r - 1)} slots.`,
            `行和列都从 1 数起。亮点在第 ${r} 行，前面有 ${r - 1} 个完整行。每行三格，这些行占去 ${3 * (r - 1)} 格。`,
          ),
          row('Complete earlier rows', '之前的完整行', r - 1),
          row('Slots already passed', '已经越过的格数', r - 1 + ' × 3 = ' + (r - 1) * 3),
        ),
        step(
          [panel('Slot','格号',[[slot]]), panel('Ordered positions','按顺序从 1 数起',[Array.from({length:15},(_,k)=>Number(k+1===slot))],[slot-1])],
          p('Count across the current row', '再从这行左边数到亮点'),
          p(
            `Go ${c} places into this row. Put a 1 in slot ${slot} and 0 everywhere else. Keeping the order fixed lets the same input wire stand for the same point in every picture.`,
            `这一行再数 ${c} 格。把第 ${slot} 格写成 1，其余都写 0。每次都按同样的顺序排，下一张图的同一根输入线才会接到同一个位置。`,
          ),
          row('One-based slot', '第几格', (r - 1) * 3 + ' + ' + c + ' = ' + slot),
          row(
            'Flattened input',
            '展平的一行',
            Array.from({ length: 15 }, (_, n) => (n === slot - 1 ? 1 : 0)).join(' '),
          ),
        ),
      ],
      question: p('Which input slot receives the 1?', '哪个输入格收到 1？'),
      answers: [3, 7, 14].map(scalar),
      correct: i,
      reason: p(
        'Row ' + r + ', column ' + c + ' maps to slot (' + r + ' − 1) × 3 + ' + c + ' = ' + slot + '.',
        '第 ' + r + ' 行、第 ' + c + ' 列对应格位 (' + r + ' − 1) × 3 + ' + c + ' = ' + slot + '。',
      ),
    }
  },
}
const interval: ConceptNode = {
  id: 'book-interval',
  section: 'Nielsen · 4',
  title: p('How can a light mark only the middle of a path?', '怎样让灯只在走廊中段亮？'),
  intro: p(
    'A floor light should come on at tile 2 and go out as soon as you reach tile 5. Try standing on tiles 1, 3 and 6. Can two switches that each stay on do this job?',
    '走到第 2 格时地灯要亮，到第 5 格就要灭。站在第 1、3、6 格分别试试。手里只有两个一开就不再关的开关，能做到吗？',
  ),
  control: p('Probe position x', '探测位置 x'),
  options: [1, 3, 6].map(scalar),
  needs: [
    {
      id: 'book-sigmoid',
      ask: p(
        'How could a smooth neuron approximate one of these switches?',
        '平滑神经元怎样近似其中一道开关？',
      ),
      apply: (i) =>
        p(
          'Here x = ' +
            [1, 3, 6][i] +
            '. A sigmoid centered at 2 gives a soft left edge; a steeper slope makes it resemble the hard test x ≥ 2.',
          '这里 x = ' +
            [1, 3, 6][i] +
            '。以 2 为中心的 sigmoid 给出柔和的左边界；加大陡度，它会更像 x ≥ 2 的硬开关。',
        ),
    },
  ],
  run(i) {
    const x = [1, 3, 6][i],
      a = Number(x >= 2),
      b = Number(x >= 5)
    return {
      frames: [
        step(
          [panel('Tiles','地砖',[[1,2,3,4,5,6]],[x-1]), panel('Switches','开关',[[a,b]])],
          p('Read both switches', '先分别读两个开关'),
          p(
            `Mark a switch 1 once you reach its tile and 0 before you get there. The first changes at 2 and the second at 5. At tile ${x} the readings are ${a} and ${b}.`,
            `还没走到开关所在的格子就记 0，一到就记 1。第一个开关设在 2，第二个设在 5。走到第 ${x} 格时，两个读数是 ${a} 和 ${b}。`,
          ),
          row('Left · x ≥ 2', '左 · x ≥ 2', a, a),
          row('Right · x ≥ 5', '右 · x ≥ 5', b, b),
        ),
        step(
          [panel('On from 2','从 2 起亮',[[0,1,1,1,1,1]],[x-1]), panel('Subtract from 5','从 5 起减',[[0,0,0,0,1,1]],[x-1]), panel('Light','亮度',[[0,3,3,3,0,0]],[x-1])],
          p('Subtract the second switch', '用第一个读数减去第二个'),
          p(
            'Before tile 2 we get 0 − 0. From tile 5 onward we get 1 − 1. Only the middle gives 1 − 0 = 1. Multiply by 3 to set the lamp brightness when it is on.',
            '第 2 格前是 0 − 0，从第 5 格起是 1 − 1。只有中间是 1 − 0 = 1。再乘 3，就能把灯亮时的亮度设成 3。',
          ),
          row('Left − right', '左 − 右', a + ' − ' + b + ' = ' + (a - b)),
          row('Contribution at height 3', '高度为 3 时的贡献', 3 * (a - b)),
        ),
      ],
      question: p('What does this interval contribute at height 3?', '这个高度为 3 的区间贡献多少？'),
      answers: [scalar(0), scalar(3)],
      correct: a - b,
      reason: p(
        'At x = ' +
          x +
          ', the two switches read ' +
          a +
          ' and ' +
          b +
          '. Multiply their difference by three to get ' +
          3 * (a - b) +
          '.',
        '在 x = ' +
          x +
          '，两道开关读数是 ' +
          a +
          ' 和 ' +
          b +
          '。两者的差乘以 3，得到 ' +
          3 * (a - b) +
          '。',
      ),
    }
  },
}
const counted: ConceptNode = {
  id: 'book-sample',
  section: 'Nielsen · 3, 6, Appendix',
  title: p('Can two perfect scores hide a difference?', '两个满分，水平就一定一样吗？'),
  intro: p(
    'Give two helpers ten requests. Both handle the easy ones. Only A can handle a rare request. Start with zero rare requests, then slip one into the same set of ten. Will they still tie?',
    '给两位助手十个请求。常见请求两人都能处理，少见的只有 A 会。先给十个常见请求，再把其中一个换成少见的。还能打平吗？',
  ),
  control: p('Rare cases in ten measured requests', '十个实测请求中的罕见请求数'),
  options: [0, 1, 4].map(scalar),
  needs: [],
  run(i) {
    const rare = [0, 1, 4][i],
      common = 10 - rare
    return {
      frames: [
        step(
          [panel('Rare = 1','少见记 1',[Array.from({length:10},(_,k)=>Number(k>=common))]), panel('Count','有几个',[[rare]])],
          p('Count which requests made it in', '看看这十个请求里有什么'),
          p(
            `We kept the total at ten. With ${rare} rare requests, there are 10 − ${rare} = ${common} common ones. Both helpers start with those ${common} correct answers.`,
            `总数一直是十个。其中 ${rare} 个少见，常见的就有 10 − ${rare} = ${common} 个。两人都先答对这 ${common} 个。`,
          ),
          row('Common', '常见', common, common / 10),
          row('Rare', '罕见', rare, rare / 10),
        ),
        step(
          [panel('A · B','A · B',[Array(10).fill(1),Array.from({length:10},(_,k)=>Number(k<common))]), panel('Totals','合计',[[10],[common]])],
          p('Give each answer one point', '每答对一个，正确率增加多少？'),
          p(
            `Each of ten requests is worth 10 percentage points. B misses ${rare}, so A leads by ${rare * 10} points. A tie on common requests alone tells us nothing about the rare ones.`,
            `十个请求里每答对一个，正确率就多 10 个百分点。B 错了 ${rare} 个，A 就领先 ${rare * 10} 个百分点。只拿常见请求考出了平手，仍然无法判断两人处理少见请求的本领。`,
          ),
          row('A · accuracy', 'A · 正确率', '10 / 10 = 100%'),
          row('B · accuracy', 'B · 正确率', common + ' / 10 = ' + common * 10 + '%', common / 10),
        ),
      ],
      question: p('How many more observed cases does A get right?', '在实测样本中，A 比 B 多答对几个？'),
      answers: [0, 1, 4].map(scalar),
      correct: i,
      reason: p(
        'Of ten measured requests, ' +
          rare +
          ' distinguish the rules. A has ' +
          rare +
          ' extra successes.',
        '十个实测请求中，有 ' + rare + ' 个能把规则区分开，A 因而多答对 ' + rare + ' 个。',
      ),
    }
  },
}
export const bookPatterns = [window, pixel, interval, counted]
