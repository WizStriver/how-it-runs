import {
  embeddings,
  endings,
  examples,
  fmt,
  nouns,
  predict,
  trainOne,
} from './predict'
import type { Experiment, Knob } from './types'

const nounControl: Knob = {
  label: ['Word after “the”', 'the 后面的词'],
  min: 0,
  max: 2,
  step: 1,
  initial: 0,
  options: nouns.map((w) => [w, w]),
}
const weightControl: Knob = {
  label: ['Weight on the first coordinate', '第一个坐标的权重'],
  min: -1,
  max: 3,
  step: 0.25,
  initial: 1,
}
export const basics: Record<string, Experiment> = {
  examples: {
    controls: [
      nounControl,
      {
        label: ['Extra “the cat runs” examples', '新增 “the cat runs” 样本数'],
        min: 0,
        max: 4,
        step: 1,
        initial: 0,
      },
    ],
    frames: ([noun, extra], t) => {
      const { samples, counts } = examples(noun, extra),
        total = samples.length,
        prefix = 'the ' + nouns[noun]
      const chance = counts.map((c) => (total ? c / total : 0))
      const smooth = counts.map((c) => (c + 1) / (total + 2))
      const fraction = (i: number) =>
        total ? fmt(100 * chance[i]) + '%' : t('No estimate', '无法估计')
      return [
        {
          title: t('Hide the ending', '遮住句尾'),
          body: t(
            'In this little collection each sentence ends with naps or runs. The visible words are the input. The hidden word is the answer we want to predict. Pick a noun to see every matching example.',
            '这批短句只以 naps（打盹）或 runs（奔跑）结尾。看到的词是输入，遮住的末词是要猜的答案。选择一个名词，就能看见与它匹配的所有样本。',
          ),
          formula: prefix + ' → ?',
          figure: {
            kind: 'table',
            head: [t('Input', '输入'), t('Ending', '结尾')],
            rows: samples.map((w) => [prefix, w]),
          },
          sampleView: {
            prefix,
            label: t('Matching training sentences', '匹配的训练句子'),
            empty: t(
              'This prefix has no examples. Try cat or dog to see the records.',
              '这段开头没有样本。换成 cat 或 dog 可以看见记录。',
            ),
          },
        },
        {
          title: t('Count the matches', '只数开头相同的句子'),
          body: t(
            'A language model estimates what word may come next given the words already seen. Here we make one tally for each possible ending. Changing the prefix changes which records count. Duplicates are separate observations.',
            '语言模型根据已经看到的词，估计下一个词出现的可能性。这里给每种结尾各记一栏。开头一换，纳入统计的记录也会换；相同句子出现两次，就计两次。',
          ),
          formula: counts.join(' + ') + ' = ' + total,
          figure: {
            kind: 'bars',
            label: t('Observed endings', '实际出现的结尾'),
            labels: endings,
            values: counts,
          },
        },
        {
          title: t('Turn counts into chances', '把计数变成概率'),
          body: t(
            'Divide each count by the number of matching examples. P(naps | the cat) reads “chance of naps given the cat.” The bar after naps means “given.” An unseen prefix has zero observations, so this division has no answer.',
            '用每种结尾的次数除以匹配样本总数。P(naps | the cat) 读作「给定 the cat，接下来是 naps 的概率」。竖线表示「给定」。没有见过的开头对应零个样本，无法做这个除法。',
          ),
          formula: total
            ? `P(naps | ${prefix}) = ${counts[0]} / ${total} ≈ ${fraction(0)}`
            : t('0 / 0 has no defined value', '0 / 0 没有定义'),
          figure: {
            kind: 'table',
            head: [
              t('Ending', '结尾'),
              t('Count', '次数'),
              t('Estimated chance', '估计概率'),
            ],
            rows: endings.map((w, i) => [w, counts[i], fraction(i)]),
          },
        },
        {
          title: t('Try a word with no examples', '遇到从没见过的词'),
          body: t(
            'Select kitten. Give each of our two endings one extra count before division. This is called add-one smoothing. It makes a prediction possible, but gives the same fallback to every unseen noun. How could observations about cat help with kitten?',
            '选 kitten（小猫）。一种补救办法是给两个候选各加一次再计算，这叫平滑。现在能猜了，但任何未见名词都得到相同的起点。怎样才能让 cat 的经验帮到 kitten？',
          ),
          formula: `P(naps | ${prefix}) = (${counts[0]}+1) / (${total}+2) ≈ ${fmt(smooth[0])}`,
          figure: {
            kind: 'bars',
            label: t(
              'Chance after adding one to each count',
              '各加一次后的概率',
            ),
            labels: endings,
            values: smooth,
          },
        },
      ]
    },
    challenge: [
      'With cat selected, add two runs examples. What happens to the unsmoothed chance of naps?',
      '选 cat，再添加两个 runs 样本。平滑前，naps 的概率会怎样？',
    ],
    answer: [
      'It goes from 3/4 to 3/6. The naps count stays at three. Only the denominator grows.',
      '从 3/4 变成 3/6。naps 仍出现三次，增大的是分母。',
    ],
  },
  coordinates: {
    controls: [
      nounControl,
      {
        label: ['Compare with', '用来比较的词'],
        min: 0,
        max: 2,
        step: 1,
        initial: 2,
        options: nouns.map((w) => [w, w]),
      },
    ],
    frames: ([a, b], t) => {
      const x = embeddings[a],
        y = embeddings[b],
        products = x.map((v, j) => v * y[j]),
        sum = products[0] + products[1]
      return [
        {
          title: t('Use an ID as an address', '用编号找到词'),
          body: t(
            'Our vocabulary is a list. An ID is the row number in that list. If cat has ID 0 and dog ID 1, subtraction tells you nothing about their meanings. Reordering the list and its rows together preserves the lookup.',
            '词表是一张名单，编号是它在名单中的行号。cat 编为 0、dog 编为 1，把编号相减得不到语义差别。同时调换名单和对应数据行，查到的数仍然一样。',
          ),
          formula: nouns[a] + ' → ' + a,
          figure: {
            kind: 'table',
            head: ['ID', t('Word', '词')],
            rows: nouns.map((w, i) => [i, w]),
            highlight: a,
          },
        },
        {
          title: t('Read a pair of coordinates', '取出两个坐标'),
          body: t(
            'A vector is an ordered list of numbers. An embedding gives each word such a list. Stacking the rows makes a matrix called E. These starting rows were chosen by hand so you can follow the arithmetic. A trained language model learns its rows from examples.',
            '向量是按顺序排列的一组数。给每个词配这样一行数，就是词嵌入。把各行叠起来得到矩阵 E。本实验手工给定起始行，方便逐项计算。实际语言模型可以从样本中学出这些坐标。',
          ),
          formula: `E[${a}] = [${x.join(', ')}]　 E: 3 × 2`,
          figure: {
            kind: 'table',
            head: [t('Word', '词'), 'x₁', 'x₂'],
            rows: nouns.map((w, i) => [w, ...embeddings[i]]),
            highlight: a,
          },
        },
        {
          title: t('Multiply matching positions', '对应相乘，再相加'),
          body: t(
            'Multiply first coordinate by first, second by second, then add. This number is a dot product. For these particular rows it compares overlap. Its size also depends on vector length. It is one possible comparison rule.',
            '第一项乘第一项，第二项乘第二项，再把结果加起来，得到的数叫点积。在这组坐标上，它衡量重合程度，也受向量长度影响。你可以换比较对象，检验这条规则。',
          ),
          formula: `${x[0]} × ${y[0]} + ${x[1]} × ${y[1]} = ${fmt(sum)}`,
          figure: {
            kind: 'bars',
            label: t('Contributions to the dot product', '点积中每项的贡献'),
            labels: ['x₁ × y₁', 'x₂ × y₂', 'x · y'],
            values: [...products, sum],
          },
          trail: [
            { label: nouns[a], value: '[' + x.join(', ') + ']' },
            { label: nouns[b], value: '[' + y.join(', ') + ']' },
            { label: t('Dot product', '点积'), value: fmt(sum) },
          ],
        },
        {
          title: t('Apply one rule to all rows', '一条规则作用于所有行'),
          body: t(
            'Write the comparison word’s coordinates as a column v. Hold v fixed and repeat the dot product for every row of the word table E. Writing the three results as a column is exactly matrix times vector. In E v, the two inner dimensions match. One output number remains per word. Nearby rows can give similar scores to the same rule.',
            '把比较词的坐标竖着写成一列，记作 v。固定 v，让词表 E 的每一行都和它做一次点积。三个结果竖着排，就是矩阵乘向量。E v 中间的两个维度都等于 2，每个词行最终得到一个输出。相近的行面对同一条规则可以给出相近分数。',
          ),
          formula: '(3 × 2) × (2 × 1) → (3 × 1)',
          figure: {
            kind: 'table',
            head: [
              t('Row', '行'),
              t('Score against', '比较对象') + ' ' + nouns[b],
            ],
            rows: embeddings.map((row, i) => [
              nouns[i],
              Number(fmt(row[0] * y[0] + row[1] * y[1])),
            ]),
            highlight: a,
          },
        },
      ]
    },
    challenge: [
      'Using kitten as the comparison word, does cat or dog receive the higher score? Can you reproduce it without the diagram?',
      '以 kitten 为比较对象，cat 和 dog 谁的得分更高？能不看图算出来吗？',
    ],
    answer: [
      'cat scores 0.75×0.65 + 0.25×0.35 = 0.575. dog scores 0.425. This result follows from the chosen coordinates.',
      'cat 得到 0.75×0.65 + 0.25×0.35 = 0.575，dog 得到 0.425。这是当前坐标算出来的结果。',
    ],
  },
  network: {
    controls: [
      nounControl,
      weightControl,
      {
        label: ['Starting offset (bias)', '起始偏移（偏置）'],
        min: -1,
        max: 1,
        step: 0.25,
        initial: 0,
      },
    ],
    frames: ([word, w, b], t) => {
      const m = predict(word, w, b)
      const gateInputs = [...new Set([-3, -2, -1, 0, 1, 2, 3, m.sum])].sort(
        (a, b) => a - b,
      )
      return [
        {
          title: t('Weigh the evidence', '给两项证据加权'),
          body: t(
            'A weight says how much an input contributes. A bias is the starting offset. Our single hidden neuron multiplies the first coordinate by the adjustable weight, subtracts the second, and adds the bias. The total is called z.',
            '权重表示一个输入贡献多少，偏置表示起始偏移。这里的隐藏神经元先用可调权重乘第一个坐标，再减第二个坐标，最后加偏置。我们用 z 表示这笔总账。',
          ),
          formula: `z = ${w} × ${m.x} − ${m.y} + (${b}) = ${fmt(m.sum)}`,
          figure: {
            kind: 'bars',
            label: t('Signed contributions', '各项带符号的贡献'),
            labels: ['w × x₁', '−x₂', 'b', 'z'],
            values: [w * m.x, -m.y, b, m.sum],
          },
        },
        {
          title: t('Pass through a gate', '让总分经过一道门'),
          body: t(
            'Keep positive totals and replace negative totals with zero. This bent rule is called ReLU, an activation function. Without a bend, stacking weighted sums would collapse to one weighted sum. The hidden value h becomes the input to another layer, a group of units performing the next calculation.',
            '保留正数，负数改成零，这条有拐点的规则叫 ReLU，是一种激活函数。如果没有这样的拐点，多次加权求和仍可合成一次。隐藏值 h 交给下一层，一层就是一起执行下一步计算的一组单元。',
          ),
          formula: `h = max(0, ${fmt(m.sum)}) = ${fmt(m.hidden)}`,
          figure: {
            kind: 'lines',
            xLabel: t('Weighted input z', '加权输入 z'),
            yLabel: t('Hidden value h', '隐藏值 h'),
            x: gateInputs,
            series: [
              { name: 'ReLU', values: gateInputs.map((z) => Math.max(0, z)) },
            ],
            focus: gateInputs.indexOf(m.sum),
          },
        },
        {
          title: t('Give each ending a score', '分别为候选词打分'),
          body: t(
            'The output layer has two units. One reads h with weight +1, the other with weight −1. The resulting scores, called logits, can be negative. Follow the arrows to see the input, intermediate calculation and outputs. Stacking more such layers is what depth refers to.',
            '输出层有两个单元，一个按 +1 读取 h，一个按 −1 读取 h。得到的原始分数叫 logits，可以为负。顺着箭头可以看到输入、中间计算、两个输出。深度学习里的「深」，指的是这样依次叠起多层计算。',
          ),
          formula: `[s₀, s₁] = [h, −h] = [${m.scores.map(fmt).join(', ')}]`,
          figure: {
            kind: 'network',
            label: t(
              'Coordinates → hidden unit → naps / runs',
              '坐标 → 隐藏单元 → naps / runs',
            ),
            layers: [[m.x, m.y], [m.hidden], m.scores],
            weights: [[[w, -1]], [[1], [-1]]],
            activeLayer: 2,
          },
        },
        {
          title: t('Share a total of one', '把总概率一分为二'),
          body: t(
            'Turn each score into a positive number with exp. A score of 0 gives 1. Raising any score by 1 multiplies its positive number by about 2.72. Divide each by their sum. The resulting probabilities add to one. This rule is softmax. Equal scores split the probability evenly. With these particular output weights, runs can reach a tie but can never lead.',
            '用指数函数 exp 把分数变成正数。分数为 0 时得到 1。任何分数加 1，得到的正数都会变成原来的约 2.72 倍。把各项除以两项之和，就会得到总和为 1 的概率。这条规则叫 softmax。分数相同时，两词各占一半。这组特定输出权重下，runs 最多打成平手。',
          ),
          formula: `P(naps) = ${fmt(m.mass[0])} / (${fmt(m.mass[0])} + ${fmt(m.mass[1])}) ≈ ${fmt(m.p[0])}`,
          figure: {
            kind: 'bars',
            label: t('Probability (%)', '概率（%）'),
            labels: endings,
            values: m.p.map((p) => 100 * p),
          },
          trail: [
            {
              label: t('Scores', '原始分数'),
              value: m.scores.map(fmt).join(' / '),
            },
            {
              label: t('Positive masses', '取指数'),
              value: m.mass.map(fmt).join(' / '),
            },
            {
              label: t('Probabilities', '概率'),
              value: m.p.map(fmt).join(' / '),
            },
          ],
        },
      ]
    },
    challenge: [
      'With cat, bias 0 and weight 0, how much probability goes to each ending? Explain the gate’s role.',
      '选 cat，将偏置和权重都设为零。两个候选各分到多少概率？门在其中起什么作用？',
    ],
    answer: [
      'z is −0.25, so ReLU gives zero. Both scores are zero, both exponentials are one, and the probabilities are ½ and ½.',
      'z 为 −0.25，经过 ReLU 变为零。两个原始分数都是零，取指数后都为一，概率各为一半。',
    ],
  },
  learning: {
    controls: [
      {
        label: ['Observed answer', '样本给出的答案'],
        min: 0,
        max: 1,
        initial: 1,
        step: 1,
        options: endings.map((w) => [w, w]),
      },
      weightControl,
      {
        label: ['Step size', '更新步长'],
        min: 0,
        max: 1,
        step: 0.1,
        initial: 0.5,
      },
    ],
    frames: ([target, w, rate], t) => {
      const m = trainOne(0, w, target, rate),
        p = m.before.p[target]
      const nudge = 0.001
      const nudgedLoss = -Math.log(predict(0, w + nudge, 0).p[target])
      const slopeEstimate = (nudgedLoss - m.lossBefore) / nudge
      return [
        {
          title: t('Reveal the target', '揭开真正的末词'),
          body: t(
            'Training supplies a known ending. The same network first guesses with its current weights. Use the probability it gave the observed word to score the guess. When we use the model to predict without an answer or an update, that is called inference.',
            '训练样本带有已知结尾。还是上篇那个网络，先用现有权重猜一次，再看它给实际末词分了多少概率。使用模型猜新词时，答案仍然遮着，只预测、不更新。这叫推理。',
          ),
          formula: `the cat → ${endings[target]}　 p = ${fmt(p)}`,
          figure: {
            kind: 'table',
            head: [
              t('Word', '词'),
              t('Probability', '预测概率'),
              t('Observed', '真实标签'),
            ],
            rows: endings.map((e, i) => [
              e,
              Number(fmt(m.before.p[i])),
              Number(i === target),
            ]),
            highlight: target,
          },
        },
        {
          title: t('Measure the cost of the guess', '给这次猜测计一次损失'),
          body: t(
            'Loss is a number to make smaller. Here it is −ln(p) for the observed answer. The logarithm undoes exp. A confident correct guess costs little; giving the right word almost no probability is expensive. This is cross-entropy for one observed class.',
            '损失是希望减小的数。这里对正确答案的概率 p 取 −ln(p)。自然对数 ln 是指数 exp 的反函数。给正确词很高概率时损失很小，几乎不给它概率时损失很大。这就是单个真实类别的交叉熵。',
          ),
          formula: `C = −ln(${fmt(p)}) ≈ ${fmt(m.lossBefore)}`,
          figure: {
            kind: 'table',
            head: [
              t('Probability on observed word', '正确词的概率'),
              t('Loss', '损失'),
            ],
            rows: [
              [0.01, 4.6052],
              [0.5, 0.6931],
              [0.99, 0.0101],
              [Number(fmt(p)), Number(fmt(m.lossBefore))],
            ],
            highlight: 3,
          },
        },
        {
          title: t(
            'Nudge a weight and measure the slope',
            '轻推一下权重，量出斜率',
          ),
          body: t(
            'Imagine moving right on a graph whose height is the loss. Move w right by 0.001 and run the whole prediction again. Divide the change in height by the distance moved. A positive slope means larger w raises the loss nearby. A negative slope means it lowers the loss. Compare your measured slope with the next step.',
            '想象一条曲线：向右走表示 w 增大，高度表示损失。把 w 增大 0.001，重新预测一次，用高度的变化除以向右走的距离。斜率为正，表示在这里向右走损失会上升；斜率为负则会下降。下一步可以核对这个实测值。',
          ),
          formula: `ΔC / Δw ≈ (${nudgedLoss.toFixed(6)} − ${m.lossBefore.toFixed(6)}) / 0.001 ≈ ${fmt(slopeEstimate)}`,
          figure: {
            kind: 'table',
            head: [t('Weight', '权重'), t('Loss', '损失')],
            rows: [
              [w, m.lossBefore.toFixed(6)],
              [w + nudge, nudgedLoss.toFixed(6)],
            ],
          },
        },
        {
          title: t('Trace the slope backward', '沿计算路径向后求斜率'),
          body: t(
            'Start at the two scores. Each local loss slope equals its predicted probability minus its label (1 for the observed word, 0 for the other). The two scores read h with slopes +1 and −1, so subtract their signals. Multiply by the gate slope and the first input to reach w. Multiplying local slopes along a path is the chain rule. Applying it backward through the network is backpropagation. At the gate’s corner we use slope zero.',
            '从两个词的分数往回走。损失对一个分数的斜率等于预测概率减标签（真实词为 1，另一个词为 0）。两个分数读取 h 时的斜率是 +1 和 −1，所以先把两路信号相减。再乘门的斜率和第一个输入，就追到了 w。沿一条路径把局部斜率相乘，叫链式法则；沿网络往回这样算，就是反向传播。门的拐点取斜率零。',
          ),
          detail: {
            title: t(
              'Why does probability minus label appear?',
              '为什么会出现「概率减标签」？',
            ),
            body: t(
              'Let s₀ and s₁ be the two scores, and S = exp(s₀) + exp(s₁). The observed word gets p = exp(its score) / S. Taking −ln gives C = ln(S) − its score. If we nudge score i, the first term has slope exp(sᵢ)/S, its probability. The subtracted score has slope 1 only if i is the observed word. Together the slope is pᵢ − yᵢ.',
              '把两个分数记作 s₀、s₁，令 S = exp(s₀) + exp(s₁)。真实词的概率等于 exp(真实词分数) / S。取负对数得到 C = ln(S) − 真实词分数。轻推第 i 个分数时，第一项的斜率是 exp(sᵢ)/S，正好是它的概率；减去的那一项只有在 i 是真实词时才有斜率 1。两部分相减就是 pᵢ − yᵢ。',
            ),
          },
          formula: `∂C/∂w = (${fmt(m.error[0])} − (${fmt(m.error[1])})) × ${m.gateSlope} × ${m.before.x} ≈ ${fmt(m.gradient)}`,
          figure: {
            kind: 'bars',
            label: t(
              'Backward factors and resulting slope',
              '反向传播的各项与最终斜率',
            ),
            labels: ['∂C/∂h', '∂h/∂z', '∂z/∂w', '∂C/∂w'],
            values: [m.readoutSlope, m.gateSlope, m.before.x, m.gradient],
          },
        },
        {
          title: t('Update, then predict again', '改一个权重，再算一遍'),
          body: t(
            'Collect the slopes for all trainable parameters and you have a gradient. Here the gradient has one entry. Subtract that slope times the step size from w for one gradient-descent update. Only w is trainable here so you can follow its effect. In a larger model the same chain rule also reaches other weights and the selected embedding row. A smaller loss on this example still needs a check on unseen examples.',
            '把所有可训练参数的斜率排起来，就得到梯度。这一步只训练 w，梯度里只有一个数。从 w 中减去步长乘这个数，就是一次梯度下降。在更大的模型中，同一条链式法则也能一路算到其他权重和选中的嵌入行。这个样本上损失变小以后，还要用没见过的样本检验。',
          ),
          formula: `w′ = ${w} − ${rate} × (${fmt(m.gradient)}) ≈ ${fmt(m.nextWeight)}`,
          figure: {
            kind: 'table',
            head: [
              t('Quantity', '观察量'),
              t('Before', '更新前'),
              t('After', '更新后'),
            ],
            rows: [
              ['w', w, Number(fmt(m.nextWeight))],
              [
                'P(' + endings[target] + ')',
                Number(fmt(p)),
                Number(fmt(m.after.p[target])),
              ],
              ['C', Number(fmt(m.lossBefore)), Number(fmt(m.lossAfter))],
            ],
          },
          trail: [
            { label: t('Old loss', '原损失'), value: fmt(m.lossBefore) },
            { label: t('New weight', '新权重'), value: fmt(m.nextWeight) },
            { label: t('New loss', '新损失'), value: fmt(m.lossAfter) },
          ],
        },
        {
          title: t(
            'Try the updated weight on kitten',
            '用改过的权重再猜 kitten',
          ),
          body: t(
            'The update saw only cat. Run kitten through the same network before and after changing w. Since both words use that weight, the prediction for kitten can change too. The hand-set coordinates determine how much carries over. To find out whether that change helps, we would need actual kitten examples.',
            '刚才只给模型看了 cat 的答案。换成 kitten，把权重更新前后分别算一次。这两个词共用同一个权重，kitten 的预测也可能跟着变。能借到多少经验取决于给定的坐标。借来的经验好不好，要等看到真实的 kitten 样本才能检验。',
          ),
          formula: `w: ${fmt(w)} → ${fmt(m.nextWeight)}　 P(${endings[target]} | the kitten)`,
          figure: {
            kind: 'table',
            head: [
              t('Input word', '输入词'),
              t('Chance before', '更新前概率'),
              t('Chance after', '更新后概率'),
            ],
            rows: nouns.map((word, i) => [
              word,
              fmt(predict(i, w, 0).p[target]),
              fmt(predict(i, m.nextWeight, 0).p[target]),
            ]),
            highlight: 2,
          },
        },
        {
          title: t(
            'Let the word learn its own coordinates',
            '让词也能学出自己的坐标',
          ),
          body: t(
            'Start again from the original guess. This time hold w fixed and update just the two coordinates looked up for cat. A tiny change in the first coordinate changes z by w times that change. The second has slope −1. The other word rows were never read, so their coordinates stay put on this example. Repeating this across examples is how a lookup table can learn.',
            '从同一次原始预测重新开始，这回固定 w，只更新查出来的 cat 两个坐标。第一个坐标变一点，z 会改变这点变化的 w 倍；第二个坐标对应的斜率是 −1。这个样本只查了 cat，因此其他词行保持原值。许多样本反复这样更新，查找表就能学出词的表示。',
          ),
          formula: `E′[cat] = [${m.rowAfter.map(fmt).join(', ')}]　 P(${endings[target]}) ≈ ${fmt(m.rowPrediction.p[target])}`,
          figure: {
            kind: 'table',
            head: [
              t('Word', '词'),
              t('Original row', '更新前'),
              t('After this example', '本样本更新后'),
            ],
            rows: nouns.map((word, i) => [
              word,
              embeddings[i].map(fmt).join(', '),
              (i === 0 ? m.rowAfter : embeddings[i]).map(fmt).join(', '),
            ]),
            highlight: 0,
          },
        },
      ]
    },
    challenge: [
      'Predict two ways to get exactly the same weights after the update. Try each one.',
      '预测两种让更新前后权重完全相同的办法，然后分别验证。',
    ],
    answer: [
      'Set the step size to zero. Alternatively, give the hidden gate a negative input (try w = 0). Its slope then blocks this weight’s gradient, even with a nonzero step size.',
      '一是把步长调为零。二是让门的输入为负（例如 w = 0），斜率为零会阻断这个权重的梯度，哪怕步长非零也不会更新。',
    ],
  },
}
