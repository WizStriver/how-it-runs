import { adjectives, colorInputs, prefix, targetInputs, traceJourney, type Coordinates } from './journey-model'
import type { Pair } from './types'

type Trace = ReturnType<typeof traceJourney>
type Translate = (english: string, chinese: string) => string
export type Mark = { name: string; value: string; dim?: boolean }
type Wire = { from: number; to: number; weight: number; blocked?: boolean }
export type Scene = {
  title: string; detail: string; left: string; right: string
  calculation?: string[]
  secondMemory?: string[]
  inputs: Mark[]; outputs: Mark[]; wires: Wire[]; application: Pair
}

const num = (n: number) => n.toFixed(2).replace(/\.00$/, '')
const vec = (v: Coordinates) => '[' + v.map(num).join(', ') + ']'
export const pct = (n: number) => (100 * n).toFixed(1) + '%'
const coordinate = (name: string, v: Coordinates) => ({ name, value: vec(v) })

export const journeyQuestions: readonly { id: string; ask: Pair }[] = [
  { id: 'lookup', ask: ['How does a word select one row of numbers?', '一个词怎样选中一行数字？'] },
  { id: 'mix', ask: ['How can two input rows make one memory row?', '两行输入怎样混成一行记忆？'] },
  { id: 'dot', ask: ['How does the decoder compare two visible rows, coordinate by coordinate?', '解码器怎样逐个坐标比较可见的两行？'] },
  { id: 'mix', ask: ['How do weights turn the two source rows into one answer?', '权重怎样把源句的两行合成一个回答？'] },
  { id: 'probability', ask: ['How do raw scores become probabilities that add to one?', '两个原始分数怎样变成总和为一的概率？'] },
  { id: 'architecture', ask: ['Where does the chosen word go before the next prediction?', '预测下一个词前，刚选出的词会送到哪里？'] },
]

export const steps: readonly Pair[] = [
  ['Look up', '查表'], ['Encode', '编码'], ['Mask', '遮挡'],
  ['Read source', '读源句'], ['Predict', '预测'], ['Append', '接词'],
]

// Show the same arithmetic for the three places the reader sees attention.
function explainMix(query: Coordinates, inputs: readonly Coordinates[], row: Trace['cross'], t: Translate) {
  const terms = row.scores.map(score => Math.exp(score))
  // Show the two exponentials as well as the final quotient.
  const tickets = terms.map((v,i) => 'e^(' + num(row.scores[i]) + ') ≈ ' + num(v)).join('   ·   ')
  const fraction = `${num(terms[0])} ÷ (${terms.map(num).join(' + ')}) ≈ ${pct(row.weights[0])}`
  const matches = inputs.map(([a, b], i) =>
    `(${num(query[0])} × ${num(a)} + ${num(query[1])} × ${num(b)}) ÷ √2 ≈ ${num(row.scores[i])}`)
  const mix = row.value.map((value, i) => `${inputs.map((v, j) => pct(row.weights[j]) + ' × ' + num(v[i])).join(' + ')} ≈ ${num(value)}`)
  return [
    t(`Compare ${vec(query)} with each row. Multiply matching boxes and add. To keep the scores small, divide by the square root of the number of boxes, here √2.`,
      `拿 ${vec(query)} 跟每行比较。对应格子相乘再相加。为免分数太大，按模型的规则除以格数的平方根，这里是 √2。`),
    t(`First row gives ${matches[0]}. Second row gives ${matches[1]}.`,
      `第一行算 ${matches[0]}。第二行算 ${matches[1]}。`),
    t(`Raising e (about 2.718) to each score gives two positive amounts. ${tickets}.`,
      `把两个分数分别放在 e（约 2.718）的指数位置，得到两个正数。${tickets}。`),
    t(`Divide the first amount by the total to find its share, ${fraction}. The second gets the rest. This is softmax.`,
      `第一行的份额用第一个数除以两数之和，${fraction}。剩下的归第二行。这叫 softmax。`),
    t(`Take that share of each row, one slot at a time. First slot, ${mix[0]}. Second slot, ${mix[1]}. Only the display rounds the numbers.`,
      `按份额把两行混起来。第一格算 ${mix[0]}。第二格算 ${mix[1]}。计算时保留原值，显示时才取近似数。`),
  ]
}

export function describe(run: Trace, t: Translate): Scene[] {
  const [color] = run.source
  const [first, second] = run.encoded
  const memory = t('Memory', '记忆')
  const weights = run.cross.weights.map(pct)
  const encoderRow = first.weights.map(pct)
  const score = num(4 / Math.SQRT2)
  const chance = run.chances.map(pct)
  const finalWord = 'encre ' + run.word
  return [
    {
      title: t('Give each word two numbers', '给每个词查出两个数'),
      detail: t(`The word “${color}” picks the row ${vec(run.inputs[0])}. Both phrases end in “ink”, so its row stays ${vec(run.inputs[1])}. Try switching colors.`,
        `“${color}” 选中表里的 ${vec(run.inputs[0])}。两句话的第二个词都是 ink（墨水），所以它总取到 ${vec(run.inputs[1])}。切换颜色试试看。`),
      calculation: [
        t(`We filled three rows by hand so you can follow the color. Red gets ${vec(colorInputs[0])}, blue gets ${vec(colorInputs[1])} and ink gets ${vec(run.inputs[1])}.`,
          `为了方便追踪颜色，我们手填了三行。red 取 ${vec(colorInputs[0])}，blue 取 ${vec(colorInputs[1])}，ink 取 ${vec(run.inputs[1])}。`),
        t('Here the sign of the first number tells red from blue. In the paper, training adjusts the rows of a much larger embedding table.',
          '这里特意用第一个数的正负来区分红蓝。论文里那张表大得多，每行的数会在训练中调整。这张表叫嵌入矩阵。'),
        t('The paper learns three separate ways to turn a row into a question (Q), a matching key (K) and content (V). We use identity matrices for all three here, so they simply copy the numbers.',
          '论文会分别学三套变换，把一行数变成提问 Q、匹配用的键 K 和传递的内容 V。这里把三套矩阵都设为单位矩阵，即原样抄写。'),
      ],
      left: t('English input', '英文输入'), right: t('Input coordinates', '输入坐标'),
      inputs: run.source.map(name => ({ name, value: t('source word', '源词') })),
      outputs: run.inputs.map((v, i) => coordinate(run.source[i], v)),
      wires: [{ from: 0, to: 0, weight: 1 }, { from: 1, to: 1, weight: 1 }],
      application: [`The lookup table maps “${color}” to ${vec(run.inputs[0])} and “ink” to ${vec(run.inputs[1])}.`, `查表后，“${color}”对应 ${vec(run.inputs[0])}，“ink”对应 ${vec(run.inputs[1])}。`],
    },
    {
      title: t('Let each English word read both words', '让每个英文词都读一遍源句'),
      detail: t(`The encoder reads English. Here Q, K and V copy each input row unchanged. Follow the thicker line. Memory 1 takes ${encoderRow[0]} of “${color}” and ${encoderRow[1]} of “ink”. Even the row for ink now carries a little color.`,
        `负责读英文的部分叫编码器。这里的 Q、K、V 都照抄输入行。线越粗，取的份额越大。记忆 1 取 “${color}” 的 ${encoderRow[0]} 和 ink 的 ${encoderRow[1]}。再看第 2 行，连墨水也带上了颜色。`),
      calculation: [
        ...explainMix(run.inputs[0], run.inputs, first, t),
        t(`For memory 2 repeat this with the “ink” row ${vec(run.inputs[1])}. Its two scores are ${second.scores.map(num).join(' and ')}. Taking ${pct(second.weights[0])} of “${color}” and ${pct(second.weights[1])} of “ink” gives ${vec(second.value)}.`,
          `算记忆 2 时，换用 ink 的 ${vec(run.inputs[1])} 去比较，两次得分为 ${second.scores.map(num).join(' 和 ')}。取 ${color} 的 ${pct(second.weights[0])} 和 ink 的 ${pct(second.weights[1])}，得到 ${vec(second.value)}。`),
      ],
      secondMemory: explainMix(run.inputs[1], run.inputs, second, t),
      left: t('Input coordinates', '输入坐标'), right: t('Encoder memory', '编码器记忆'),
      inputs: run.inputs.map((v, i) => coordinate(run.source[i], v)),
      outputs: run.encoded.map((row, i) => coordinate(memory + ' ' + (i + 1), row.value)),
      wires: run.encoded.flatMap((row, to) => row.weights.map((weight, from) => ({ from, to, weight }))),
      application: [`Multiply the two input rows by ${encoderRow[0]} and ${encoderRow[1]} and add each coordinate. Memory 1 becomes ${vec(first.value)}.`, `两行输入分别乘 ${encoderRow[0]} 和 ${encoderRow[1]}，再逐坐标相加，得到记忆 1 的 ${vec(first.value)}。`],
    },
    {
      title: t('Hide the answer from the decoder', '把要猜的词挡在解码器外面'),
      detail: t('The part that writes French, the decoder, can see the start marker and “encre”. We hide the answer during practice so it cannot copy it. When translating for real, that word has yet to be written. Changing the English color leaves this step unchanged.',
        '负责写法语的部分叫解码器。它能看到开头标记和 encre。练习时要把答案遮住，免得它照抄。真正翻译时，下一个词还没写出来。此刻切换英文颜色，右边的数会保持原样。'),
      calculation: [
        t(`Here we assigned ${vec(targetInputs[0])} to the start marker and ${vec(targetInputs[1])} to “encre”. Both are fixed. Leave the future word out of the calculation entirely.`,
          `我们给开头标记填了 ${vec(targetInputs[0])}，给 encre 填了 ${vec(targetInputs[1])}。两行固定不变。未来的词不参与计算。`),
        ...explainMix(targetInputs[1], targetInputs, run.decoder, t),
      ],
      left: t('Target positions', '目标词位置'), right: t('Decoder state', '解码器状态'),
      inputs: [
        { name: prefix[0], value: vec(targetInputs[0]) }, { name: prefix[1], value: vec(targetInputs[1]) },
        { name: t('Future slot', '未来位置'), value: t('× masked', '× 已遮挡'), dim: true },
      ],
      outputs: [coordinate(t('Query', '查询'), run.decoder.value)],
      wires: [...run.decoder.weights.map((weight, from) => ({ from, to: 0, weight })), { from: 2, to: 0, weight: 0, blocked: true }],
      application: [`The active row [0, 2] gives dot products 0 and 4 with the start marker and “encre”. Dividing by √2 gives 0 and ${score}. The future slot gets zero weight.`, `当前行 [0, 2] 与起始标记、encre 分别点乘得到 0 和 4。除以 √2 得 0 和 ${score}，未来位置权重为零。`],
    },
    {
      title: t('Ask the encoder what the color was', '向编码器询问颜色'),
      detail: t(`Now the two versions part ways. The decoder uses ${vec(run.decoder.value)} to compare the English notes, then takes ${weights[0]} of the first and ${weights[1]} of the second. Change colors and watch the sign of the first output number.`,
        `两种译法到这里分开了。解码器用 ${vec(run.decoder.value)} 跟两行英文笔记比一比，取第一行的 ${weights[0]} 和第二行的 ${weights[1]}。换个颜色，看看右边第一个数的正负。`),
      calculation: explainMix(run.decoder.value, [first.value, second.value], run.cross, t),
      left: t('Source keys and values', '源句的键和值'), right: t('Cross-attention output', '跨注意力输出'),
      inputs: [coordinate(memory + ' 1', first.value), coordinate(memory + ' 2', second.value)],
      outputs: [coordinate(t('Source mix', '源句混合值'), run.cross.value)],
      wires: run.cross.weights.map((weight, from) => ({ from, to: 0, weight })),
      application: [`Take ${weights[0]} of ${vec(first.value)} and ${weights[1]} of ${vec(second.value)}. Adding coordinate by coordinate gives ${vec(run.cross.value)}.`, `取 ${vec(first.value)} 的 ${weights[0]} 和 ${vec(second.value)} 的 ${weights[1]}，按坐标相加得到 ${vec(run.cross.value)}。`],
    },
    {
      title: t('Turn the color signal into a prediction', '把颜色信号换算成预测'),
      detail: t(`Read the first number, ${num(run.cross.value[0])}. We set the red score to three times that number and the blue score to its opposite. Which word wins when the sign flips?`,
        `取第一个数 ${num(run.cross.value[0])}。我们规定，红色得分是它的 3 倍，蓝色得分取相反数。切换英文颜色，正负号一变，哪一个词会领先？`),
      calculation: [
        t(`We chose +3 and −3 to make the difference easy to see. The scores are about ${num(run.logits[0])} and ${num(run.logits[1])}. A full model learns how to score each word.`,
          `为了让差异明显，我们选了 +3 和 −3。这次的两个分数约为 ${num(run.logits[0])} 和 ${num(run.logits[1])}。完整模型通过训练学会给各个词打分。`),
        t(`Softmax turns the scores into positive amounts, about ${run.logits.map(x => num(Math.exp(x))).join(' and ')}. Divide each by their total. The shares are ${chance[0]} and ${chance[1]}.`,
          `用 softmax 把两个分数分别放到 e 的指数位置，得到约 ${run.logits.map(x => num(Math.exp(x))).join(' 和 ')}。再各自除以总和，得到 ${chance[0]} 和 ${chance[1]}。`),
      ],
      left: t('Source signal', '源句信号'), right: t('French candidates', '法文候选'),
      inputs: [coordinate(t('Source mix', '源句混合值'), run.cross.value)],
      outputs: adjectives.map((name, i) => ({ name, value: num(run.logits[i]) + ' → ' + chance[i] })),
      wires: run.chances.map((weight, to) => ({ from: 0, to, weight })),
      application: [`Softmax exponentiates scores ${num(run.logits[0])} and ${num(run.logits[1])} and divides each by the sum. After rounding, rouge gets ${chance[0]} and bleue gets ${chance[1]}.`, `把 ${num(run.logits[0])} 和 ${num(run.logits[1])} 分别取指数，再各自除以指数的总和。舍入后 rouge 为 ${chance[0]}，bleue 为 ${chance[1]}。`],
    },
    {
      title: t('Add the winning word to the prefix', '把选中的词接到译文后面'),
      detail: t(`“${run.word}” wins with ${chance[run.winner]}. We can now fill the blank with the color we read at the start. The decoder will read “${finalWord}” next time and can choose when to stop.`,
        `“${run.word}” 以 ${chance[run.winner]} 胜出。这样，开头读到的颜色就填进了法文末尾的空格。下一轮解码器读到 “${finalWord}”，还可以选择结束翻译。`),
      left: t('Available words', '已有的词'), right: t('Updated prefix', '新的译文开头'),
      inputs: [{ name: prefix[1], value: t('given', '已给定') }, { name: run.word, value: chance[run.winner] }],
      outputs: [{ name: finalWord, value: t('next decoder input', '下一轮解码输入') }],
      wires: [{ from: 0, to: 0, weight: 1 }, { from: 1, to: 0, weight: 1 }],
      application: [`The decoder appends “${run.word}”. Its next target prefix will be “${finalWord}”, with the same encoded English input.`, `解码器接上“${run.word}”。下一轮目标输入就是“${finalWord}”，英文源句的编码保持相同。`],
    },
  ]
}
