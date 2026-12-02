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
export const normalizationSources = {
  paper: 'https://arxiv.org/html/1706.03762#S3.SS1',
  annotated: 'https://nlp.seas.harvard.edu/annotated-transformer/#encoder-and-decoder-stacks',
  norm: 'https://arxiv.org/abs/1607.06450',
}
const normOrder: PaperNode = {
  view: { figure: () => import('./NormOrderFigure').then(m => m.NormOrderFigure) },
  id: 'norm-order',
  section: '§3.1 · Add & Norm',
  title: p(
    'What changes if normalization moves before the sublayer?',
    '把归一化移到子层前面，同一个数会变成什么？',
  ),
  intro: p(
    'The 2017 paper puts LayerNorm (LN) after the residual sum. Harvard’s Annotated Transformer code normalizes the input to the sublayer instead and includes a final normalization after the stack. Compare one sublayer at inference time, before any final stack normalization. The same teaching LayerNorm is used on both sides.',
    '2017 年原论文在残差求和后做层归一化（LN）。Harvard 的 Annotated Transformer 代码先归一化送给子层的输入，整个堆栈末尾另做一次归一化。这里比较推理时的单个子层，尚未经过堆栈末尾的归一化，两侧使用同一个教学版 LN。',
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
          p('Hold the input, sublayer and parameters fixed', '固定输入、子层与参数'),
          p(
            t.enabled
              ? 'For a row [a,b,c] use F = [max(0,b+1), max(0,a−1), −c/2]. The gate makes the update depend on its input. Both paths use the same per-feature gains and shifts.'
              : 'Set F(v) to [0,0,0] for every v. This isolates what the unchanged skip delivers at the add junction and what happens afterward.',
            t.enabled
              ? '对 [a,b,c]，用子层 F = [max(0,b+1), max(0,a−1), −c/2]。这个门让更新随输入变化。两条路线使用相同的逐特征缩放和平移。'
              : '把所有输入的 F(v) 都置成 [0,0,0]，就能看清捷径送到加法处的值，以及加法之后还发生什么。',
          ),
          row('One token row x', '一个词元的行 x', list(t.input)),
          row('γ · per-feature scale', 'γ · 每格缩放', list(gains)),
          row('β · per-feature shift', 'β · 每格平移', list(offsets)),
        ),
        frame(
          p('Follow the paper · normalize the sum', '沿原论文路线 · 对相加后的行归一化'),
          p(
            'F reads the unnormalized input x. Add its update to the original x coordinate by coordinate, then apply LN across that one summed row.',
            'F 读取未经归一化的 x，按坐标把更新加回原始 x，再对这行和向量做 LN。',
          ),
          row('Update F(x)', '更新 F(x)', list(t.postUpdate)),
          row('Sum x + F(x)', '和 x + F(x)', list(t.postSum)),
          row('Post-norm output', '后归一化输出', list(t.post.result)),
        ),
        frame(
          p('Follow the annotated code · normalize before F', '沿注释版代码 · 先归一化再进 F'),
          p(
            'Only the branch entering F reads LN(x). The skip still carries the original x. It meets the update at the final addition.',
            '只有进入 F 的支路读取 LN(x)。捷径仍携带原始 x，最后和支路更新相加。',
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
  id: 'norm-affine',
  section: '§3.1 · LayerNorm',
  title: p('Which gain and shift belong to my coordinate?', '我的坐标要乘哪个 γ、加哪个 β？'),
  intro: p(
    'First standardize one token’s feature row. Then each feature j has its own learned gain γⱼ and shift βⱼ. The same parameter vectors are reused for each token in this layer. Compare a calibrated row with the usual initial gains of one and shifts of zero.',
    '先将一个词元的特征行标准化。每一格 j 都有自己的可学习缩放 γⱼ 和平移 βⱼ。同一层中，各个词元复用这两组参数。可以把设定好缩放、平移的示例与常见的全 1、全 0 初始化对照。',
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
            'Subtract this row’s mean from each feature. Divide by √(variance + ε), using the mean squared deviation and ε = 0.000001 in this demonstration. The calculation never mixes different tokens.',
            '每格先减去这行均值，再除以 √(方差 + ε)。本例方差取偏差平方的均值，ε = 0.000001。这一步没有混合不同词元。',
          ),
          row('Input row', '输入行', list(values)),
          row('Mean · divisor', '均值 · 除数', f(n.mean) + ' · ' + f(n.divisor)),
          row('Standardized row', '标准化结果', list(n.standardized)),
        ),
        frame(
          p('Use each feature’s own affine parameters', '每一格取自己的仿射参数'),
          p(
            'Use yⱼ = γⱼ × standardizedⱼ + βⱼ. A change to β in one feature shifts that feature only. The numbers below are rounded after computing with full precision.',
            '用 yⱼ = γⱼ × 标准化值ⱼ + βⱼ。只改变某一格的 β，就只平移那格。计算用完整精度，显示时才取近似。',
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
  id: 'norm-shortcut',
  section: '§3.1 · Residual',
  title: p('Does the skip preserve x when the update changes?', '支路更新会改变捷径上传的 x 吗？'),
  intro: p(
    'Zoom into one add junction. One wire carries x unchanged. Another wire carries F(x), a change expressed in the same feature slots. Test each wire before any later normalization.',
    '只看一个加法接点。一根线原样传 x；另一根线传 F(x)，表示相同特征格上的更新。先检验这两根线，再考虑后面的归一化。',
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
            'The same row splits in two. Transform one copy in F; leave the other copy unchanged. Turning F off makes every update zero.',
            '同一行分成两路。一路送入 F 做变换，另一路原样保留。关掉 F 后，每一格的更新都变成零。',
          ),
          row('Skip', '捷径', list(t.input)),
          row('Update', '更新', list(t.postUpdate)),
        ),
        frame(
          p('Add matching coordinates', '逐格相加'),
          p(
            'The identity wire contributes +1 of direct change per +1 change in the same input feature at this junction. If F also responds, its derivative adds another term. A following LayerNorm can further transform the sum.',
            '只看直连路径，在这个加法点同一输入格每变 +1，就直接贡献 +1 的变化。如果 F 也有响应，总导数还要加上它的贡献。若后面还有 LayerNorm，和向量会继续变化。',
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
