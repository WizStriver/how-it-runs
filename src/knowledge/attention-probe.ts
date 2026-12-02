import { citations } from '../lessons/attention-paper/sources'
import { probabilities } from '../lessons/transformer/model'
import type { Heatmap, Pair, PaperNode } from '../lessons/attention-paper/types'

export type ProbeToken = 'BOS' | 'the' | 'cat' | 'dog'
type Point = [number, number]
const embedding: Record<ProbeToken, Point> = {
  BOS: [0, 1], the: [1, 1], cat: [2, 0], dog: [0, 2],
}
const number = (value: number) => String(Number(value.toFixed(3)))
const vector = (point: readonly number[]) => '[' + point.map(number).join(', ') + ']'
const pair = (en: string, zh: string): Pair => [en, zh]
const plain = (value: string): Pair => [value, value]
const row = (label: Pair, value: string) => ({ label, value })

/** Two one-dimensional heads. Each head selects one coordinate for Q, K and V. */
export function attentionLayer(tokens: readonly ProbeToken[], masked: boolean) {
  const inputs = tokens.map(token => embedding[token])
  return inputs.map((query, position) => {
    const visible = masked ? position + 1 : tokens.length
    const heads = ([0, 1] as const).map(axis => {
      const scores = inputs.map(key => query[axis] * key[axis])
      // Restricting softmax to visible keys equals masking all later logits to −∞.
      const weights = probabilities(scores.slice(0, visible), 1)
      const output = weights.reduce((sum, weight, j) => sum + weight * inputs[j][axis], 0)
      return { scores, weights: [...weights, ...Array<number>(tokens.length - visible).fill(0)], output }
    })
    const joined: Point = [heads[0].output, heads[1].output]
    // Row-vector convention: [a, b] × [[1, 1], [1, −1]].
    const projected: Point = [joined[0] + joined[1], joined[0] - joined[1]]
    return { heads, joined, projected }
  })
}

// Compare just the two possible noun continuations of the supplied prefix.
function nounReadout(point: Point) {
  const score = point[1]
  const [cat, dog] = probabilities([score, -score], 1)
  const word: ProbeToken = cat >= dog ? 'cat' : 'dog'
  return { cat, dog, word }
}

export function probeChoice(masked: boolean, token: 'cat' | 'dog') {
  return (masked ? 0 : 2) + (token === 'dog' ? 1 : 0)
}

export function traceAttentionProbe(choice: number) {
  const masked = choice < 2
  const word = choice % 2 === 0 ? 'cat' : 'dog'
  const swappedWord = word === 'cat' ? 'dog' : 'cat'
  const tokens: ProbeToken[] = ['BOS', 'the', word]
  const full = attentionLayer(tokens, masked)
  const swapped = attentionLayer(['BOS', 'the', swappedWord], masked)
  const prefixes = tokens.map((_, i) => attentionLayer(tokens.slice(0, i + 1), true)[i])
  const generated = nounReadout(prefixes[1].projected)
  const nextPrefix: ProbeToken[] = [...tokens.slice(0, 2), generated.word]
  const afterAppend = attentionLayer(nextPrefix, true).at(-1)!
  return { masked, word, swappedWord, tokens, full, swapped, prefixes, generated, nextPrefix, afterAppend }
}

type Trace = ReturnType<typeof traceAttentionProbe>

function weightMap(trace: Trace, axis: number): Heatmap {
  return {
    rows: trace.tokens.map(plain), columns: trace.tokens.map(plain),
    cells: trace.full.map((position, i) =>
      position.heads[axis].weights.map((weight, j) => trace.masked && j > i ? null : weight)),
  }
}

const options = [
  pair('Mask on · cat', '遮罩开启 · cat'), pair('Mask on · dog','遮罩开启 · dog'),
  pair('Mask off · cat', '遮罩关闭 · cat'), pair('Mask off · dog','遮罩关闭 · dog'),
]

export const attentionProbeNode: PaperNode = {
  view: { controls: () => import('./AttentionProbeControls').then(m => m.AttentionProbeControls) },
  sources: [citations.transformer, citations.mask],
  id: 'attention-mask-probe', section: '§3.1 · §3.2.2–3',
  title: pair('Can changing tomorrow’s word change today’s prediction?', '只换后面的词，会改变前面的预测吗？'),
  intro: pair('Keep the prefix “BOS the” fixed. Replace the later noun and watch the earlier row under two attention heads. This miniature self-attention layer has two input coordinates and one value per head. Its projections are fixed teaching weights.',
    '固定前缀「BOS the」，替换后面的名词，观察前面那一行在两个注意力头中怎样变化。这个缩小的自注意力层只有两个输入坐标，每个头输出一个值，投影权重由教学示例固定。'),
  control: pair('Causal mask and future input', '因果遮罩与未来输入'),
  options,
  needs: [
    { id: 'lang-shift', fromFrame: 0, choiceFor: () => 1,
      ask: pair('Why does the row for “the” have the following word as its training label?', '为什么 the 这一行要用后面那个词作为训练标签？'),
      apply(i) {
        const r = traceAttentionProbe(i)
        return pair('Back at the middle row, the given prefix is “BOS the” and its training label is “' + r.word + '”. The mask determines whether that row can see the label as a later input.',
          '回到中间行，输入前缀是 BOS the，它的训练标签是 ' + r.word + '。这个标签也在后面的输入行里，能否提前看到它由遮罩决定。')
      } },
    { id: 'probability', ask: pair('How do the visible scores turn into shares?', '可见的分数怎样分成总和为一的份额？'),
      apply(i) {
        const r = traceAttentionProbe(i)
        const h = r.full[1].heads[0]
        return pair('For head A at “the”, scores ' + vector(h.scores) + ' give weights ' + vector(h.weights) + ' with your mask setting.',
          '在当前遮罩设置下，the 处 A 头的分数 ' + vector(h.scores) + ' 得到权重 ' + vector(h.weights) + '。')
      } },
    { id: 'mix', ask: pair('How does one head combine its visible values?', '一个头怎样合并它能看到的值？'),
      apply(i) {
        const r = traceAttentionProbe(i)
        const h = r.full[1].heads[1]
        const values = vector(r.tokens.map(token => embedding[token][1]))
        return pair('At “the”, head B weights ' + values + ' by ' + vector(h.weights) + ' to produce ' + number(h.output) + '.',
          '在 the 处，B 头把值 ' + values + ' 按 ' + vector(h.weights) + ' 加权，得到 ' + number(h.output) + '。')
      } },
  ],
  run(i) {
    const r = traceAttentionProbe(i)
    const middle = r.full[1]
    const alternate = r.swapped[1]
    const prefix = r.prefixes[1]
    const asPercent = (n: number) => (100 * n).toFixed(1) + '%'
    const difference = (a: Point,b: Point) => Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]))
    const earlyDifference = difference(middle.projected,alternate.projected)
    const prefixDifference = difference(middle.projected,prefix.projected)
    const readout = nounReadout(middle.projected)
    const alternateReadout = nounReadout(alternate.projected)
    const ask = pair('After swapping only the final noun, what will the two-head layer now output at “the”?',
      '只替换末尾名词之后，两个头投影合并后在 the 处会输出哪一行？')
    const possible = [traceAttentionProbe(0),traceAttentionProbe(2),traceAttentionProbe(3)]
      .map(example => plain(vector(example.full[1].projected)))
    return {
      frames: [
        { title: pair('Shift the training example by one position', '把训练样本错开一格'),
          detail: pair('BOS marks the start. At input “the” the desired next word is the final noun. During training that noun is already present one input row to the right. When predicting from the prefix, its identity is still unknown.',
            'BOS 是起始标记。输入行 the 要预测的答案是后面的名词。训练用的参考句已经给出，这个名词就坐在右边一行；从前缀生成时，它还是未知的。'),
          rows: [row(pair('Decoder inputs','解码器输入'),r.tokens.join(' · ')),
            row(pair('Next-token labels','各行的下一个词标签'),'the · ' + r.word + ' · EOS'),
            row(pair('Input rows · 3 × 2','输入矩阵 · 3 × 2'),r.tokens.map(t=>vector(embedding[t])).join('  '))] },
        { title: pair('Head A reads the first coordinate', 'A 头读取第一个坐标'),
          detail: pair('Use each first coordinate as its query, key and value. At “the”, multiply the query by each key. Each head has just one key coordinate, so the scale divisor is √1. Read across the middle row after softmax.',
            '每行的第一个坐标同时作为该头的查询、键和值。让 the 的查询乘各个键。每个键只有一维，缩放除数为 √1。沿热力图中间一行读出 softmax 后的权重。'),
          heatmap: weightMap(r,0),
          rows: [row(pair('Scores before masking','遮住未来前的分数'),vector(middle.heads[0].scores)),
            row(pair('Value at “the” after mixing','the 处的混合结果'),number(middle.heads[0].output))] },
        { title: pair('Head B reads the second coordinate', 'B 头读取第二个坐标'),
          detail: pair('Head B sees the same three tokens through a different projection. Change only the final noun, then toggle the mask. The middle row can read the final column only when that connection is open.',
            'B 头通过另一套投影读取同样的三个词。先只换末尾名词，再切换遮罩。中间行只有在连线开放时才能读到最后一列。'),
          heatmap: weightMap(r,1), rows: [
            row(pair('Scores before masking','遮住未来前的分数'),vector(middle.heads[1].scores)),
            row(pair('Weight on the final noun','分给末尾名词的权重'),asPercent(middle.heads[1].weights[2])),
            row(pair('Value at “the” after mixing','the 处的混合结果'),number(middle.heads[1].output))] },
        { title: pair('Concatenate the heads and project the row', '拼接两个头，再对整行做投影'),
          detail: pair('Put A and B side by side to recover a width-two row [a, b]. In this example multiplying it by the 2 × 2 output matrix [[1, 1], [1, −1]] gives [a+b, a−b]. The second coordinate supplies the toy noun scores [z, −z].',
            '把 A、B 并排放成两维的 [a, b]。本例的 2 × 2 输出矩阵为 [[1, 1], [1, −1]]，相乘得到 [a+b, a−b]。下面用第二个坐标 z 构造名词候选分数 [z, −z]。'),
          rows: [row(pair('Two head outputs · 1 + 1','两个头的输出 · 1 + 1'),vector(middle.joined)),
            row(pair('Projected row at “the”','the 处投影后的行'),vector(middle.projected)),
            row(pair('P(cat) / P(dog) among the two nouns','两个候选名词的 P(cat) / P(dog)'),asPercent(readout.cat)+' / '+asPercent(readout.dog))] },
        { title: pair('Replace the final noun; compare the earlier row', '只换末尾名词，复查前面那一行'),
          detail: pair('Both runs keep the prefix, weights and mask setting identical. Compare the same middle row. With a causal mask, changing the next label leaves the prediction at “the” unchanged. Without it a training row can read the answer.',
            '两次计算的前缀、所有权重和遮罩设置相同。对照同一个中间位置：遮罩开启时，换掉下一个词的标签仍不影响 the 处的预测；关闭时，训练中的这一行可以偷看到自己的答案。'),
          rows: [row(plain('BOS the '+r.word),vector(middle.projected)+'  ·  P(cat) '+asPercent(readout.cat)),
            row(plain('BOS the '+r.swappedWord),vector(alternate.projected)+'  ·  P(cat) '+asPercent(alternateReadout.cat)),
            row(pair('Largest coordinate change','两坐标中的最大改变量'),number(earlyDifference))] },
        { title: pair('Compare one parallel pass with separate prefixes', '对照一次并行计算与分别运行的三个前缀'),
          detail: pair('Training supplies the shifted reference rows together. Compare each full-pass row with the last row of its own prefix. Generation starts with “BOS the”, chooses the more probable noun, then runs the layer again with that noun appended. Compare the resulting last row to the one obtained from the reference sentence.',
            '训练时可以一起送入右移后的参考句各行。把整句每一行与「单独运行到该位置的前缀」最后一行比较。生成从 BOS the 开始，选出概率较大的名词，把它接回输入，再运行同一层。对比生成句与参考句得到的末行。'),
          rows: [...r.full.map((position,j) => row(pair('Largest full/prefix gap · '+r.tokens[j], '整句 / 前缀的最大差距 · '+r.tokens[j]),
              number(difference(position.projected,r.prefixes[j].projected)))),
            row(pair('Prefix-only noun prediction → next input','仅凭前缀选择名词 → 下一次输入'),
              r.generated.word + ' → ' + r.nextPrefix.join(' ')),
            row(pair('Next pass on generated prefix', '用生成的前缀再算一次'), vector(r.afterAppend.projected)),
            row(pair('Last row with reference noun ' + r.word, '使用参考名词 ' + r.word + ' 的末行'), vector(r.prefixes[2].projected))] },
      ],
      question: ask, answers: possible, correct: r.masked ? 0 : r.swappedWord === 'cat' ? 1 : 2,
      reason: pair('At “the”, changing '+r.word+' to '+r.swappedWord+' takes the projected row from '+vector(middle.projected)+' to '+vector(alternate.projected)+'. The original full/prefix gap at that position was '+number(prefixDifference)+'.',
        '在 the 处把 '+r.word+' 换成 '+r.swappedWord+'，投影行从 '+vector(middle.projected)+' 变成 '+vector(alternate.projected)+'。替换前，整句与仅运行前缀在此处的最大差距为 '+number(prefixDifference)+'。'),
    }
  },
}

