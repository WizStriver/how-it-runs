import type { ConceptNode } from './model'
import { fmt, p, row, scalar, step } from './book-primitives'

const window: ConceptNode = {
  id: 'book-window',
  section: 'Nielsen · 6',
  title: p('What changes when a filter slides one square?', '滤镜平移一格，究竟换了什么？'),
  intro: p(
    'Treat a row of four pixels as four measurements of brightness. Slide the same two weights across it and watch which measurements they read.',
    '把四个像素看成四个亮度读数。用同一对权重沿这一行平移，观察每次读到的两个数。',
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
          p('Place the window', '定位窗口'),
          p(
            'The row has four entries. A two-entry window has three complete placements, starting at 0, 1 and 2.',
            '一行有四格，两格宽的窗口能完整放下三次，起点分别为 0、1、2。',
          ),
          row('Image row', '图像的一行', '[1, 3, 2, 6]'),
          row('Visible pair', '当前窗口', '[' + a + ', ' + b + ']'),
        ),
        step(
          p('Apply the same weights', '使用同一对权重'),
          p(
            'The weight −1 subtracts the left brightness and +1 adds the right. A positive response signals increasing brightness across this pair.',
            '左边亮度乘 −1，右边乘 +1。响应为正说明从左到右变亮。',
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
  title: p('How can five rows of pixels enter one row of numbers?', '五行像素怎样变成一行输入数？'),
  intro: p(
    'Trace one lit pixel in a five-row, three-column display. Save the order so the same wire always represents the same location.',
    '在五行三列的显示格里追踪一个亮点。固定读数顺序，让同一根输入线始终对应同一个位置。',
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
          p('Read complete rows from the top', '从上往下读完整行'),
          p(
            'Read from left to right, then move down. Every complete earlier row contributes three entries.',
            '先从左往右读完一行，再移到下一行。前面每一整行占三格。',
          ),
          row('Complete earlier rows', '之前的完整行', r - 1),
          row('Slots already passed', '已经越过的格数', r - 1 + ' × 3 = ' + (r - 1) * 3),
        ),
        step(
          p('Locate the bright entry', '找到亮点所在格'),
          p(
            'Add the one-based column to the number of entries in earlier rows. All other input slots stay zero.',
            '把列号（从 1 开始）加到之前的格数上。其余输入格仍为零。',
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
  title: p('How do two switches select only the middle?', '两道开关怎样只选中间一段？'),
  intro: p(
    'Imagine a light that should be on between positions 2 and 5. One switch turns on at the beginning; a second cancels it at the end.',
    '要让灯只在位置 2 和 5 之间亮起，可以让第一道开关在起点打开，第二道开关在终点抵消第一道。',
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
          p('Turn on after the left edge', '越过左边界时打开'),
          p(
            'The left switch stays on at every later position, even beyond the interval.',
            '左开关在越过起点后一直打开，即使已经出了目标区间。',
          ),
          row('Left · x ≥ 2', '左 · x ≥ 2', a, a),
          row('Right · x ≥ 5', '右 · x ≥ 5', b, b),
        ),
        step(
          p('Cancel the right tail', '抵消右侧的尾巴'),
          p(
            'Subtract the right switch. Before both edges and after both edges, the two readings agree and cancel.',
            '减去右开关。在两道边界之前和之后，两次读数相同，因而相互抵消。',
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
  title: p('Which cases could change the conclusion?', '哪些样本能改变结论？'),
  intro: p(
    'Two classifiers give identical answers on common requests. They disagree on a rare request. Track what happens when that request enters the measured sample.',
    '两个分类器在常见请求上给出相同答案，只在罕见请求上有分歧。看看罕见请求有没有进入实际测量的样本。',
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
          p('Separate the cases before counting', '先分清哪类样本'),
          p(
            'Both models are correct on common cases. Only A is correct on rare ones.',
            '常见样本上两者都答对。罕见样本上只有 A 答对。',
          ),
          row('Common', '常见', common, common / 10),
          row('Rare', '罕见', rare, rare / 10),
        ),
        step(
          p('Evaluate the same ten requests', '在同样十个请求上计分'),
          p(
            'Count successes before dividing by the total. If no rare case is observed, these data cannot distinguish the two models.',
            '先数成功次数，再除以总数。没观测到罕见样本时，这批数据无法区分两个模型。',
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
