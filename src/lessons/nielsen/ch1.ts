import { bookCard } from './catalog'
import { n, sigmoid, type Unit } from './types'
import { classes, trainDigits } from './digits'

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
          title: t('Count the evidence', '累加输入的贡献'),
          body: t(
            'A weight tells how much an input changes the total. A bias is a starting amount even when both inputs are zero. Here both inputs subtract two units when on.',
            '权重决定一个输入能让总分改变多少。即使输入都是零，偏置也给出起始分。这里每开一个开关，总分就减二。',
          ),
          formula: `z = (−2 × ${a}) + (−2 × ${b}) + ${bias} = ${z}`,
          figure: {
            kind: 'bars',
            label: t('Signed contributions', '各项带符号的贡献'),
            labels: ['A × w₁', 'B × w₂', 'b', 'z'],
            values: [-2 * a, -2 * b, bias, z],
          },
        },
        {
          title: t('Apply a threshold', '跨过阈值才输出 1'),
          body: t(
            'The perceptron fires only above zero. With bias 3 this is NAND: both inputs on is the only case that switches the output off. Move the bias and check all four input pairs.',
            '感知机只在总分大于零时点亮。偏置为 3 时就是与非门：只有两个开关都打开，输出才熄灭。移动偏置，可以检查四种输入组合。',
          ),
          formula: `a = 1[z > 0] = ${hard}`,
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
          title: t('Replace the jump with a slope', '把跳变摊成一段斜坡'),
          body: t(
            'A sigmoid turns the same score into a smooth activation. Near zero, a small change has a visible effect. Far from zero the curve flattens. A small weight update can now make a small, measurable correction.',
            '同样的总分经过 sigmoid 会变成平滑的激活值。在零附近稍微改变输入，输出就明显改变；远离零时曲线趋平。小幅调权重，现在可以带来可测量的小幅修正。',
          ),
          formula: `σ(${z}) = 1/(1+exp(−z)) ≈ ${n(soft)}  ·  σ′ ≈ ${n(soft * (1 - soft))}`,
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
          title: t('Compose four gates', '把四个门接成网络'),
          body: t(
            'Restore the NAND bias to 3 in each gate for this circuit. The first gate computes g. Two hidden gates take (A,g) and (B,g), then a final gate combines them. This builds XOR, which a single straight decision boundary cannot separate.',
            '这张电路里的每个与非门都固定用偏置 3。先算 g，再让两个隐藏门分别读取 (A,g) 和 (B,g)，最后用一个门合并。这样就得到了单条直线分不开的异或。',
          ),
          formula: `g=${g}  ·  L=${l}  ·  R=${r}  ·  XOR=${nand(l, r)}`,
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
      'With A and B on, which bias gives sigmoid output exactly 0.5?',
      '两个输入都打开，偏置调到多少时 sigmoid 恰好输出 0.5？',
    ],
    answer: [
      'Set b to 4. The weighted sum is zero, so σ(0) = 0.5. Our strict-threshold perceptron outputs 0 there.',
      '调到 4。加权和恰好是零，因此 σ(0)=0.5；本实验采用严格大于零的阈值，感知机此时输出 0。',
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
      return [
        {
          title: t('Read the input grid', '读取输入网格'),
          body: t(
            'A stroke pixel is 1 (deep green); the background is 0 (pale). Click or use arrow keys + Space on a grid cell to flip one pixel and highlight its matching slot in the 15-input vector x. The book applies this idea to 28 × 28 gray pixels and ten MNIST labels; three small glyphs keep every value visible.',
            '笔画像素为 1（深绿色），背景为 0（浅色）。点击或用方向键 + 空格可翻转网格中的单个像素，并高亮下面 15 维向量 x 的对应下标。书中用同一思想处理 28 × 28 灰度像素和十个 MNIST 类别；这里用三种小字形让每个数都看得见。',
          ),
          formula: `x = [${pixels.join(' ')}]`,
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
          title: t('Build intermediate features', '计算中间特征'),
          body: t(
            'Each hidden unit weighs every pixel, adds a bias and applies a sigmoid. The six units learn different combinations from examples. Their coordinates have no assigned names.',
            '每个隐藏单元都对所有像素加权、加上偏置，再通过 sigmoid。六个单元从样本中学到不同的组合，各维坐标没有预先指定的含义。',
          ),
          formula: 'h = σ(Wx + b)   ·   15 → 6',
          figure: {
            kind: 'bars',
            label: t('Hidden activations', '隐藏层激活值'),
            labels: hidden.map((_, i) => 'h' + (i + 1)),
            values: hidden,
          },
        },
        {
          title: t('Choose the strongest output', '选择响应最大的类别'),
          body: t(
            'There is one output per candidate digit. The index of the largest activation is the prediction. These independent sigmoid scores need not sum to one. Compare a clean glyph with a damaged one at the same epoch.',
            '每个候选数字有一个输出。激活值最大的下标就是预测结果。这些独立 sigmoid 的分数加起来不一定为 1。保持训练轮数不变，比较原图和坏掉一个像素的图。',
          ),
          formula: `argmax σ(Vh+c) → ${classes[winner]}`,
          figure: {
            kind: 'bars',
            label: t('Output activations', '各类别激活值'),
            labels: classes,
            values: output,
          },
        },
        {
          title: t('Measure what training changed', '检查训练到底改变了什么'),
          body: t(
            'One epoch visits each of the three clean training glyphs. Backpropagation updates both weight matrices after each example. The curve measures mean training loss; the pixel switch changes the probe only. Testing on new handwriting would require separate samples.',
            '一轮训练遍历三张干净的训练字形，每看一张就反向传播并更新两层权重。曲线记录平均训练损失，翻转像素只改变待识别图。判断能否认出新的手写体，需要独立样本。',
          ),
          formula: `C₀ = ${n(history[0])}  →  C${epochs} = ${n(history.at(-1)!)}`,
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
      'Does flipping a test pixel move the training-loss curve?',
      '只翻转一个测试像素，训练损失的曲线会移动吗？',
    ],
    answer: [
      'No. The clean training set and initialization are fixed. Only the test activations change. Try moving the epoch control to retrain.',
      '不会。干净的训练集和初始权重固定，变化的是测试图的激活值。调整训练轮数才会改变训练轨迹。',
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
          title: t('Define a cost', '定义代价'),
          body: t(
            'The model predicts w for every example. Half the squared error makes the slope easy to compute. Average the four errors to give the dataset one cost.',
            '模型对每个样本都预测 w。平方误差乘以一半，求斜率时就很方便。把四条误差取平均，得到数据集的代价。',
          ),
          formula: `C(w) = Σ(w−y)² / 8 = ${n(loss(w))}`,
          figure: {
            kind: 'bars',
            label: t('Loss per example', '每个样本的损失'),
            labels: ys.map((y) => 'y=' + y),
            values: ys.map((y) => (w - y) ** 2 / 2),
          },
        },
        {
          title: t('Estimate the slope', '估计坡度'),
          body: t(
            'For one example the derivative is w minus its target. Average these slopes inside the chosen batch. A randomly sampled mini-batch estimates the full gradient; here you choose the batch so you can repeat the comparison.',
            '一条样本的导数为 w 减去其目标。在选中批次内对斜率取平均。实际随机抽样的小批量用来估计全量梯度，这里由你选批次以便重复比较。',
          ),
          formula: `g = (${batch.map((y) => n(w - y)).join(' + ')}) / ${batch.length} = ${n(g)}`,
          figure: {
            kind: 'table',
            head: ['y', '∂Cᵢ/∂w'],
            rows: batch.map((y) => [y, n(w - y)]),
          },
        },
        {
          title: t('Step downhill', '沿负梯度走一步'),
          body: t(
            'The gradient points uphill. Subtract a multiple of it to update the parameter. The same rule applies to every weight and bias of a network, using gradients from backpropagation.',
            '梯度指向上坡方向。减去梯度的一个倍数，就完成一次更新。网络中每个权重和偏置都能用这条规则，梯度由反向传播提供。',
          ),
          formula: `w′ = ${w} − ${rate} × (${n(g)}) = ${n(next)}`,
          figure: {
            kind: 'bars',
            label: t('Parameter before and after', '更新前后的参数'),
            labels: ['w', '−ηg', 'w′'],
            values: [w, -rate * g, next],
          },
        },
        {
          title: t('Recheck the full dataset', '回到全数据上核对'),
          body: t(
            'At the minimum the full gradient is zero. One batch may still want to move. Even a correct full-gradient direction can overshoot when the step is too large. Typical SGD reshuffles data and repeats many batches over many epochs.',
            '在最低点全量梯度为零，但单个批次仍可能要求移动。即使全量梯度方向正确，步幅过大也可能越过最低点。实际 SGD 通常打乱数据，逐批更新，再重复多轮。',
          ),
          formula: `C(${w}) = ${n(loss(w))} → C(${n(next)}) = ${n(loss(next))}`,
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
      'At w = 2, which batches still move the parameter?',
      '当 w = 2，哪些批次仍会推动它？',
    ],
    answer: [
      'The first pair pulls w down and the last pair pulls it up. Their opposing slopes cancel exactly in the full gradient.',
      '前两条把 w 拉低，后两条把 w 拉高。相反的斜率在全量梯度里恰好抵消。',
    ],
  },
]
