import { citations } from '../lessons/attention-paper/sources'
import { probabilities } from '../lessons/transformer/model'
import type { Heatmap, Pair, PaperNode } from './model'

export type ProbeToken = 'BOS' | 'the' | 'cat' | 'dog'
type Point = [number, number]
export const embedding: Record<ProbeToken, Point> = {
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
export function nounReadout(point: Point) {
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
  view: {
    figure: () => import('../lessons/attention-paper/ProbeNumbers').then(m => m.ProbeNumbers),
    controls: () => import('./AttentionProbeControls').then(m => m.AttentionProbeControls) },
  sources: [citations.transformer, citations.mask],
  id: 'attention-mask-probe', section: '§3.1 · §3.2.2–3',
  title: pair('Can changing tomorrow’s word change today’s prediction?', '只换后面的词，会改变前面的预测吗？'),
  intro: pair('You have written “the ___”. A friend secretly swaps the answer from cat to dog. Can your guess change while the answer is covered? Try the switch with the mask on, then uncover the word and try again.',
    '你写到 the ___。朋友把空格里的答案从 cat 偷偷换成 dog。答案还盖着，你的猜测会变吗？先开着遮罩换词，再揭开遮罩试一次。'),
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
          detail: pair(`BOS marks the start and EOS the end. Move the answer strip one place left so that “${r.word}” sits under “the”. The three pairs below are hand-picked. Each of our two readers, called heads, follows one slot of each pair.`,
            `BOS 表示开头，EOS 表示结束。把答案条往左挪一格，让 ${r.word} 对在 the 的下面。下方三对数是手填的。两个读者各读一格，它们叫作两个注意力头。`),
          rows: [row(pair('Decoder inputs','解码器输入'),r.tokens.join(' · ')),
            row(pair('Next-token labels','各行的下一个词标签'),'the · ' + r.word + ' · EOS'),
            row(pair('Input rows · 3 × 2','输入矩阵 · 3 × 2'),r.tokens.map(t=>vector(embedding[t])).join('  '))] },
        { title: pair('Head A reads the first coordinate', 'A 头读取第一个坐标'),
          detail: pair(`Take the first slot of “the”, which is 1. Multiply it by the first slots of all three rows, ${vector(r.tokens.map(token => embedding[token][0]))}. This gives the match scores. Read the middle row to see how the visible words share 100%.`,
            `取 the 的第一格，值为 1。用它分别乘三行的第一格 ${vector(r.tokens.map(token => embedding[token][0]))}，就得到匹配分。沿图的中间一行看，能读到的词怎样分掉 100%？`),
          heatmap: weightMap(r,0),
          rows: [row(pair('Scores before masking','遮住未来前的分数'),vector(middle.heads[0].scores)),
            row(pair('Value at “the” after mixing','the 处的混合结果'),number(middle.heads[0].output))] },
        { title: pair('Head B reads the second coordinate', 'B 头读取第二个坐标'),
          detail: pair(`Read the second slots instead, ${vector(r.tokens.map(token => embedding[token][1]))}. “the” still supplies a 1. Check the last box of the middle row. Can “${r.word}” send that number back to “the”?`,
            `这次看三个词的第二格 ${vector(r.tokens.map(token => embedding[token][1]))}。the 用来提问的数仍然是 1。看中间一行的最后一格，${r.word} 能把自己的数传给 the 吗？`),
          heatmap: weightMap(r,1), rows: [
            row(pair('Scores before masking','遮住未来前的分数'),vector(middle.heads[1].scores)),
            row(pair('Weight on the final noun','分给末尾名词的权重'),asPercent(middle.heads[1].weights[2])),
            row(pair('Value at “the” after mixing','the 处的混合结果'),number(middle.heads[1].output))] },
        { title: pair('Concatenate the heads and project the row', '拼接两个头，再对整行做投影'),
          detail: pair(`Our hand-set rule uses the sum of the two readings for slot one and their difference for slot two. For “the”, ${number(middle.joined[0])} − ${number(middle.joined[1])} ≈ ${number(middle.projected[1])}. Give that score to cat and its opposite to dog, then turn them into percentages with softmax.`,
            `这里约定，第一格放两个读数的和，第二格放它们的差。看 the 这一行，${number(middle.joined[0])} − ${number(middle.joined[1])} ≈ ${number(middle.projected[1])}。把差给 cat，相反数给 dog，再用 softmax 换成百分比。`),
          rows: [row(pair('Two head outputs · 1 + 1','两个头的输出 · 1 + 1'),vector(middle.joined)),
            row(pair('Projected row at “the”','the 处投影后的行'),vector(middle.projected)),
            row(pair('P(cat) / P(dog) among the two nouns','两个候选名词的 P(cat) / P(dog)'),asPercent(readout.cat)+' / '+asPercent(readout.dog))] },
        { title: pair('Replace the final noun; compare the earlier row', '只换末尾名词，复查前面那一行'),
          detail: pair(`Keep everything except the last word fixed. Compare the chances of cat for the two sentences. ${r.masked ? 'The cover keeps the answer out, so both guesses match.' : 'With the cover removed, the answer itself changes the guess.'}`,
            `只替换最后一个词。对比两句话里 cat 的概率。${r.masked ? '答案藏在遮罩后面，所以两次猜测相同。' : '揭开遮罩后，答案本身影响了猜测。'}`),
          rows: [row(plain('BOS the '+r.word),vector(middle.projected)+'  ·  P(cat) '+asPercent(readout.cat)),
            row(plain('BOS the '+r.swappedWord),vector(alternate.projected)+'  ·  P(cat) '+asPercent(alternateReadout.cat)),
            row(pair('Largest coordinate change','两坐标中的最大改变量'),number(earlyDifference))] },
        { title: pair('Compare one parallel pass with separate prefixes', '对照一次并行计算与分别运行的三个前缀'),
          detail: pair('Now stop the sentence after “the” and ask again. A gap of zero means we get the same result as running the whole practice sentence at once. When generating text, append the model’s own choice and use that word in the next round.',
            '现在把句子截到 the 为止，再猜一次。差距为零，表示只读到这里和练习时一次读整句在这个位置算得一样。真正写句子时，要接上模型自己选出的词，再用这个词往下猜。'),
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
