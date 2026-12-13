import { op, fmt, sumTerms } from './working'
import { bookCard } from './catalog'
import { n, sigmoid, type Unit } from './types'
import { classes, trainDigits, trainDigitsModel } from './digits'

export const ch1: Unit[] = [
  {
    ...bookCard('neurons'),
    sections: [
      'perceptrons',
      'sigmoid_neurons',
      'the_architecture_of_neural_networks',
    ],
    controls: [
      { label: ['Input A', '输入 A'], min: 0, max: 1, step: 1, initial: 1 },
      { label: ['Input B', '输入 B'], min: 0, max: 1, step: 1, initial: 1 },
      { label: ['Bias b', '偏置 b'], min: -3, max: 5, step: 0.5, initial: 3 },
    ],
    frames: ([a, b, bias], t) => {
      const z = bias - 2 * a - 2 * b,
        hard = Number(z > 0),
        soft = sigmoid(z)
      const x = Array.from({ length: 97 }, (_, i) => -7 + i / 8)
      const nand = (x: number, y: number) => Number(3 - 2 * x - 2 * y > 0)
      const g = nand(a, b),
        l = nand(a, g),
        r = nand(b, g)
      return [
        {
          title: t('Add up the lamp’s points', '看灯还剩几分'),
          body: t(
            `Start with ${bias} points. Each switch is either on (1) or off (0). We chose −2 points per switch that is on. That rule is its weight. The starting score is the bias. Read the last bar for the total.`,
            `灯起初有 ${bias} 分。开关打开记 1，关上记 0。我们规定每打开一个就扣 2 分，所以两个开关的权重都是 −2。起始分叫偏置，最后一根柱子是总分。`,
          ),
          formula: `z = (−2 × ${a}) + (−2 × ${b}) + ${bias} = ${z}`,
          work: [
            op(t('After A', '开关 A 扣分后'), `${bias} − 2 × ${a}`, bias - 2 * a),
            op(t('After B', '开关 B 扣分后'), `${bias - 2 * a} − 2 × ${b}`, z),
          ],
          figure: {
            kind: 'bars',
            label: t('Signed contributions', '各项带符号的贡献'),
            labels: ['A × w₁', 'B × w₂', 'b', 'z'],
            values: [-2 * a, -2 * b, bias, z],
          },
        },
        {
          title: t('When does the lamp light up?', '几分才亮灯？'),
          body: t(
            'Read the highlighted row. A positive score lights the lamp (1). Zero or less leaves it dark (0). This decision rule is a perceptron. Try a bias of 3. Only two switches on together turn the lamp off. That rule is called NAND.',
            '看高亮行。总分大于 0 就亮灯，写 1。等于或小于 0 就熄灯，写 0。这种按分数做决定的单元叫感知机。把偏置设成 3，只有两个开关都打开时才熄灯，这叫与非门。',
          ),
          formula: `a = 1[z > 0] = ${hard}`,
          work: [
            op(t('Count switches', '打开几个'), `${a} + ${b}`, a + b),
            op(t('Points left', '还剩几分'), `${bias} − 2 × ${a + b}`, z),
            op(t('Above zero?', '大于零吗'), `${z} ${hard ? '>' : '≤'} 0`, hard ? t('1 · on', '1 · 亮') : t('0 · off', '0 · 灭')),
          ],
          figure: {
            kind: 'table',
            head: ['A', 'B', 'z', t('Output', '输出')],
            rows: [
              [0, 0],
              [0, 1],
              [1, 0],
              [1, 1],
            ].map(([u, v]) => [
              u,
              v,
              bias - 2 * u - 2 * v,
              Number(bias - 2 * u - 2 * v > 0),
            ]),
            highlight: 2 * a + b,
          },
        },
        {
          title: t('Try a dimmer instead', '换成能调亮度的灯'),
          body: t(
            'Follow the curved line. The sigmoid rule σ turns a score of 0 into half brightness. Near 0 a small adjustment is easy to see. At either end the curve is flat and the same adjustment barely shows. The slope σ′ measures this sensitivity.',
            '看弯曲的线。总分是 0 时，σ 这条 S 形曲线让灯亮一半。在 0 附近调一点就能看出变化，在两端调同样多却几乎看不出来。曲线的斜率 σ′ 衡量这种灵敏程度。',
          ),
          formula: `σ(${z}) = 1/(1+exp(−z)) ≈ ${n(soft)}  ·  σ′ ≈ ${n(soft * (1 - soft))}`,
          work: [
            op(t('Reverse the score', '总分取相反数'), `−(${z})`,  -z),
            op(t('Raise e ≈ 2.718', '算指数'), `exp(${-z})`, Math.exp(-z)),
            op(t('Brightness', '亮度'), `1 ÷ (1 + ${fmt(Math.exp(-z))})`, soft),
            op(t('Sensitivity', '灵敏度'), `${fmt(soft)} × (1 − ${fmt(soft)})`, soft * (1 - soft)),
          ],
          figure: {
            kind: 'lines',
            xLabel: 'z',
            yLabel: t('Activation', '激活值'),
            x,
            series: [
              { name: 'σ(z)', values: x.map(sigmoid) },
              {
                name: t('Threshold', '阈值'),
                values: x.map((v) => Number(v > 0)),
              },
            ],
            focus: Math.round((z + 7) * 8),
          },
        },
        {
          title: t('Light up for just one switch', '只开一个开关才亮灯'),
          body: t(
            'All four gates now use the fixed bias 3. Read down the table. Gate g sees A and B. The next two gates pair g with A and B separately. The last gate lights up only when A and B differ. Try all four pairs to test this XOR rule.',
            '这四个门都固定从 3 分开始。顺着表往下读，先把 A 和 B 送给 g，再把 g 的答案分别和 A、B 配对，最后合并两份结果。只有 A 和 B 不同时灯才亮，这叫异或。试试四种组合。',
          ),
          formula: `g=${g}  ·  L=${l}  ·  R=${r}  ·  XOR=${nand(l, r)}`,
          work: [
            op(t('Gate g', '第一道门 g'), `3 − 2 × (${a} + ${b}) = ${3 - 2 * (a + b)}`, g),
            op(t('Left', '左边 L'), `3 − 2 × (${a} + ${g}) = ${3 - 2 * (a + g)}`, l),
            op(t('Right', '右边 R'), `3 − 2 × (${b} + ${g}) = ${3 - 2 * (b + g)}`, r),
            op(t('Combine', '最后合并'), `3 − 2 × (${l} + ${r}) = ${3 - 2 * (l + r)}`, nand(l, r)),
          ],
          figure: {
            kind: 'table',
            head: [t('Gate', '门'), t('Inputs', '输入'), t('Output', '输出')],
            rows: [
              ['g', a + ', ' + b, g],
              ['L', a + ', ' + g, l],
              ['R', b + ', ' + g, r],
              ['XOR', l + ', ' + r, nand(l, r)],
            ],
          },
        },
      ]
    },
    challenge: [
      'Both switches are on. Which starting score makes the smooth lamp exactly half bright?',
      '两个开关都打开，起始分数设成几，能让渐亮的灯恰好亮一半？',
    ],
    answer: [
      'Set the bias to 4. The two switches subtract 2 each, leaving 4 − 2 − 2 = 0. The smooth lamp gives σ(0) = 0.5. The simple on/off lamp stays off because it needs a score above 0.',
      '把偏置设为 4。两个开关各扣 2 分，剩下 4 − 2 − 2 = 0。渐亮的灯给出 σ(0) = 0.5。只能亮灭的灯要求分数大于 0，此时仍是灭的。',
    ],
  },
  {
    ...bookCard('digits'),
    sections: [
      'a_simple_network_to_classify_handwritten_digits',
      'implementing_our_network_to_classify_digits',
      'toward_deep_learning',
    ],
    controls: [
      {
        label: ['Glyph', '字形'],
        min: 0,
        max: 2,
        step: 1,
        initial: 0,
        options: [
          ['0', '0'],
          ['1', '1'],
          ['7', '7'],
        ],
      },
      {
        label: ['Training epochs', '训练轮数'],
        sweep: { label: ['Watch training progress', '观看训练过程'], frame: 3 },
        min: 0,
        max: 200,
        step: 10,
        initial: 80,
      },
      {
        label: ['Flip pixel (0 = clean)', '翻转的像素（0 为原图）'],
        min: 0,
        max: 15,
        step: 1,
        initial: 0,
      },
    ],
    frames: ([k, epochs, flip], t) => {
      const { pixels, hidden, output, history } = trainDigits(epochs, k, flip),
        winner = output.indexOf(Math.max(...output))
      const digit = trainDigitsModel(epochs)
      const slot = flip || 1
      const inspectLayer = (input: number[], weights: readonly (readonly number[])[], biases: readonly number[],
        values: number[], last: boolean) => ({
        label: last ? t('Which digit?', '查看哪一个数字的得分') : t('Which clue?', '查看哪一条线索'),
        initial: last ? winner : 0,
        choices: weights.map((row, i) => {
          const terms = row.map((weight, j) => weight * input[j])
          const score = terms.reduce((s,v) => s + v, biases[i])
          return {
            name: last ? classes[i] : t('Clue ', '线索 ') + (i + 1),
            products: row.map((weight,j) => ({input:input[j],weight})),
            rows: [
              op(t('Add products','上表乘积求和'), sumTerms(terms.filter(v=>v !== 0)) || '0', score - biases[i]),
              op(t('Add bias', '合计再加偏置'), sumTerms([score - biases[i], biases[i]]), score),
              op(t('Switch', '过开关'), `1 ÷ (1 + exp(${fmt(-score)}))`, values[i]),
            ],
          }
        }),
      })
      return [
        {
          title: t('Read the dots like a book', '一行一行读亮点'),
          body: t(
            'Start at the top left. Copy each dark green square as 1 and each pale square as 0. Five rows of three give 15 numbers. Click a square or press Space to flip it. Watch just one entry in the row below change.',
            '从左上角开始，逐行抄下方格。深绿色写 1，浅色写 0。每行 3 格，5 行一共 15 个数。点一下方格或按空格翻转它，看看下方那一排里哪一个数跟着变。',
          ),
          formula: `x = [${pixels.join(' ')}]`,
          work: [
            op(t('Pixel slot', '亮点位置'), `(${Math.ceil(slot / 3)} − 1) × 3 + ${(slot - 1) % 3 + 1}`, slot),
            op(t('Read this slot', '读取这一格'), `x[${slot}]`, pixels[slot - 1]),
            op(t('Lit squares', '一共亮几格'), sumTerms(pixels), pixels.reduce((s,v) => s + v,0)),
          ],
          figure: {
            kind: 'grid',
            label: t('Five rows · three columns', '五行、三列'),
            values: Array.from({ length: 5 }, (_, i) =>
              pixels.slice(3 * i, 3 * i + 3),
            ),
            active: flip ? [[Math.floor((flip - 1) / 3), (flip - 1) % 3]] : [],
          },
        },
        {
          title: t('Turn 15 dots into six clues', '从 15 个点里找 6 条线索'),
          body: t(
            'Each of the six bars comes from a different set of 15 weights. A 1 adds its weight, a 0 adds nothing. Add the starting score, then use the S-shaped curve to set the bar’s height. Training changes which dots matter to each bar.',
            '六根柱子各有一套 15 个权重。遇到 1 就加上对应的权重，遇到 0 就跳过。再加上起始分，用 S 形曲线把总分变成柱子的高度。练习会改变每根柱子看重哪些点。',
          ),
          formula: 'h = σ(Wx + b)   ·   15 → 6',
          probe: inspectLayer(pixels, digit.hiddenWeights, digit.hiddenBias, hidden, false),
          work: [],
          figure: {
            kind: 'bars',
            label: t('Hidden activations', '隐藏层激活值'),
            labels: hidden.map((_, i) => 'h' + (i + 1)),
            values: hidden,
          },
        },
        {
          title: t('Which digit wins?', '哪个数字得分最高？'),
          body: t(
            `Each digit gets a score from the six clues. The tallest bar belongs to ${classes[winner]}, so that is the guess. These scores can add up to more than 1. Flip a pixel and compare the winner with the original picture.`,
            `0、1、7 各自根据六条线索打分。最高的柱子属于 ${classes[winner]}，机器就猜它。三个分数各自算出，合起来可能超过 1。翻转一个点，对照原图，赢家会变吗？`,
          ),
          formula: `argmax σ(Vh+c) → ${classes[winner]}`,
          probe: inspectLayer(hidden, digit.readout, digit.readoutBias, output, true),
          work: [
            op(t('Pick largest', '三者取大'), `max(${output.map(v => fmt(v)).join(', ')})`, classes[winner]),
          ],
          figure: {
            kind: 'bars',
            label: t('Output activations', '各类别激活值'),
            labels: classes,
            values: output,
          },
        },
        {
          title: t('What did practice change?', '练习改变了什么？'),
          body: t(
            'One round means seeing all three clean pictures and correcting the weights after each guess. The line shows the average penalty for wrong scores. Flipping a test pixel leaves the practice pictures alone. Testing new handwriting would need other examples.',
            '一轮就是把三张原图各练一次，每猜一张就回头调整两层权重。曲线记录三张图的平均扣分。翻转方格只改待识别的图。想知道能否认出别人的手写数字，还得换新图来考。',
          ),
          formula: `C₀ = ${n(history[0])}  →  C${epochs} = ${n(history.at(-1)!)}`,
          work: [
            op(t('Test image only', '只改测试图'), t('Flipped pixel ', '翻转格号 ') + flip, t('Training set unchanged','训练原图不变')),
            op(t('Practice cards', '练习原图'), '0, 1, 7', t('3 cards', '3 张')),
            op(t('Three penalties', '三次扣分'), sumTerms(digit.costs), digit.costs.reduce((s,v) => s + v, 0)),
            op(t('Mean penalty', '每张平均扣分'), `${fmt(digit.costs.reduce((s,v) => s + v, 0))} ÷ 3`, history.at(-1)!),
          ],
          figure: {
            kind: 'lines',
            xLabel: t('Epoch', '轮次'),
            yLabel: t('Mean squared cost (½)', '平均二次代价（含 ½）'),
            x: history.map((_, i) => i),
            series: [{ name: t('Training', '训练'), values: history }],
          },
        },
      ]
    },
    challenge: [
      'Erase one dot on the test digit. Will the practice score change too?',
      '擦掉测试图上的一个点，练习时的成绩也会变吗？',
    ],
    answer: [
      'Only the test picture changed. The network practiced with the same starting weights and clean pictures, so its training curve stays put. Try changing the number of practice rounds instead.',
      '只动了测试图。练习时的起始权重和原图都一样，训练曲线就不动。再试试调整训练轮数，比较两次结果。',
    ],
  },
  {
    ...bookCard('descent'),
    sections: [
      'learning_with_gradient_descent',
      'implementing_our_network_to_classify_digits',
    ],
    controls: [
      {
        label: ['Parameter w', '参数 w'],
        min: -2,
        max: 6,
        step: 0.5,
        initial: 0,
      },
      {
        label: ['Learning rate η', '学习率 η'],
        min: 0,
        max: 2.5,
        step: 0.25,
        initial: 0.5,
      },
      {
        label: ['Batch', '批次'],
        min: 0,
        max: 2,
        step: 1,
        initial: 0,
        options: [
          ['All four', '全部四条'],
          ['First pair', '前两条'],
          ['Last pair', '后两条'],
        ],
      },
    ],
    frames: ([w, rate, which], t) => {
      const ys = [0, 1, 3, 4],
        batch = which === 0 ? ys : which === 1 ? ys.slice(0, 2) : ys.slice(2)
      const loss = (v: number) =>
        ys.reduce((s, y) => s + (v - y) ** 2 / 2, 0) / ys.length
      const g = batch.reduce((s, y) => s + w - y, 0) / batch.length,
        next = w - rate * g
      const x = [
        ...new Set([
          ...Array.from({ length: 65 }, (_, i) => -10 + i / 2),
          next,
        ]),
      ].sort((a, b) => a - b)
      return [
        {
          title: t('Score the same guess four times', '同一个猜测扣几分？'),
          body: t(
            `Guess ${w} on all four cards. For each, square the gap so opposite misses cannot cancel. We halve each square to simplify the next step. Taking the mean of four halves explains the 8 below. The bars show the four penalties.`,
            `四张卡都猜 ${w}。先把猜错的差值平方，免得一正一负互相抵消。为了下一步好算，每个平方先除以 2。再把四份扣分取平均，合起来就是除以 8。`,
          ),
          formula: `C(w) = Σ(w−y)² / 8 = ${n(loss(w))}`,
          work: [
            op(t('Guess minus card', '猜测减卡片'), `${w} − [${ys.join(', ')}]`, ys.map(v => fmt(w - v)).join(', ')),
            op(t('Square the gaps', '把差值平方'), sumTerms(ys.map(v => (w - v) ** 2)), loss(w) * 8),
            op(t('Half, then mean', '减半，再求平均'), `${fmt(loss(w) * 8)} ÷ 2 ÷ 4`, loss(w)),
          ],
          figure: {
            kind: 'bars',
            label: t('Loss per example', '每个样本的损失'),
            labels: ys.map((y) => 'y=' + y),
            values: ys.map((y) => (w - y) ** 2 / 2),
          },
        },
        {
          title: t('Which way does each card pull?', '每张卡想往哪边调？'),
          body: t(
            `Subtract the card value from the guess. A negative answer means a larger guess would help that card. This signed difference is the slope of its penalty. Average the ${batch.length} selected slopes to get one suggestion, g.`,
            `用猜测值减去卡片上的数。结果为负，说明对这张卡来说猜大一点会更好。这个带正负号的差就是扣分曲线的斜率。把选中的 ${batch.length} 个斜率取平均，得到合起来的建议 g。`,
          ),
          formula: `g = (${batch.map((y) => n(w - y)).join(' + ')}) / ${batch.length} = ${n(g)}`,
          work: [
            op(t('Chosen cards', '选中的卡片'), `${w} − [${batch.join(', ')}]`, batch.map(v => fmt(w - v)).join(', ')),
            op(t('Total pull', '合计'), sumTerms(batch.map(v => w - v)), g * batch.length),
            op(t('One vote each', '各占相同份额'), `${fmt(g * batch.length)} ÷ ${batch.length}`, g),
          ],
          figure: {
            kind: 'table',
            head: ['y', '∂Cᵢ/∂w'],
            rows: batch.map((y) => [y, n(w - y)]),
          },
        },
        {
          title: t('Choose how far to move', '这一步走多远？'),
          body: t(
            `The middle bar shows the change. Multiply the average slope by the step size ${rate} and flip the sign to go downhill. Add ${n(-rate * g)} to your old guess. Set the step size to zero to see why the guess stays put.`,
            `中间的柱子表示改多少。把平均斜率乘上步长 ${rate}，再反转正负号，指向下坡方向。把 ${n(-rate * g)} 加到原来的猜测上。试试把步长设为 0，猜测还会变吗？`,
          ),
          formula: `w′ = ${w} − ${rate} × (${n(g)}) = ${n(next)}`,
          work: [
            op(t('Scale the slope', '斜率乘步长'), `${rate} × (${fmt(g)})`, rate * g),
            op(t('Move downhill', '反向移动'), `${w} − (${fmt(rate * g)})`, next),
          ],
          figure: {
            kind: 'bars',
            label: t('Parameter before and after', '更新前后的参数'),
            labels: ['w', '−ηg', 'w′'],
            values: [w, -rate * g, next],
          },
        },
        {
          title: t('Check all four cards again', '拿四张卡重新验算'),
          body: t(
            'Compare the old and new penalties using all four cards, even if you practiced on only two. Try a guess of 2. The first pair asks for a smaller number and the last pair a larger one. Across all four their suggestions cancel.',
            '哪怕只练了两张卡，也用全部四张卡比较前后的平均扣分。试着猜 2，前两张想往小调，后两张想往大调。四张一起算，建议刚好抵消。再试试步长太大会发生什么。',
          ),
          formula: `C(${w}) = ${n(loss(w))} → C(${n(next)}) = ${n(loss(next))}`,
          work: [
            op(t('Check all four', '重算四个平方'), sumTerms(ys.map(v => (next - v) ** 2)), loss(next) * 8),
            op(t('Mean loss', '平均扣分'), `${fmt(loss(next) * 8)} ÷ 8`, loss(next)),
            op(t('Change', '扣分变化'), `${fmt(loss(next))} − ${fmt(loss(w))}`, loss(next) - loss(w)),
          ],
          figure: {
            kind: 'lines',
            xLabel: 'w',
            yLabel: 'C(w)',
            x,
            series: [{ name: t('Full cost', '全量代价'), values: x.map(loss) }],
            focus: x.indexOf(next),
          },
        },
      ]
    },
    challenge: [
      'When the guess is 2, do the first two cards and the last two agree on which way to move?',
      '猜的数是 2，只看前两张卡和只看后两张卡，调整方向一样吗？',
    ],
    answer: [
      'The first pair averages (0 + 1) ÷ 2 = 0.5 and pulls down. The last averages (3 + 4) ÷ 2 = 3.5 and pulls up. All four average 2, so the two pulls cancel.',
      '前两张平均是 (0 + 1) ÷ 2 = 0.5，往下拉。后两张平均是 (3 + 4) ÷ 2 = 3.5，往上拉。四张一起平均正好是 2，两个方向的力量抵消。',
    ],
  },
]
