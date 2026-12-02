import { bookEdges } from '../../knowledge/book'
import type { LiveQuestion, Pair, ReturnCheck } from '../../knowledge/types'
import { p, scalar, fmt } from '../../knowledge/book-primitives'
import type { Figure, Frame } from './types'
import { sigmoid } from './types'
import { tower } from './ch4'
import { DEFAULT_W2, DEFAULT_B2 } from './ch2'

type Source = { inputs: number[]; frames: Frame[] }
type Calculation = (s: Source) => ReturnCheck

function read<K extends Figure['kind']>(
  s: Source,
  index: number,
  kind: K,
): Extract<Figure, { kind: K }> {
  const fig = s.frames[index].figure
  if (fig.kind !== kind) throw new Error('Nielsen question expected ' + kind + ' in frame ' + index)
  return fig as Extract<Figure, { kind: K }>
}

// Inputs and figures come from the same run that is on screen, including unsaved slider edits.
function answer(
  question: Pair,
  result: number,
  reason: Pair,
  alternatives: number[],
  precision = 3,
): ReturnCheck {
  const resultText = fmt(result, precision)
  const pool = [...new Set([...alternatives, 0, 1, -1, 2].map((x) => fmt(x, precision)))].filter(
    (x) => x !== resultText,
  )
  const choices = pool.slice(0, 2)
  const correct = Math.abs(Math.round(result * 100) + question[0].length) % 3
  choices.splice(correct, 0, resultText)
  return { question, answers: choices.map(scalar), correct, reason }
}

const calculations: Record<string, Calculation[]> = {
  neurons: [
    ({ inputs: [a, b, bias] }) => {
      const z = bias - 2 * a - 2 * b,
        gate = sigmoid(z)
      return answer(
        p(
          'With inputs ' + a + ' and ' + b + ' and bias ' + bias + ', what is the smooth output?',
          '输入 ' + a + '、' + b + '，偏置 ' + bias + '，平滑门输出多少？',
        ),
        gate,
        p(
          'The signed total is ' +
            bias +
            ' − 2×' +
            a +
            ' − 2×' +
            b +
            ' = ' +
            z +
            '. The sigmoid maps it to ' +
            fmt(gate) +
            '.',
          '带符号总分为 ' +
            bias +
            ' − 2×' +
            a +
            ' − 2×' +
            b +
            ' = ' +
            z +
            '，sigmoid 输出 ' +
            fmt(gate) +
            '。',
        ),
        [1 - gate, Number(z > 0), 0.5],
      )
    },
  ],
  digits: [
    (s) => {
      const flip = s.inputs[2],
        pixels = read(s, 0, 'grid').values
      const slot = flip || 1,
        r = Math.floor((slot - 1) / 3),
        c = (slot - 1) % 3,
        value = pixels[r][c]
      return answer(
        p(
          'In your ' +
            (flip ? 'flipped' : 'clean') +
            ' glyph, what value reaches slot ' +
            slot +
            ' (count from 1)?',
          '按你当前的' +
            (flip ? '翻转' : '干净') +
            '字形，从 1 开始数，第 ' +
            slot +
            ' 格输入收到什么值？',
        ),
        value,
        p(
          'Three pixels fill each row. Slot ' +
            slot +
            ' is row ' +
            (r + 1) +
            ', column ' +
            (c + 1) +
            ', where the current bitmap reads ' +
            value +
            '.',
          '每行有三格。第 ' +
            slot +
            ' 个数来自第 ' +
            (r + 1) +
            ' 行、第 ' +
            (c + 1) +
            ' 列，当前位图在这里是 ' +
            value +
            '。',
        ),
        [1 - value, slot + 1],
      )
    },
    (s) => {
      const scores = read(s, 2, 'bars'),
        which = scores.values.indexOf(Math.max(...scores.values))
      return {
        question: p(
          'Which digit label wins with your current pixels and training epoch?',
          '按当前的像素和训练轮数，哪个数字标签胜出？',
        ),
        answers: scores.labels.map(scalar),
        correct: which,
        reason: p(
          'The output row is [' +
            scores.values.map((v) => fmt(v)) +
            ']. Its largest entry is in the slot for digit ' +
            scores.labels[which] +
            '.',
          '当前输出行是 [' +
            scores.values.map((v) => fmt(v)) +
            ']，最大值所在格对应数字 ' +
            scores.labels[which] +
            '。',
        ),
      }
    },
  ],
  descent: [
    (s) => {
      const votes = read(s, 1, 'table').rows.map((x) => Number(x[1])),
        total = votes.reduce((a, b) => a + b, 0),
        g = total / votes.length
      return answer(
        p(
          'At w = ' + s.inputs[0] + ', what slope does your batch contribute?',
          'w = ' + s.inputs[0] + ' 时，当前小批量给出的斜率是多少？',
        ),
        g,
        p(
          'The signed sample slopes [' +
            votes +
            '] sum to ' +
            fmt(total) +
            '. Dividing by ' +
            votes.length +
            ' gives ' +
            fmt(g) +
            '.',
          '逐样本斜率 [' +
            votes +
            '] 相加得 ' +
            fmt(total) +
            '，除以 ' +
            votes.length +
            ' 得 ' +
            fmt(g) +
            '。',
        ),
        [total, -g, g * s.inputs[1]],
      )
    },
    (s) => {
      const [old, delta, next] = read(s, 2, 'bars').values
      return answer(
        p(
          'From w = ' + old + ' and η = ' + s.inputs[1] + ', where does this batch update land?',
          '从 w = ' + old + ' 出发，η = ' + s.inputs[1] + ' 时，这个批次把权重更新到哪里？',
        ),
        next,
        p(
          'Multiply the batch slope by the negative step size. Its signed movement is ' +
            fmt(delta) +
            ', so ' +
            old +
            ' + (' +
            fmt(delta) +
            ') = ' +
            fmt(next) +
            '.',
          '批次斜率乘负步长，得到位移 ' +
            fmt(delta) +
            '。因此 ' +
            old +
            ' + (' +
            fmt(delta) +
            ') = ' +
            fmt(next) +
            '。',
        ),
        [old, old - delta, delta],
      )
    },
  ],
  'ch2-matrix-forward': [
    (s) => {
      const [x1, x2] = read(s, 0, 'network').layers[0],
        [w1, w2] = DEFAULT_W2[0],
        bias = DEFAULT_B2[0],
        z = x1 * w1 + x2 * w2 + bias
      return answer(
        p(
          'What is the first hidden score before its sigmoid?',
          '第一隐藏元在进入 sigmoid 前的总分是多少？',
        ),
        z,
        p(
          'Use row 1 only: ' +
            w1 +
            ' × ' +
            x1 +
            ' + (' +
            w2 +
            ') × ' +
            x2 +
            ' + ' +
            bias +
            ' = ' +
            fmt(z) +
            '.',
          '只取第 1 行：' +
            w1 +
            ' × ' +
            x1 +
            ' + (' +
            w2 +
            ') × ' +
            x2 +
            ' + ' +
            bias +
            ' = ' +
            fmt(z) +
            '。',
        ),
        [z - bias, sigmoid(z), 0],
      )
    },
    (s) => {
      const values = read(s, 3, 'grid').values,
        [signal, slope, product] = values.map((line) => line[0])
      return answer(
        p(
          'What error survives the first hidden gate in the elementwise product?',
          '按格相乘后，第一隐藏元的门放过多少误差？',
        ),
        product,
        p(
          'Multiply entries that belong to the same hidden unit: ' +
            signal +
            ' × ' +
            slope +
            ' ≈ ' +
            product +
            ' (display rounding).',
          '取同一隐藏元的两项相乘：' + signal + ' × ' + slope + ' ≈ ' + product + '（显示时取近似值）。',
        ),
        [signal, slope, values[2][1]],
        4,
      )
    },
  ],
  'ch2-bp-equations': [
    (s) => {
      const rows = read(s, 2, 'table').rows,
        gradient = Number(rows[1][2]),
        biasGradient = Number(rows[0][2])
      return answer(
        p(
          'What gradient belongs to the first output weight w³₁₁ in this network?',
          '当前网络的第一个输出权重 w³₁₁ 收到多少梯度？',
        ),
        gradient,
        p(
          'Its incoming activation scales the output error ' +
            fmt(biasGradient, 5) +
            ', giving ' +
            fmt(gradient, 5) +
            '. Perturbing only that weight gives ' +
            rows[1][3] +
            ' by finite differences.',
          '输入激活乘输出误差 ' +
            fmt(biasGradient, 5) +
            '，得到 ' +
            fmt(gradient, 5) +
            '。只拨动这个权重，数值差分也给出 ' +
            rows[1][3] +
            '。',
        ),
        [biasGradient, -gradient, Number(rows[2][2])],
        5,
      )
    },
  ],
  'ch2-minibatch-step': [
    (s) => {
      const samples = read(s, 0, 'table').rows,
        values = read(s, 1, 'bars').values,
        g = values[0]
      return answer(
        p(
          'Across your ' +
            samples.length +
            ' example(s), what mean gradient reaches hidden weight w²₁₁?',
          '当前 ' + samples.length + ' 条样本给隐藏权重 w²₁₁ 的平均梯度是多少？',
        ),
        g,
        p(
          'Average the signed entries [' +
            samples.map((r) => r[3]) +
            '] using full precision; the displayed mean is ' +
            fmt(g, 4) +
            '. Multiplying by −η gives the step ' +
            values[1] +
            '.',
          '把样本的带符号梯度 [' +
            samples.map((r) => r[3]) +
            '] 用完整精度求均值，显示为 ' +
            fmt(g, 4) +
            '。乘以 −η，得到位移 ' +
            values[1] +
            '。',
        ),
        [-g, values[1], Number(samples[0][3])],
        4,
      )
    },
  ],
  'ch2-speed-big-picture': [
    (s) => {
      const t = read(s, 1, 'table'),
        selected = t.rows[t.highlight!],
        count = Number(selected[1])
      return answer(
        p(
          'For your ' +
            count +
            ' parameters, how many forward passes check every slope with one-sided differences?',
          '当前有 ' + count + ' 个参数，用单侧差分逐一检查所有斜率，需要几次前向计算？',
        ),
        count + 1,
        p(
          'Reuse one unchanged baseline. Each of the ' +
            count +
            ' distinct perturbations needs one more evaluation, giving ' +
            (count + 1) +
            ' forward passes.',
          '基准损失只算一次。' +
            count +
            ' 次不同参数扰动各要再算一次，合计 ' +
            (count + 1) +
            ' 次前向。',
        ),
        [2, count, 2 * count],
      )
    },
  ],
  'ch3-cross-entropy-softmax': [
    (s) => {
      const z = s.inputs[0],
        a = sigmoid(z),
        slope = a * (1 - a),
        quadratic = a * slope
      return answer(
        p(
          'For target 0 and initial score ' + z + ', what is the quadratic-loss score gradient?',
          '目标为 0、初始总分为 ' + z + ' 时，平方损失对总分的梯度是多少？',
        ),
        quadratic,
        p(
          'Activation ' +
            fmt(a) +
            ' is its error from 0. The gate multiplies it by local slope ' +
            fmt(slope) +
            ' to give ' +
            fmt(quadratic) +
            '.',
          '激活 ' +
            fmt(a) +
            ' 也是它偏离目标 0 的误差，再乘门的局部斜率 ' +
            fmt(slope) +
            '，得到 ' +
            fmt(quadratic) +
            '。',
        ),
        [a, slope, -quadratic],
      )
    },
    (s) => {
      const [a, b, c] = read(s, 2, 'bars').values
      return answer(
        p(
          'With rival boost ' + s.inputs[2] + ', what probability belongs to class 0?',
          '竞争类别得分增加 ' + s.inputs[2] + ' 后，类别 0 的概率是多少？',
        ),
        a,
        p(
          'The three scores compete in the same denominator. Their shares are [' +
            [a, b, c].map((x) => fmt(x)) +
            ']; the first belongs to the target.',
          '三个得分共用一个归一化分母，三份为 [' +
            [a, b, c].map((x) => fmt(x)) +
            ']，第一份属于目标类别。',
        ),
        [b, c, 1 - a],
      )
    },
  ],
  'ch3-overfitting-l1-l2': [
    (s) => {
      const [train, val] = read(s, 0, 'lines').series.map((line) => line.values.at(-1)!)
      return answer(
        p(
          'With the selected regularization and noise, what is the final validation MSE?',
          '在所选正则化和噪声下，最后的验证均方误差是多少？',
        ),
        val,
        p(
          'The training curve ends at ' +
            train +
            ' and the held-out curve at ' +
            val +
            '. Validation uses examples excluded from weight fitting.',
          '训练曲线终点为 ' + train + '，留出集曲线终点为 ' + val + '。验证所用的数据没有参与拟合权重。',
        ),
        [train, Math.abs(train - val), val * 2],
        4,
      )
    },
    (s) => {
      const weights = read(s, 2, 'bars').values,
        count = weights.filter((w) => Math.abs(w) > 1e-4).length
      return answer(
        p(
          'How many of the six feature coefficients exceed 0.0001 in magnitude?',
          '六个特征系数中，有几个的绝对值超过 0.0001？',
        ),
        count,
        p(
          'Inspect the six fitted weights, excluding the unpenalized bias. With λ = ' +
            s.inputs[1] +
            ' the count above the cutoff is ' +
            count +
            ' of 6.',
          '检查六个拟合特征权重，免惩罚偏置不纳入计数。当前 λ = ' +
            s.inputs[1] +
            '，超过阈值的共有 ' +
            count +
            ' 个。',
        ),
        [6 - count, Math.max(0, count - 1), Math.min(6, count + 1)],
      )
    },
  ],
  'ch3-dropout-augmentation': [
    (s) => {
      const hidden = read(s, 0, 'network').layers[1],
        kept = hidden.filter((v) => v !== 0).length
      return answer(
        p(
          'With p = ' + s.inputs[0] + ', how many hidden units are active in this particular mask?',
          'p = ' + s.inputs[0] + ' 时，此次显示的掩码里几个隐藏元仍在传值？',
        ),
        kept,
        p(
          'Count the nonzero entries of [' +
            hidden +
            ']: ' +
            kept +
            ' of ' +
            hidden.length +
            ' contribute. The keep probability describes repeated draws.',
          '数 [' +
            hidden +
            '] 的非零格：' +
            hidden.length +
            ' 个里有 ' +
            kept +
            ' 个贡献输出。保留概率描述多次抽样的规律。',
        ),
        [hidden.length - kept, Math.min(4, kept + 1), 0],
      )
    },
    (s) => {
      const values = read(s, 1, 'bars').values,
        average = values[3]
      return answer(
        p(
          'At keep probability ' +
            s.inputs[0] +
            ', which score equals the probability-weighted average over 16 masks?',
          '保留率为 ' + s.inputs[0] + '，对 16 种掩码按概率加权，分数是多少？',
        ),
        average,
        p(
          'This book experiment uses unscaled retained activations during training. Its linear readout on average is p times the unmasked score: ' +
            average +
            '. The inverted-dropout convention scales retained activations during training instead.',
          '本书算例在训练时直接保留激活。线性读出取期望等于全开分数乘 p，即 ' +
            average +
            '。倒置 dropout 则在训练时缩放保留下来的激活。',
        ),
        [values[0], values[1], average / s.inputs[0]],
      )
    },
  ],
  'ch3-weight-init': [
    (s) => {
      const table = read(s, 2, 'table').rows,
        naive = Number(table[0][1]),
        scaled = Number(table[1][1])
      return answer(
        p(
          'For the naive initializer, what theoretical standard deviation does your summed input reach?',
          '当前设置下，朴素初始化的输入总分达到多大的理论标准差？',
        ),
        naive,
        p(
          'Independent active inputs add variance; taking the square root converts it back to score units. Here the naive spread is ' +
            naive +
            ' and the scaled spread ' +
            scaled +
            '.',
          '独立激活输入的方差相加，再开平方才回到总分的单位。当前朴素初始化的标准差为 ' +
            naive +
            '，缩放后为 ' +
            scaled +
            '。',
        ),
        [scaled, naive * naive, 0],
        2,
      )
    },
  ],
  'ch3-hyperparams-splits': [
    (s) => {
      const curve = read(s, 1, 'lines'),
        values = curve.series[1].values,
        best = values.indexOf(Math.min(...values)),
        stop = curve.x[curve.focus!]
      return answer(
        p(
          'With patience ' + s.inputs[1] + ', at which epoch does the validation rule stop this run?',
          '耐心值为 ' + s.inputs[1] + ' 时，验证集规则在哪一轮触发停止？',
        ),
        stop,
        p(
          'Validation loss is lowest at epoch ' +
            curve.x[best] +
            '. After ' +
            s.inputs[1] +
            ' subsequent checks without improvement the stop is epoch ' +
            stop +
            '.',
          '验证损失在第 ' +
            curve.x[best] +
            ' 轮最低，此后连续 ' +
            s.inputs[1] +
            ' 次没有改善，在第 ' +
            stop +
            ' 轮触发停止。',
        ),
        [curve.x[best], Math.max(0, stop - 1), stop + 1],
      )
    },
  ],
  'ch3-momentum-neurons-stories': [
    (s) => {
      const [mu, eta] = s.inputs,
        first = -3 * eta,
        carry = mu * first
      return answer(
        p(
          'During the second update, how much of the first u movement survives at μ = ' + mu + '?',
          '第二次更新时，按 μ = ' + mu + ' 会继承第一次 u 位移中的多少？',
        ),
        carry,
        p(
          'The valley starts at u = 3, with u-slope 3 and no velocity. Its first u movement is −' +
            eta +
            ' × 3 = ' +
            fmt(first) +
            '. Before the second gradient is added, the carry is ' +
            mu +
            ' × (' +
            fmt(first) +
            ') = ' +
            fmt(carry) +
            '.',
          '窄谷从 u = 3 出发，u 方向斜率为 3，初速度为零。第一步位移为 −' +
            eta +
            ' × 3 = ' +
            fmt(first) +
            '。第二步加入新梯度前，继承 ' +
            mu +
            ' × (' +
            fmt(first) +
            ') = ' +
            fmt(carry) +
            '。',
        ),
        [first, -carry, mu],
      )
    },
  ],
  bumps: [
    (s) => {
      const curve = read(s, 1, 'lines'),
        index = curve.focus!,
        [a, b, c] = curve.series.map((line) => line.values[index])
      return answer(
        p(
          'At x = ' + s.inputs[2] + ', what is the soft interval height?',
          '在 x = ' + s.inputs[2] + '，软区间的高度是多少？',
        ),
        c,
        p(
          'The left response ' +
            fmt(a) +
            ' minus the right response ' +
            fmt(b) +
            ' gives ' +
            fmt(c) +
            ' before scaling.',
          '左边缘的 ' + fmt(a) + ' 减去右边缘的 ' + fmt(b) + '，得到还未缩放的高度 ' + fmt(c) + '。',
        ),
        [a + b, -c, b],
      )
    },
  ],
  approximation: [
    (s) => {
      const [bins] = s.inputs,
        width = 1 / bins
      return answer(
        p(
          'With ' + bins + ' equal intervals covering [0,1], what width does each height represent?',
          bins + ' 个等宽区间覆盖 [0,1]，每个高度对应多宽？',
        ),
        width,
        p(
          'Divide the total width 1 by ' +
            bins +
            ' to get ' +
            fmt(width) +
            '. Each interval samples its height near the midpoint.',
          '总宽 1 除以 ' + bins + '，得到 ' + fmt(width) + '。每段在中点附近取目标高度。',
        ),
        [1 / (bins + 1), bins, 0.5 * width],
      )
    },
  ],
  towers: [
    (s) => {
      const [x, y, k] = s.inputs,
        val = tower(x, y, k)
      return answer(
        p(
          'For probe (' + x + ', ' + y + '), what activation leaves the intersection gate?',
          '探测点 (' + x + ', ' + y + ') 的交集门输出是多少？',
        ),
        val,
        p(
          'Select a strip for x and another for y. Add their heights, subtract 1.5, multiply by 12 and apply sigmoid. At steepness ' +
            k +
            ' the result is ' +
            fmt(val) +
            '.',
          '分别计算 x 和 y 的条带高度。两者相加、减 1.5，乘 12 后过 sigmoid。陡度为 ' +
            k +
            ' 时结果为 ' +
            fmt(val) +
            '。',
        ),
        [1 - val, 0.5, 1],
      )
    },
  ],
  'ch5-vanishing-exploding': [
    (s) => {
      const table = read(s, 1, 'table').rows,
        first = Number(table[0][3]),
        last = Number(table.at(-1)![3])
      return answer(
        p(
          'After all ' + table.length + ' layers, how much gradient reaches the first bias?',
          '经过当前 ' + table.length + ' 层，第一个偏置收到多少梯度？',
        ),
        first,
        p(
          'Start at the last bias gradient ' +
            last +
            ' and multiply backward through the intervening weight–slope factors. The first row gives ' +
            fmt(first) +
            '.',
          '从最后偏置梯度 ' +
            last +
            ' 反推，逐层乘各自的权重与斜率因子，第一行得到 ' +
            fmt(first) +
            '。',
        ),
        [last, Number(table[0][2]), -first],
      )
    },
  ],
  'ch5-wide-matrix-products': [
    (s) => {
      const [a, b] = read(s, 1, 'grid').values[0]
      return answer(
        p(
          'For your matrix, what is the first coordinate of J₁ × [1, 0]?',
          '按当前矩阵，J₁ × [1, 0] 的第一个坐标是多少？',
        ),
        a,
        p(
          'Use the first row only. ' +
            a +
            ' × 1 + (' +
            b +
            ') × 0 = ' +
            fmt(a, 5) +
            '. The second column is muted by this specific direction.',
          '只读第一行：' +
            a +
            ' × 1 + (' +
            b +
            ') × 0 = ' +
            fmt(a, 5) +
            '。当前输入方向把第二列乘成零。',
        ),
        [b, a + b, -a],
        5,
      )
    },
  ],
  'ch5-other-obstacles': [
    (s) => {
      const values = read(s, 0, 'bars').values
      return answer(
        p(
          'Across the input probes, how large is the first layer’s mean absolute local slope?',
          '在这些输入探针上，第一层局部斜率绝对值的平均数是多少？',
        ),
        values[0],
        p(
          'For each probe measure the layer’s local gain and take its magnitude, then average. L1 gives ' +
            values[0] +
            '; L4 gives ' +
            values[3] +
            '.',
          '逐个输入测局部倍率，取绝对值再求平均。第一层得 ' +
            values[0] +
            '，第四层得 ' +
            values[3] +
            '。',
        ),
        [values[3], Math.abs(1 - values[0]), 0.5],
        4,
      )
    },
  ],
  convolution: [
    (s) => {
      const terms = read(s, 1, 'grid').values.flat(),
        sum = terms.reduce((a, b) => a + b, 0)
      return answer(
        p(
          'At window ' + s.inputs[2] + ', what signed response comes before ReLU?',
          '在窗口 ' + s.inputs[2] + '，过 ReLU 前的带符号响应是多少？',
        ),
        sum,
        p(
          'Multiply each of nine pixels by the weight at the same offset. The local products [' +
            terms +
            '] add to ' +
            sum +
            '.',
          '把九个局部像素分别乘以相同偏移的权重。九项 [' + terms + '] 相加得 ' + sum + '。',
        ),
        [-sum, Math.max(...terms), sum + 1],
      )
    },
    (s) => {
      const pool = read(s, 3, 'grid'),
        [r, c] = pool.active![0],
        val = pool.values[r][c]
      const map = read(s, 2, 'grid').values,
        cells = [
          map[2 * r][2 * c],
          map[2 * r][2 * c + 1],
          map[2 * r + 1][2 * c],
          map[2 * r + 1][2 * c + 1],
        ]
      return answer(
        p(
          'Which maximum reaches pooled cell (' + r + ', ' + c + ')?',
          '池化格 (' + r + ', ' + c + ') 收到哪个最大值？',
        ),
        val,
        p(
          'That cell covers the four activations [' +
            cells +
            ']. Only the largest, ' +
            val +
            ', is copied into the 2 × 2 pooled map.',
          '该格覆盖四个激活值 [' + cells + ']，最大的 ' + val + ' 被复制进 2 × 2 的池化图。',
        ),
        [cells.reduce((a, b) => a + b, 0) / 4, Math.min(...cells), val + 1],
      )
    },
  ],
  'train-convnet': [
    (s) => {
      const map = read(s, 2, 'grid').values,
        gradient = map[0][2],
        rate = s.inputs[1],
        delta = -rate * gradient
      return answer(
        p(
          'How much does the selected filter’s top-right weight move at step size ' + rate + '?',
          '步长 ' + rate + '，当前滤镜右上角权重的位移是多少？',
        ),
        delta,
        p(
          'All spatial uses send contributions to the same top-right weight. Their gradient sum is ' +
            fmt(gradient, 5) +
            '. Subtract ' +
            rate +
            ' times that sum to move ' +
            fmt(delta, 5) +
            '.',
          '所有空间位置都给同一个右上角权重贡献梯度，合计 ' +
            fmt(gradient, 5) +
            '。用负步长 ' +
            rate +
            ' 乘它，位移为 ' +
            fmt(delta, 5) +
            '。',
        ),
        [gradient, -delta, rate],
        5,
      )
    },
    (s) => {
      const probs = read(s, 1, 'bars').values,
        label = s.inputs[0],
        val = probs[label]
      return answer(
        p(
          'Before updating the filter, what probability belongs to the correct stroke?',
          '滤镜更新之前，正确笔画类别的概率是多少？',
        ),
        val,
        p(
          'The two scores are normalized together. The selected training target is ' +
            (label ? 'horizontal' : 'vertical') +
            ', so its share is ' +
            fmt(val) +
            '.',
          '两个得分一起归一化，当前训练目标是' +
            (label ? '横' : '竖') +
            '笔画，对应份额为 ' +
            fmt(val) +
            '。',
        ),
        [1 - val, 0.5, 0],
      )
    },
  ],
  'vision-evaluation': [
    (s) => {
      const [label, mix] = s.inputs,
        values = read(s, 0, 'bars').values,
        val = values[label]
      return answer(
        p(
          'With model B’s share ' + mix + ', what probability goes to true class C' + label + '?',
          '模型 B 占 ' + mix + '，真实类别 C' + label + ' 分到多少概率？',
        ),
        val,
        p(
          'Combine the two probability entries for C' +
            label +
            ' with weights ' +
            fmt(1 - mix) +
            ' and ' +
            mix +
            '. The combined class entry is ' +
            fmt(val) +
            '.',
          '按 ' +
            fmt(1 - mix) +
            '、' +
            mix +
            ' 的份额混合同属 C' +
            label +
            ' 的两个概率，得到 ' +
            fmt(val) +
            '。',
        ),
        [1 - val, values[(label + 1) % 6], val / 2],
      )
    },
  ],
  'sequence-memory': [
    (s) => {
      const [steps, , f] = s.inputs,
        end = read(s, 2, 'lines').series[1].values.at(-1)!
      return answer(
        p(
          'With no new input, how much of c₀ = 0.8 remains after ' + steps + ' steps?',
          '不写入新信息，c₀ = 0.8 经过 ' + steps + ' 步还剩多少？',
        ),
        end,
        p(
          'Every step retains fraction ' +
            f +
            ' of what survived the previous step. Thus 0.8 × ' +
            f +
            '^' +
            steps +
            ' = ' +
            fmt(end) +
            '.',
          '每步在上一步剩下的记忆上再保留 ' +
            f +
            ' 的份额，0.8 × ' +
            f +
            '^' +
            steps +
            ' = ' +
            fmt(end) +
            '。',
        ),
        [f, 0.8, Math.abs(0.8 - end)],
      )
    },
  ],
  'generative-models': [
    (s) => {
      const [w, v] = s.inputs,
        p1 = read(s, 1, 'bars').values[1]
      return answer(
        p(
          'With w = ' + w + ' and visible bit ' + v + ', how likely is hidden bit 1?',
          'w = ' + w + '、可见位为 ' + v + '，隐藏位取 1 的概率是多少？',
        ),
        p1,
        p(
          'With v fixed, the energy difference gives log-odds wv = ' +
            fmt(w * v) +
            '. Applying the sigmoid gives ' +
            fmt(p1) +
            '.',
          '固定可见位后，两种能量的差给出对数优势 wv = ' +
            fmt(w * v) +
            '，送入 sigmoid 得 ' +
            fmt(p1) +
            '。',
        ),
        [1 - p1, 0.5, 0.25],
      )
    },
  ],
  feedback: [
    (s) => {
      const [share, respond] = s.inputs,
        visits = 10 * share,
        seen = (visits * respond) / 100
      return answer(
        p(
          'Of 1,000 requests, how many unfamiliar requests enter the feedback sample in expectation?',
          '每一千次请求中，期望有几次陌生请求会进入反馈样本？',
        ),
        seen,
        p(
          'There are ' +
            visits +
            ' unfamiliar requests. With a ' +
            respond +
            '% response rate, the expected count is ' +
            visits +
            ' × ' +
            respond +
            ' / 100 = ' +
            fmt(seen) +
            '.',
          '共有 ' +
            visits +
            ' 次陌生请求。反馈率为 ' +
            respond +
            '%，因此期望数为 ' +
            visits +
            ' × ' +
            respond +
            ' / 100 = ' +
            fmt(seen) +
            '。',
        ),
        [visits, 1000 - seen, visits - seen],
      )
    },
  ],
  'simple-rules': [
    (s) => {
      const [length, exception] = s.inputs,
        mismatches = Number(length >= exception)
      return answer(
        p(
          'Among positions 1–' + length + ', how many observations can separate rule A from rule B?',
          '在 1 到 ' + length + ' 的已有观测中，有几处能区分 A、B 两条规则？',
        ),
        mismatches,
        p(
          'The sole disagreement is position ' +
            exception +
            '. The observed range ends at ' +
            length +
            ', so it contains ' +
            mismatches +
            ' distinguishing observation(s).',
          '两者只在位置 ' +
            exception +
            ' 分歧。观测到第 ' +
            length +
            ' 格为止，所以覆盖了 ' +
            mismatches +
            ' 个能区分规则的观测。',
        ),
        [1 - mismatches, length, length + 1],
      )
    },
  ],
}

// Only show the detour that explains the operation on the chosen frame.
const secondFrames: Record<string, readonly number[]> = {
  digits: [2, 3],
  descent: [2, 3],
  'ch2-matrix-forward': [2, 3],
  'ch3-cross-entropy-softmax': [2, 3],
  'ch3-overfitting-l1-l2': [1, 2],
  'ch3-dropout-augmentation': [1, 2],
  convolution: [3],
  'train-convnet': [1, 3],
}

export function bookQuestionFrame(origin: string, id: string) {
  const choice = bookEdges[origin].findIndex((edge) => edge.id === id)
  if (choice === -1) return -1
  return choice === 1 ? (secondFrames[origin.slice('nielsen-'.length)]?.[0] ?? 0) : 0
}

export function bookQuestions(
  origin: string,
  inputs: number[],
  frames: Frame[],
  frame: number,
): LiveQuestion[] {
  const slug = origin.slice('nielsen-'.length)
  const index = Number(secondFrames[slug]?.includes(frame) ?? false)
  return [{ ...bookEdges[origin][index], check: calculations[slug][index]({ inputs, frames }) }]
}
