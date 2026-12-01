import { bookCard } from './catalog'
import { n, sigmoid, type Unit } from './types'
import {
  scan,
  stroke,
  edges,
  convolve,
  pooling,
  convUpdate,
} from './convolution'

export const ch6: Unit[] = [
  {
    ...bookCard('convolution'),
    sections: ['introducing_convolutional_networks'],
    controls: [
      {
        label: ['Image', '图像'],
        min: 0,
        max: 2,
        step: 1,
        initial: 0,
        options: [
          ['Vertical stroke', '竖笔画'],
          ['Horizontal stroke', '横笔画'],
          ['Bent stroke', '折笔画'],
        ],
      },
      {
        label: ['Filter', '滤波器'],
        min: 0,
        max: 1,
        step: 1,
        initial: 0,
        options: [
          ['Vertical edge', '竖边缘'],
          ['Horizontal edge', '横边缘'],
        ],
      },
      {
        label: ['Window position (0–15)', '窗口位置（0–15）'],
        sweep: {
          label: ['Scan all 16 windows', '扫描全部 16 个窗口'],
          frame: 0,
        },
        min: 0,
        max: 15,
        step: 1,
        initial: 0,
      },
    ],
    frames: ([shape, filter, slot], t) => {
      const image = stroke(shape),
        kernel = edges[filter],
        raw = convolve(image, kernel),
        map = raw.map((row) => row.map((v) => Math.max(v, 0))),
        r = Math.floor(slot / 4),
        c = slot % 4
      const patch: [number, number][] = Array.from({ length: 9 }, (_, k) => [
        r + Math.floor(k / 3),
        c + (k % 3),
      ])
      const products = scan(3, (i, j) => image[r + i][c + j] * kernel[i][j])
      return [
        {
          title: t('Place a receptive field', '放置局部感受野'),
          body: t(
            'Only the highlighted 3 × 3 patch supplies this output. Move the window by one cell. A 6 × 6 input has four valid start positions in each direction with no padding.',
            '一个输出只读取高亮的 3 × 3 补丁。窗口每次移动一格。在 6 × 6 图像上不补边时，两个方向各有四个合法起点。',
          ),
          formula: `(r,c) = (${r},${c})  ·  6−3+1 = 4`,
          figure: {
            kind: 'grid',
            label: t('Input pixels and current window', '输入像素与当前窗口'),
            values: image,
            active: patch,
          },
        },
        {
          title: t('Multiply matching entries', '滤波器逐项相乘'),
          body: t(
            'A vertical-edge filter subtracts the left column and adds the right. The horizontal filter compares the upper and lower rows. Multiply corresponding pixels and weights, then sum the nine products. The kernel stays in the displayed orientation. This operation, usually called convolution in a CNN, is cross-correlation.',
            '竖边缘滤波器减左列、加右列；横边缘滤波器比较上行与下行。逐项相乘后加总九个乘积。这里保持核的朝向，数学上是互相关，卷积网络里习惯称作卷积。',
          ),
          formula: `z = ${products.flat().join(' + ')} = ${raw[r][c]}`,
          figure: {
            kind: 'grid',
            label: t('Nine contributions', '九项贡献'),
            values: products,
          },
        },
        {
          title: t('Reuse the weights everywhere', '在全图复用同一套权重'),
          body: t(
            'Slide the same filter to every valid patch. Apply ReLU to each sum. The result is a feature map. A shared filter uses nine weights and one bias per input channel in this single-channel example; every position contributes to its gradient.',
            '同一个滤波器滑到每个合法位置，对每处和做 ReLU，得到特征图。这个单通道示例中，一个滤波器只用九个权重和一个共享偏置；各处的计算都会向同一组参数回传梯度。',
          ),
          formula: `a[${r},${c}] = max(0,${raw[r][c]}) = ${map[r][c]}`,
          figure: {
            kind: 'grid',
            label: t('Feature map', '特征图'),
            values: map,
            active: [[r, c]],
          },
        },
        {
          title: t('Pool neighboring responses', '汇聚相邻响应'),
          body: t(
            'Each nonoverlapping 2 × 2 window keeps its largest activation. This reduces spatial detail and can tolerate some small shifts. Moving across a pooling boundary can still change the output. Other pooling rules include the Euclidean norm of a patch.',
            '每个互不重叠的 2 × 2 窗口保留最大激活值。这样会减少空间细节，对某些轻微平移更宽容；跨过池化边界仍可能改变结果。另一种汇聚方式是取窗口的欧氏范数。',
          ),
          formula: t(
            '6×6 → valid 3×3 → 4×4 → max pool → 2×2',
            '6×6 → 不补边的 3×3 卷积 → 4×4 → 最大池化 → 2×2',
          ),
          figure: {
            kind: 'grid',
            label: t('Pooled map', '池化后的图'),
            values: pooling(map),
            active: [[Math.floor(r / 2), Math.floor(c / 2)]],
          },
        },
      ]
    },
    challenge: [
      'Does advancing the window create another set of nine weights?',
      '窗口前进一步，会多出一套九个权重吗？',
    ],
    answer: [
      'It creates another output value and reuses the same weights. New feature maps come from distinct filters.',
      '新增的是输出值，同一组权重被复用；另一个不同的滤波器才会产生另一张特征图。',
    ],
  },
  {
    ...bookCard('train-convnet'),
    sections: [
      'convolutional_neural_networks_in_practice',
      'the_code_for_our_convolutional_networks',
    ],
    controls: [
      {
        label: ['Training example', '训练样本'],
        min: 0,
        max: 1,
        step: 1,
        initial: 0,
        options: [
          ['Vertical stroke', '竖笔画'],
          ['Horizontal stroke', '横笔画'],
        ],
      },
      {
        label: ['Step size η', '步长 η'],
        min: 0,
        max: 0.5,
        step: 0.05,
        initial: 0.2,
      },
      {
        label: ['Inspect filter', '观察滤波器'],
        min: 0,
        max: 1,
        step: 1,
        initial: 0,
        options: [
          ['Filter A', '滤波器 A'],
          ['Filter B', '滤波器 B'],
        ],
      },
    ],
    frames: ([shape, rate, h], t) => {
      const { before, after, kernelGrad, errors } = convUpdate(shape, rate),
        labels = [t('Vertical', '竖'), t('Horizontal', '横')]
      return [
        {
          title: t('Stack maps into a feature row', '把多张图拼成特征行'),
          body: t(
            'Two shared filters make two 4 × 4 maps. ReLU followed by max pooling leaves four numbers in each map. Flatten them in row order for the fully connected classifier. The book’s layer-based implementation uses the same shape handoffs in batches.',
            '两个共享滤波器生成两张 4 × 4 图，经 ReLU 与最大池化，每张剩四个数。按行展开后交给全连接分类器。原书的分层代码在批量维度上做同样的形状交接。',
          ),
          formula: '1×6×6 → 2×4×4 → 2×2×2 → 8',
          figure: {
            kind: 'bars',
            label: t('Features passed to readout', '交给分类层的特征'),
            labels: before.flat.map((_, i) => (i < 4 ? 'A' : 'B') + (i % 4)),
            values: before.flat,
          },
        },
        {
          title: t('Score the two labels', '给两个标签打分'),
          body: t(
            'The readout gives two logits. Softmax converts them into probabilities. The negative log probability of the observed class is the loss. Its gradient with respect to each logit is probability minus the one-hot label.',
            '分类层输出两个原始分数。softmax 把它们转成概率，真实类别概率的负对数就是损失。损失对每个分数的梯度等于预测概率减去独热标签。',
          ),
          formula: `p−y = [${errors.map((v) => n(v)).join(', ')}]  ·  C = ${n(before.loss)}`,
          figure: {
            kind: 'bars',
            label: t('Probabilities before update', '更新前概率'),
            labels,
            values: before.probs,
          },
        },
        {
          title: t(
            'Accumulate the filter gradient',
            '把各位置的贡献加到同一滤波器',
          ),
          body: t(
            'Send the readout gradient to each pooled feature. In a pool only the winning cell receives it (first winner for ties here). A closed ReLU blocks it. Multiply the remaining signal by the original input patch and sum across windows for each shared weight.',
            '分类梯度先传给池化特征，每个池里只有胜出的格子接收它（并列时这里取第一个）。关闭的 ReLU 会挡住信号。将余下信号乘原输入补丁，同一权重在各窗口的贡献相加。',
          ),
          formula: `∂C/∂K[u,v] = Σᵣ꜀ δ[r,c] x[r+u,c+v]  ·  η = ${rate}`,
          figure: {
            kind: 'grid',
            label: t(
              'Gradient of selected 3 × 3 filter',
              '选中滤波器的 3 × 3 梯度',
            ),
            values: kernelGrad[h],
          },
        },
        {
          title: t('Repeat the same forward pass', '用更新后的参数再算一次'),
          body: t(
            'Subtract the scaled gradients from both filters, readout weights and biases. Recompute all activations on this same example. A lower loss here is evidence about one training case. A validation set is needed to select architectures.',
            '从滤波器、读出层权重与偏置中减去对应梯度乘步长，再对同一输入重新前向计算。这里的下降只说明当前训练样本发生了什么；选网络结构还要看验证集。',
          ),
          formula: `C: ${n(before.loss)} → ${n(after.loss)}`,
          figure: {
            kind: 'table',
            head: [
              t('Label', '标签'),
              t('Before', '更新前'),
              t('After', '更新后'),
            ],
            rows: labels.map((l, i) => [
              l,
              n(before.probs[i]),
              n(after.probs[i]),
            ]),
            highlight: shape,
          },
        },
      ]
    },
    challenge: [
      'Set η to zero. Which calculations can still be nonzero?',
      '把 η 设为零，哪些计算仍然可以非零？',
    ],
    answer: [
      'The logits, loss and gradients are still computed and can be nonzero. Zero step size makes the parameters and second prediction identical to the first.',
      '分数、损失和梯度仍会计算，也可以非零。步长为零时参数不动，第二次预测与第一次完全一致。',
    ],
  },
  {
    ...bookCard('vision-evaluation'),
    sections: [
      'convolutional_neural_networks_in_practice',
      'recent_progress_in_image_recognition',
    ],
    controls: [
      {
        label: ['True class (0–5)', '真实类别（0–5）'],
        min: 0,
        max: 5,
        step: 1,
        initial: 2,
      },
      {
        label: ['Share from model B', '模型 B 的占比'],
        min: 0,
        max: 1,
        step: 0.1,
        initial: 0.5,
      },
    ],
    frames: ([label, mix], t) => {
      const a = [0.35, 0.25, 0.2, 0.1, 0.06, 0.04],
        b = [0.08, 0.2, 0.42, 0.05, 0.15, 0.1],
        p = a.map((v, i) => v * (1 - mix) + b[i] * mix)
      const order = p.map((_, i) => i).sort((i, j) => p[j] - p[i] || i - j),
        rank = order.indexOf(label) + 1
      return [
        {
          title: t('Average predictions', '平均模型预测'),
          body: t(
            'Two classifiers produce different normalized probabilities for the same example. An ensemble averages their evidence. Disagreement can help, but correlated mistakes survive averaging. Vary model B’s share.',
            '两个分类器给同一样本不同的概率。集成把它们的判断加权平均。模型间有分歧时可能互补，相关的错误也可能保留下来。调整模型 B 的占比。',
          ),
          formula: `p = ${n(1 - mix)}pₐ + ${n(mix)}pᵦ`,
          figure: {
            kind: 'bars',
            label: t('Ensemble probability', '集成概率'),
            labels: a.map((_, i) => 'C' + i),
            values: p,
          },
        },
        {
          title: t('Count the permitted guesses', '明确允许猜几次'),
          body: t(
            'Top-1 checks the first label only. Top-5 checks whether the correct label is anywhere in the first five. The same prediction can pass one rule and fail the other. Equal scores are ordered by class ID here.',
            'Top-1 只看第一名，Top-5 检查真实标签是否出现在前五名。同一次预测可以通过其中一项、未通过另一项。这里同分按类别编号排列。',
          ),
          formula: `rank(C${label}) = ${rank}  ·  top-1 = ${Number(rank === 1)}  ·  top-5 = ${Number(rank <= 5)}`,
          figure: {
            kind: 'table',
            head: [t('Rank', '排名'), t('Class', '类别'), 'p'],
            rows: order.map((id, i) => [i + 1, 'C' + id, n(p[id])]),
            highlight: rank - 1,
          },
        },
        {
          title: t('Compare like with like', '对齐历史实验的口径'),
          body: t(
            'The book contrasts large-scale unsupervised feature learning by Le and colleagues, the supervised 2012 ImageNet competition system, and the deeper 2014 GoogLeNet. Compare data, label space and top-k protocol before comparing numbers. Street-number transcription adds an entire sequence to predict.',
            '书中对照 Le 等人的大规模无监督特征学习、2012 年监督式 ImageNet 竞赛系统和更深的 2014 年 GoogLeNet。先核对数据、类别空间、top-k 口径，再比较成绩。街景门牌识别还要输出整串数字。',
          ),
          formula: '2012 → 2014',
          figure: {
            kind: 'table',
            head: [t('Case', '案例'), t('Question', '研究问题')],
            rows: [
              [
                'LRMD',
                t(
                  'Features learned from unlabeled images',
                  '无标签图像能学出哪些特征',
                ),
              ],
              [
                'KSH',
                t(
                  'Supervised classification on ILSVRC',
                  '在 ILSVRC 上监督分类',
                ),
              ],
              [
                'GoogLeNet',
                t('Deeper, multi-scale processing', '更深、多尺度的处理'),
              ],
            ],
          },
        },
        {
          title: t('Isolate one change', '把一项改动单独拿出来'),
          body: t(
            'The book compares tanh and ReLU, more filters or dense layers, label-preserving image shifts, dropout in dense layers, and ensembles. Change one ingredient on training and validation data, then evaluate the selected system on held-out test data. A successful sequence of trials hides the discarded runs.',
            '原书比较 tanh 与 ReLU、更多卷积或全连接层、保持标签的图像位移、全连接层的 dropout 和模型集成。每次只改一项，用训练集和验证集选方案，最后用留出的测试集评估。只展示成功路径会掩盖失败的尝试。',
          ),
          formula: t(
            'Train → select on validation → test once',
            '训练 → 在验证集上选择 → 最后测测试集',
          ),
          figure: {
            kind: 'table',
            head: [t('Change', '改动'), t('What it tests', '验证的问题')],
            rows: [
              [
                t('Augment', '扩充数据'),
                t(
                  'Sensitivity to small label-preserving changes',
                  '对保持标签的小变化是否稳健',
                ),
              ],
              [
                t('Dropout', '随机失活'),
                t('Co-adaptation in dense features', '稠密特征的共同依赖'),
              ],
              [
                t('Ensemble', '集成'),
                t('Complementary errors across models', '模型的错误能否互补'),
              ],
            ],
          },
        },
      ]
    },
    challenge: [
      'With the default true class, can model B move it into first place?',
      '真实类别取默认值，增大模型 B 的占比能让它升到第一名吗？',
    ],
    answer: [
      'Yes. At share zero C2 ranks third; at share one C2 ranks first. Its top-5 result stays correct at both ends.',
      '可以。占比为零时 C2 排第三，占比为一时 C2 升至第一。两端的 Top-5 都命中。',
    ],
  },
  {
    ...bookCard('sequence-memory'),
    sections: ['other_approaches_to_deep_neural_nets'],
    controls: [
      {
        label: ['Repeated steps', '重复步数'],
        min: 2,
        max: 12,
        step: 1,
        initial: 6,
      },
      {
        label: ['Recurrent weight', '循环权重'],
        min: 0.2,
        max: 1.6,
        step: 0.2,
        initial: 0.8,
      },
      {
        label: ['Forget gate f', '遗忘门 f'],
        min: 0,
        max: 1,
        step: 0.1,
        initial: 0.9,
      },
    ],
    frames: ([steps, w, f], t) => {
      const times = Array.from({ length: steps + 1 }, (_, i) => i),
        h = [0.8],
        c = [0.8]
      for (let i = 1; i <= steps; i++) {
        h.push(Math.tanh(w * h[i - 1]))
        c.push(f * c[i - 1])
      }
      return [
        {
          title: t('Reuse a cell across time', '沿时间反复使用同一单元'),
          body: t(
            'A feedforward classifier maps one input to one answer. A recurrent cell also receives the previous state. Start after an input has set h₀ to 0.8, then feed zeros. The same weight is reused at every step.',
            '前馈分类器从一次输入得到一次输出。循环单元还接收上一步的状态。先让输入把 h₀ 设成 0.8，再连续喂零，每一步复用同一权重。',
          ),
          formula: `hₜ = tanh(${n(w)}hₜ₋₁)`,
          figure: {
            kind: 'lines',
            xLabel: t('Time', '时间'),
            yLabel: 'h',
            x: times,
            series: [{ name: 'RNN', values: h }],
          },
        },
        {
          title: t('Trace influence through time', '追踪时间方向的影响'),
          body: t(
            'Unrolling the recurrence gives a chain with shared weights. Backpropagation through time multiplies the local slopes on that chain. The parameter gradient adds contributions from all uses of the same weight.',
            '沿时间展开就得到一条共享参数的链。时间反向传播会连乘链上的局部斜率，同一参数在各时间步的梯度贡献要相加。',
          ),
          formula: `∂hₜ/∂h₀ = ∏ w(1−hᵢ²) ≈ ${n(
            h.slice(1).reduce((p, v) => p * w * (1 - v * v), 1),
            5,
          )}`,
          figure: {
            kind: 'bars',
            label: t('Local slopes', '各步局部斜率'),
            labels: times.slice(1).map(String),
            values: h.slice(1).map((v) => w * (1 - v * v)),
          },
        },
        {
          title: t('Open a memory path', '打开一条记忆通道'),
          body: t(
            'An LSTM adds a memory cell. The forget gate scales the old memory; the input gate controls the candidate update and the output gate controls what is exposed. Here new writing is closed to isolate retention. The controls set the gate value directly.',
            'LSTM 增加记忆单元。遗忘门缩放旧记忆，输入门控制写入候选量，输出门控制外露的信息。这里关闭新写入，只观察保留；滑块直接设定门值。',
          ),
          formula: `cₜ = f cₜ₋₁ + i ĝ,  i=0  →  c${steps} = 0.8 × ${n(f)}^${steps} ≈ ${n(c.at(-1)!)}`,
          figure: {
            kind: 'lines',
            xLabel: t('Time', '时间'),
            yLabel: t('State', '状态'),
            x: times,
            series: [
              { name: 'RNN h', values: h },
              { name: 'LSTM c', values: c },
            ],
          },
        },
        {
          title: t('Match the architecture to the task', '按任务选择结构'),
          body: t(
            'A decoder writing a translation can emit a sequence one token at a time. A music model can condition the next note on earlier notes. A reinforcement learner instead receives rewards from actions and estimates their longer-term value. These training signals answer different questions.',
            '翻译解码器可以逐个生成词元，音乐模型可以依据前面的音符预测下一音。强化学习系统从行动得到奖励并估计长期价值。三种训练信号回答的问题不同。',
          ),
          formula: t(
            'state → prediction or action → next state',
            '状态 → 预测或行动 → 下一状态',
          ),
          figure: {
            kind: 'table',
            head: [t('Task', '任务'), t('Learning signal', '学习信号')],
            rows: [
              [
                t('Language', '语言'),
                t('Next observed token', '实际的下一词元'),
              ],
              [
                t('Music', '音乐'),
                t('Next event in the score', '乐谱中的下一事件'),
              ],
              [t('Game', '游戏'), t('Reward over time', '随时间获得的奖励')],
            ],
          },
        },
      ]
    },
    challenge: [
      'If new writing is closed, what value of f preserves the initial memory exactly in this model?',
      '关闭新写入时，本模型中 f 取什么值能完全保留旧记忆？',
    ],
    answer: [
      'Set f = 1. Repeated multiplication by one preserves c₀. The visible hidden state of a full LSTM also uses an output gate and tanh.',
      '设 f=1。反复乘以一会保留 c₀。完整 LSTM 对外输出的隐藏状态还要经过 tanh 与输出门。',
    ],
  },
  {
    ...bookCard('generative-models'),
    sections: [
      'other_approaches_to_deep_neural_nets',
      'on_the_future_of_neural_networks',
    ],
    controls: [
      {
        label: ['Coupling w', '耦合权重 w'],
        min: -3,
        max: 3,
        step: 0.5,
        initial: 2,
      },
      {
        label: ['Input bit v', '输入位 v'],
        min: 0,
        max: 1,
        step: 1,
        initial: 1,
      },
    ],
    frames: ([w, v], t) => {
      const states = [
          [0, 0],
          [0, 1],
          [1, 0],
          [1, 1],
        ],
        scores = states.map(([x, h]) => Math.exp(w * x * h)),
        Z = scores.reduce((a, b) => a + b),
        p = scores.map((z) => z / Z)
      const hidden = sigmoid(w * v),
        next = (1 - hidden) * 0.5 + hidden * sigmoid(w)
      return [
        {
          title: t('Give whole states an energy', '为整个状态赋能量'),
          body: t(
            'A restricted Boltzmann machine connects visible units to hidden units. In this two-bit example each joint configuration has an energy. Enumerating the four states lets us compute the normalization exactly.',
            '受限玻尔兹曼机把可见单元连到隐藏单元。这个两位模型的每种联合状态都有一个能量。这里只有四种状态，可以直接枚举归一化常数。',
          ),
          formula: `E(v,h) = −wvh   ·   Z = Σ exp(−E) ≈ ${n(Z)}`,
          figure: {
            kind: 'table',
            head: ['v', 'h', 'E', 'P(v,h)'],
            rows: states.map(([x, h], i) => [x, h, -w * x * h, n(p[i])]),
          },
        },
        {
          title: t('Infer the hidden bit', '推断隐藏位'),
          body: t(
            'Hold the visible bit fixed and compare the two compatible states. Dividing their masses by their sum gives a Bernoulli probability for h. This is a conditional update in a generative model.',
            '固定可见位，只比较与它相容的两个状态。用质量除以总质量就得到 h 的伯努利概率，这是生成模型的一次条件更新。',
          ),
          formula: `P(h=1 | v=${v}) = σ(wv) ≈ ${n(hidden)}`,
          figure: {
            kind: 'bars',
            label: t('Hidden-bit probability', '隐藏位概率'),
            labels: ['h=0', 'h=1'],
            values: [1 - hidden, hidden],
          },
        },
        {
          title: t('Ask which input comes back', '计算下一次会生成怎样的输入'),
          body: t(
            'Given h, compute the visible distribution again. Average over both possible h values to see a full Gibbs transition without random sampling. A deep belief net can stack learned representations with layerwise pretraining.',
            '给定 h 再算可见分布。对 h 的两种可能加权平均，就能看见一整步 Gibbs 转移，无须随机抽样。深度信念网络可以通过逐层预训练堆叠学到的表示。',
          ),
          formula: `P(v′=1 | v) = (1−pₕ) × 0.5 + pₕσ(w) ≈ ${n(next)}`,
          figure: {
            kind: 'bars',
            label: t('Generated-bit probability', '生成位概率'),
            labels: ['v′=0', 'v′=1'],
            values: [1 - next, next],
          },
        },
        {
          title: t(
            'Separate a prediction from a forecast',
            '区分模型预测与技术展望',
          ),
          body: t(
            'In its 2015 outlook the book explores interfaces that infer user intent and a possible cycle of better products, more data and better models. A label, a generated sample and a measure of user benefit answer three different questions. Data collected by an interface also reflect whom it reached.',
            '原书在 2015 年展望了推断用户意图的界面，以及产品改善、数据增加、模型改进之间可能的循环。标签、生成样本、用户受益指标回答三个不同的问题。界面收集到的数据还受它能触达哪些人影响。',
          ),
          formula: t(
            'input → model → interaction → observed data',
            '输入 → 模型 → 交互 → 被观测的数据',
          ),
          figure: {
            kind: 'table',
            head: [t('Claim', '主张'), t('Evidence to seek', '需要的证据')],
            rows: [
              [
                t('Recognizes an object', '能认物体'),
                t('Held-out labeled examples', '留出的带标签样本'),
              ],
              [
                t('Models the input', '能建模输入'),
                t('Distribution on unseen observations', '对未见观测的分布'),
              ],
              [
                t('Understands intent', '能理解意图'),
                t(
                  'Task success across users and settings',
                  '跨用户、环境的实际任务成功率',
                ),
              ],
            ],
          },
        },
      ]
    },
    challenge: [
      'At w = 0, can the input bit tell you anything about the hidden bit?',
      'w=0 时，可见位还会透露隐藏位的信息吗？',
    ],
    answer: [
      'All four joint states have equal mass. Each conditional is one half, so the two bits are independent.',
      '四个联合状态等概率。各条件概率都是二分之一，因此两位独立。',
    ],
  },
]
