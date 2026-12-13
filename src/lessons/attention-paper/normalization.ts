import { citations } from './sources'
import { compareNormOrder, gains, normalizeRow, offsets } from './normalization-model'
import type { Frame, Pair, PaperNode } from './types'

const p = (en: string, zh: string): Pair => [en, zh]
const f = (v: number) => String(Number(v.toFixed(3)))
const list = (vs: readonly number[]) => '[' + vs.map(f).join(', ') + ']'
const same = (s: string): Pair => p(s, s)
const row = (en: string, zh: string, value: string) => ({ label: p(en, zh), value })
const frame = (title: Pair, detail: Pair, ...rows: Frame['rows']): Frame => ({ title, detail, rows })
const options: Pair[] = [
  p('A · x = [2, 1, −1]', 'A · x = [2, 1, −1]'),
  p('B · x = [0, 2, −1]', 'B · x = [0, 2, −1]'),
  p('A · zero sublayer update', 'A · 将子层更新置零'),
]
const normOrder: PaperNode = {
  view: { figure: () => import('./NormOrderFigure').then(m => m.NormOrderFigure) },
  sources: [citations.postNorm, citations.annotated],
  id: 'norm-order',
  section: '§3.1 · Add & Norm',
  title: p(
    'What changes if normalization moves before the sublayer?',
    '把归一化移到子层前面，同一个数会变成什么？',
  ),
  intro: p(
    'Two cooks use the same recipe. One adjusts the seasoning after mixing, the other seasons just one ingredient first. Does the order matter? Watch the middle number as we adjust a row to a common scale, called LayerNorm (LN). Compare one step at prediction time. Try switching the update off.',
    '两位厨师用同一个配方，一位拌匀后调味，另一位只给其中一种食材先调味。顺序重要吗？这里的「调味」是把一行数调到统一尺度，叫层归一化（LN）。看预测时这一步的中间一格，再试着把更新关掉。',
  ),
  control: p('Shared input and update', '两侧共用的输入与更新'),
  options,
  needs: [
    {
      id: 'norm-affine',
      ask: p(
        'How do γ and β turn a standardized number back into an output coordinate?',
        '标准化之后，γ、β 怎么把这个数变成输出坐标？',
      ),
      choiceFor: (i) => i,
      apply(i) {
        const t = compareNormOrder(i)
        return p(
          'The post-norm row is ' +
            list(t.postSum) +
            '. Its middle standardized value ' +
            f(t.post.standardized[1]) +
            ' is multiplied by 2 then shifted by −0.5 to give ' +
            f(t.post.result[1]) +
            '.',
          '后归一化要处理的行是 ' +
            list(t.postSum) +
            '。中间一格标准化后为 ' +
            f(t.post.standardized[1]) +
            '，乘 2 再减 0.5，得到 ' +
            f(t.post.result[1]) +
            '。',
        )
      },
    },
    {
      id: 'norm-shortcut',
      ask: p('Which number crosses the skip connection unchanged?', '捷径原样传过来的是哪个数？'),
      choiceFor: (i) => i,
      apply(i) {
        const t = compareNormOrder(i)
        return p(
          'Both skips carry the original middle coordinate ' +
            t.input[1] +
            '. Post-norm adds ' +
            f(t.postUpdate[1]) +
            ' before LN; pre-norm adds ' +
            f(t.preUpdate[1]) +
            ' from F(LN(x)).',
          '两条捷径都传递原行的中间值 ' +
            t.input[1] +
            '。后归一化先接收更新 ' +
            f(t.postUpdate[1]) +
            ' 再过 LN；前归一化接收 F(LN(x)) 给出的更新 ' +
            f(t.preUpdate[1]) +
            '。',
        )
      },
    },
  ],
  run(i) {
    const t = compareNormOrder(i)
    const correct = '(' + f(t.post.result[1]) + ', ' + f(t.preSum[1]) + ')'
    const swapped = '(' + f(t.preSum[1]) + ', ' + f(t.post.result[1]) + ')'
    return {
      frames: [
        frame(
          p('Follow just the middle box',
            '只跟着中间一格走'),
          p(
            `Our practice rule for [a,b,c] is F = [max(0,b+1), max(0,a−1), −c/2]. ${t.enabled ? 'For the middle box take the first number minus one and keep zero if that is larger.' : 'We switched F off, so its three changes are all zero.'} Both paths use our simplified LN, with the same scale γ and shift β for each box.`,
            `给 [a,b,c] 设一条练习规则 F = [max(0,b+1), max(0,a−1), −c/2]。${t.enabled ? '看中间格的改动，取第一格减 1，小于零就填零。' : '这次关掉 F，三格的改动都是零。'}两边共用教学版 LN，每一格用同样的缩放 γ 和平移 β。`,
          ),
          row('One token row x', '一个词元的行 x', list(t.input)),
          row('γ · per-feature scale', 'γ · 每格缩放', list(gains)),
          row('β · per-feature shift', 'β · 每格平移', list(offsets)),
        ),
        frame(
          p('Follow the paper · normalize the sum', '沿原论文路线 · 对相加后的行归一化'),
          p(
            `The 2017 paper first adds the change. In the middle box we get ${t.input[1]} + ${f(t.postUpdate[1])} = ${f(t.postSum[1])}. Only now do we adjust the whole row with LN. The middle becomes ${f(t.post.result[1])}. In symbols, LN(x + F(x)).`,
            `2017 年论文先加改动。中间一格是 ${t.input[1]} + ${f(t.postUpdate[1])} = ${f(t.postSum[1])}。这时才用 LN 调整整行，中间变为 ${f(t.post.result[1])}。顺序写成 LN(x + F(x))。`,
          ),
          row('Update F(x)', '更新 F(x)', list(t.postUpdate)),
          row('Sum x + F(x)', '和 x + F(x)', list(t.postSum)),
          row('Post-norm output', '后归一化输出', list(t.post.result)),
        ),
        frame(
          p('Follow the annotated code · normalize before F', '沿注释版代码 · 先归一化再进 F'),
          p(
            `Harvard’s Annotated Transformer code first adjusts only the input to F. Add its new change to the original middle box, ${t.input[1]} + ${f(t.preUpdate[1])} ≈ ${f(t.preSum[1])}. That is x + F(LN(x)). We stop before the final LN at the end of the stack.`,
            `哈佛《Annotated Transformer》的代码先调整送给 F 的一份。把新改动加到原来的中间格，${t.input[1]} + ${f(t.preUpdate[1])} ≈ ${f(t.preSum[1])}。顺序写成 x + F(LN(x))。这里先停下，整组层末尾还有一次 LN。`,
          ),
          row('Input to F now', '现在送入 F', list(t.pre.result)),
          row('Update F(LN(x))', '更新 F(LN(x))', list(t.preUpdate)),
          row('Pre-norm output', '前归一化输出', list(t.preSum)),
        ),
      ],
      question: p(
        'Read the middle coordinate. What is (paper output, annotated-code output)?',
        '只读中间一格，按（原论文输出，注释版代码输出）排列，结果是哪一对？',
      ),
      answers: [same(swapped), same(correct)],
      correct: 1,
      reason: p(
        'For x = ' +
          list(t.input) +
          ', LN(x + F(x)) yields ' +
          f(t.post.result[1]) +
          ' in the middle; x + F(LN(x)) yields ' +
          f(t.preSum[1]) +
          '. ' +
          (t.enabled
            ? 'The normalization sees different rows, and the sublayer reads different inputs.'
            : 'With updates disabled these become LN(x) and x.'),
        '在 x = ' +
          list(t.input) +
          ' 时，LN(x + F(x)) 的中间值为 ' +
          f(t.post.result[1]) +
          '，x + F(LN(x)) 的中间值为 ' +
          f(t.preSum[1]) +
          '。' +
          (t.enabled
            ? '交换顺序会同时改变归一化所见的行和子层接收的输入。'
            : '更新置零后，两条路分别输出 LN(x) 和 x。'),
      ),
    }
  },
}
const normAffine: PaperNode = {
  view: { figure: () => import('./Normalize').then(m => m.NormRow) },
  sources: [citations.postNorm, citations.norm],
  id: 'norm-affine',
  section: '§3.1 · LayerNorm',
  title: p('Which gain and shift belong to my coordinate?', '我的坐标要乘哪个 γ、加哪个 β？'),
  intro: p(
    'Give each box two dials of its own. One multiplies the number and the other adds a fixed amount. After we put the row on a common scale, can the middle box still end up negative? Set all multipliers to 1 and additions to 0 to compare.',
    '给每格配两个旋钮，一个管乘多少，一个管再加多少。把一行数调到相同尺度后，中间格还能变成负数吗？试试把乘数都调成 1、加数都调成 0，看看差别。',
  ),
  control: p('Residual sum and affine parameters', '残差和与仿射参数'),
  options: [...options, p('A · reset γ to 1 and β to 0', 'A · γ 归 1、β 归 0')],
  needs: [
    {
      id: 'spread',
      ask: p(
        'Before applying γ and β, how do the other features affect my coordinate?',
        '乘 γ、加 β 之前，同一行的其他特征怎样影响我的坐标？',
      ),
      apply(i) {
        const t = compareNormOrder(i === 3 ? 0 : i)
        return p(
          'For this row ' +
            list(t.postSum) +
            ', the middle value is centered with mean ' +
            f(t.post.mean) +
            ' and divided by ' +
            f(t.post.divisor) +
            ', giving ' +
            f(t.post.standardized[1]) +
            '.',
          '这行是 ' +
            list(t.postSum) +
            '。中间值减去本行均值 ' +
            f(t.post.mean) +
            '，再除以 ' +
            f(t.post.divisor) +
            '，得到 ' +
            f(t.post.standardized[1]) +
            '。',
        )
      },
    },
  ],
  run(i) {
    const values = compareNormOrder(i === 3 ? 0 : i).postSum
    const g = i === 3 ? ([1, 1, 1] as const) : gains,
      b = i === 3 ? ([0, 0, 0] as const) : offsets
    const n = normalizeRow(values, g, b)
    const quiz = [0, 1, 2].map((j) => same(f(n.result[j])))
    return {
      frames: [
        frame(
          p('Center and scale a single row', '只在当前一行里求中心和尺度'),
          p(
            `Use only these three numbers. Subtract their mean ${f(n.mean)} from ${f(values[1])} and divide by ${f(n.divisor)} to get about ${f(n.standardized[1])}. The divisor is √(variance + 0.000001). Variance averages the squared differences from the mean. The tiny extra keeps us from dividing by zero.`,
            `只用这一行的三个数。中间的 ${f(values[1])} 减去平均数 ${f(n.mean)}，再除以 ${f(n.divisor)}，约得 ${f(n.standardized[1])}。除数是 √(方差 + 0.000001)。每格和均值的差先平方再平均，就得到方差。加一点点是为避免除以零。`,
          ),
          row('Input row', '输入行', list(values)),
          row('Mean · divisor', '均值 · 除数', f(n.mean) + ' · ' + f(n.divisor)),
          row('Standardized row', '标准化结果', list(n.standardized)),
        ),
        frame(
          p('Use the two dials for this box',
            '用这一格自己的两个旋钮'),
          p(
            `Take the middle multiplier γ = ${g[1]} and addition β = ${b[1]}. Its output is about ${f(n.result[1])}. Each box j learns its own pair, giving yⱼ = γⱼ × standardizedⱼ + βⱼ. We round only after calculating.`,
            `取中间格的乘数 γ = ${g[1]} 和加数 β = ${b[1]}，最后得到约 ${f(n.result[1])}。第 j 格能学到自己的一对数，写成 yⱼ = γⱼ × 标准化值ⱼ + βⱼ。这里只在显示时取近似值。`,
          ),
          ...n.result.map((v, j) =>
            row(
              'Feature ' + (j + 1),
              '特征 ' + (j + 1),
              g[j] + ' × (' + f(n.standardized[j]) + ') + (' + b[j] + ') ≈ ' + f(v),
            ),
          ),
        ),
      ],
      question: p(
        'What value leaves the middle feature after its own gain and shift?',
        '使用中间一格自己的缩放和平移后，输出是多少？',
      ),
      answers: quiz,
      correct: 1,
      reason: p(
        'Middle feature: ' +
          g[1] +
          ' × (' +
          f(n.standardized[1]) +
          ') + (' +
          b[1] +
          ') ≈ ' +
          f(n.result[1]) +
          '. Each slot uses its own parameters.',
        '中间一格：' +
          g[1] +
          ' × (' +
          f(n.standardized[1]) +
          ') + (' +
          b[1] +
          ') ≈ ' +
          f(n.result[1]) +
          '。这里的缩放和平移按格取值。',
      ),
    }
  },
}
const normShortcut: PaperNode = {
  view: { figure: () => import('./Normalize').then(m => m.Shortcut) },
  sources: [citations.postNorm, citations.shortcut],
  id: 'norm-shortcut',
  section: '§3.1 · Residual',
  title: p('Does the skip preserve x when the update changes?', '支路更新会改变捷径上传的 x 吗？'),
  intro: p(
    'Make a copy of a row of numbers. One copy goes straight to the finish. The other goes to a machine that suggests a change for each box. What happens if it suggests zero everywhere? Turn the update off to find out.',
    '把一行数抄成两份。一份直达终点，一份交给机器，让它建议每格改多少。如果它建议每格都改零，终点会收到什么？把更新关掉试试。',
  ),
  control: p('Input and update branch', '输入与更新支路'),
  options,
  needs: [
    {
      id: 'vector',
      ask: p(
        'Why must both wires have the same ordered feature slots?',
        '为什么两根线需要有相同顺序的特征格？',
      ),
      apply(i) {
        const t = compareNormOrder(i)
        return p(
          'Here the middle input ' +
            t.input[1] +
            ' must meet the middle update ' +
            f(t.postUpdate[1]) +
            '. Their sum is ' +
            f(t.postSum[1]) +
            '.',
          '这里中间一格输入 ' +
            t.input[1] +
            ' 要接中间一格更新 ' +
            f(t.postUpdate[1]) +
            '，相加得到 ' +
            f(t.postSum[1]) +
            '。',
        )
      },
    },
  ],
  run(i) {
    const t = compareNormOrder(i),
      answer = f(t.postSum[1])
    return {
      frames: [
        frame(
          p('Separate the two signals', '拆开两条信号'),
          p(
            `The direct wire carries the original middle number, ${t.input[1]}. The other wire carries the proposed change F(x). ${t.enabled ? 'For the middle change, subtract 1 from the first box and keep the larger of that result and 0.' : 'With the machine off, all changes are zero.'}`,
            `直连的那份保留中间的 ${t.input[1]}。另一路带来建议的改动 F(x)。${t.enabled ? '算中间格的改动时，用第一格减 1，再跟 0 比，取大的那个。' : '机器关了，每格的改动都是零。'}`,
          ),
          row('Skip', '捷径', list(t.input)),
          row('Update', '更新', list(t.postUpdate)),
        ),
        frame(
          p('Add matching coordinates', '逐格相加'),
          p(
            `Add the middle numbers to get ${answer}. The shortcut alone passes every extra 1 straight through. If the update also changes, add its effect to that 1 for the total rate of change. A later LayerNorm can still change the sum.`,
            `两路的中间格相加得到 ${answer}。单看捷径，输入多 1 就传过去 1。如果更新也跟着变，总变化率还得加上它的贡献。后面若有层归一化，这个和还会变。`,
          ),
          row(
            'Middle skip + middle update',
            '中间一格的捷径 + 更新',
            t.input[1] + ' + ' + f(t.postUpdate[1]) + ' = ' + answer,
          ),
          row('Complete sum', '完整的和', list(t.postSum)),
        ),
      ],
      question: p(
        'At the add junction, which value occupies the middle feature?',
        '加法接点的中间一格最后是多少？',
      ),
      answers: [same(answer), same(f(t.postSum[1] + 1))],
      correct: 0,
      reason: p(
        'The unchanged skip carries ' +
          t.input[1] +
          '. Its matching update adds ' +
          f(t.postUpdate[1]) +
          ', leaving ' +
          answer +
          ' at the junction.',
        '捷径原样携带 ' +
          t.input[1] +
          '，对应支路更新贡献 ' +
          f(t.postUpdate[1]) +
          '，加法点读出 ' +
          answer +
          '。',
      ),
    }
  },
}
export const normNodes = [normOrder, normAffine, normShortcut]
