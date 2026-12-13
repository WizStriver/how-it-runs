import { readingSources } from '../lessons/reading/sources'
import type { Frame, Reading } from './model'
import type { Pair, PaperNode } from './types'

const p = (en: string, zh: string): Pair => [en, zh]
const f = (n: number) => String(Number(n.toFixed(4)))
const row = (label: Pair, value: string, magnitude?: number): Reading => ({
  label,
  value,
  magnitude,
})
const frame = (title: Pair, detail: Pair, ...rows: Reading[]): Frame => ({ title, detail, rows })
const unit = (value: string): Pair => [value, value]

type Source = 'viens vite' | 'viens'
type Branch = Readonly<Record<string, number>>

// Every reachable prefix has a normalized next-token distribution and every leaf ends in EOS.
export function nextSequenceRow(source: Source, prefix: readonly string[]): Branch {
  const fast = source === 'viens vite'
  switch (prefix.join(' ')) {
    case '':
      return fast ? { come: 0.45, hurry: 0.55 } : { come: 0.8, hurry: 0.2 }
    case 'come':
      return fast ? { now: 0.75, EOS: 0.25 } : { now: 0.25, EOS: 0.75 }
    case 'hurry':
      return { now: 0.2, EOS: 0.8 }
    case 'come now':
      return fast ? { please: 0.2, EOS: 0.8 } : { please: 0.1, EOS: 0.9 }
    case 'hurry now':
      return { please: 0.5, EOS: 0.5 }
    case 'come now please':
    case 'hurry now please':
      return { EOS: 1 }
    default:
      throw new Error('No outgoing row for prefix ' + prefix.join(' '))
  }
}
const chainCases: { source: Source; target?: readonly string[]; label: Pair }[] = [
  {
    source: 'viens vite',
    target: ['come', 'now', 'EOS'],
    label: p('Score the reference · come now', '用参考译文打分 · come now'),
  },
  { source: 'viens vite', label: p('Generate greedily · viens vite', '贪心生成 · viens vite') },
  {
    source: 'viens vite',
    target: ['hurry', 'now', 'EOS'],
    label: p('Change only the first word · hurry now', '只改参考译文首词 · hurry now'),
  },
  {
    source: 'viens',
    label: p('Generate from a shorter source · viens', '换成较短的原句生成 · viens'),
  },
]
export function traceSeq2seq(choice: number) {
  const { source, target } = chainCases[choice]
  const tokens: string[] = []
  const steps = []
  let score = 1
  while (tokens.at(-1) !== 'EOS') {
    const prefix = [...tokens]
    const distribution = nextSequenceRow(source, prefix)
    const token = target
      ? target[prefix.length]
      : Object.keys(distribution).reduce((best, w) =>
          distribution[w] > distribution[best] ? w : best,
        )
    const factor = distribution[token],
      previous = score
    score *= factor
    tokens.push(token)
    steps.push({ prefix, distribution, token, factor, previous, score })
  }
  return { source, reference: !!target, steps, tokens, score }
}
const chain: PaperNode = {
  sources: readingSources('seq'),
  id: 'seq2seq-chain',
  view: { figure: () => import('../lessons/reading/PaperEvidence').then(m => m.Branch) },
  section: 'Seq2Seq · Eq. 1',
  title: p(
    'What is the probability of a whole translation, including its ending?',
    '连同句尾，一整句译文的概率是多少？',
  ),
  intro: p(
    '“Viens vite” means “come quickly”. Imagine 1,000 tries. How many would say “come now” and stop right there? We supply the chances at each fork so you can count by hand. In the 2014 paper an LSTM and softmax produce them.',
    '法语 viens vite 是“快来”。想象翻译 1,000 次，预计有多少次恰好说完 come now 就停？这里直接给出每个路口的比例，方便手算。2014 年的论文用 LSTM 和 softmax 算出这些比例。',
  ),
  control: p('Source and decoding path', '原句与解码路径'),
  options: chainCases.map((c) => c.label),
  needs: [
    {
      id: 'lang-feedback',
      ask: p(
        'After two paths choose different first words, which word selects the next row?',
        '两条路径选了不同首词，下一行到底由哪个词决定？',
      ),
      choiceFor: (i) => (chainCases[i].target ? 0 : 1),
      apply(i) {
        const t = traceSeq2seq(i),
          s = t.steps[1]
        return p(
          `The first token is “${s.prefix[0]}”. With source “${t.source}”, this prefix gives P(${s.token}) = ${f(s.factor)} on the next row.`,
          `第一词是 ${s.prefix[0]}。给定原句 ${t.source}，这个前缀选出的下一行给 ${s.token} 的概率为 ${f(s.factor)}。`,
        )
      },
    },
    {
      id: 'lang-log-loss',
      ask: p(
        'During training, how is the probability of a reference sentence converted to a cost?',
        '训练时，怎样把整句参考译文的概率换算成损失？',
      ),
      apply(i) {
        const t = traceSeq2seq(i)
        return p(
          `Scoring “${t.tokens.join(' ')}” gives ${f(t.score)}. If it is the reference, the sequence loss is −ln(${f(t.score)}) ≈ ${f(-Math.log(t.score))} nats.`,
          `为 ${t.tokens.join(' ')} 打分得到 ${f(t.score)}。若把它当作参考译文，则整句损失 −ln(${f(t.score)}) ≈ ${f(-Math.log(t.score))} nat。`,
        )
      },
    },
  ],
  run(choice) {
    const t = traceSeq2seq(choice),
      last = t.steps.at(-1)!,
      path = t.tokens.join(' '),
      factors = t.steps.map((s) => f(s.factor)).join(' × ')
    const frames = [
      frame(
        p('Start with all 1,000 tries', '先把 1,000 次机会都留下'),
        t.reference
          ? p(
              'Follow the supplied answer even if another word has a higher chance. No words have been ruled out yet, so 1,000 out of 1,000 tries remain. That is why the starting chance is 1.',
              '照着给定答案逐词走，哪怕别的词更有可能。还没选第一个词，1,000 次机会全在，起始概率就是 1,000 ÷ 1,000 = 1。',
            )
          : p(
              'Pick the biggest chance at every turn. This is called greedy decoding. We start at 1 because all 1,000 tries still qualify. The paper also tries keeping several alternatives open at a time.',
              '每次都走概率最大的一条路，叫贪心生成。开始时 1,000 次机会都符合要求，所以概率是 1。原论文也试过同时保留好几条路。',
            ),
        row(p('Encoded source x', '已编码原句 x'), t.source),
        row(p('Initial prefix probability', '空前缀概率'), '1', 1),
      ),
    ]
    for (const s of t.steps) {
      const prefix = s.prefix.join(' ') || '∅'
      const tries = Math.round(s.previous * 1000)
      const remaining = Math.round(s.score * 1000)
      frames.push(
        frame(
          p(`After ${prefix}, select ${s.token}`, `在前缀 ${prefix} 后选 ${s.token}`),
          p(
            `Of the ${tries} tries reaching this point, ${f(100 * s.factor)}% choose ${s.token}. Expect about ${remaining} to remain. The chances here depend on the original and the words already chosen. ∅ means none yet.`,
            `预计走到这里的 ${tries} 次里，有 ${f(100 * s.factor)}% 会选 ${s.token}，还剩约 ${remaining} 次。这一行的比例取决于原句和已经选过的词，∅ 表示一个词都没选。`,
          ),
          ...Object.entries(s.distribution).map(([w, prob]) =>
            row(unit('P(' + w + ' | x, ' + prefix + ')'), f(prob), prob),
          ),
          row(
            p('Probability along this path', '沿这条路径累积的概率'),
            `${f(s.previous)} × ${f(s.factor)} = ${f(s.score)}`,
            s.score,
          ),
        ),
      )
    }
    frames.push(
      frame(
        p('Stop at the first EOS', '读到第一个 EOS 就停'),
        p(
          `Reaching “${last.prefix.join(' ')}” still leaves a choice. Only ${f(last.factor * 100)}% of those paths end here. Count EOS once. Expect ${Math.round(t.score * 1000)} out of 1,000 tries to match the whole sentence, including its ending.`,
          `说完 ${last.prefix.join(' ')} 还能继续。走到这里的路径中，只有 ${f(last.factor * 100)}% 在这里停。把 EOS 算一次，1,000 次里预计有 ${Math.round(t.score * 1000)} 次刚好说完这句就停。`,
        ),
        row(p('Completed translation', '完整译文'), path),
        row(p('Words before EOS', 'EOS 前的词数'), String(t.tokens.length - 1)),
        row(p('Whole-sentence score', '整句分数'), factors + ' = ' + f(t.score), t.score),
      ),
    )
    return {
      frames,
      question: p(
        `For “${t.source}”, what is P(${path})?`,
        `给定 ${t.source}，P(${path}) 是多少？`,
      ),
      answers: [unit(f(last.previous)), unit(f(t.score)), unit(f(last.factor))],
      correct: 1,
      reason: p(
        `Follow this particular prefix at every fork, including EOS: ${factors} = ${f(t.score)}.`,
        `每次都查已走过的那个前缀，最后也给 EOS 计分：${factors} = ${f(t.score)}。`,
      ),
    }
  },
}

const gateCases = [
  p('Keep the cue', '保留线索'),
  p('Reduce the forget gate', '调小遗忘门'),
  p('Open the input gate', '调大输入门'),
  p('Reduce the output gate', '调小输出门'),
]
const sigmoid = (z: number) => 1 / (1 + Math.exp(-z))
const ln3 = Math.log(3)
type Input = readonly [number, number, number, number]
function cell(previous: { c: number; h: number }, input: Input) {
  const [zf, zi, zo, base] = input
  const zg = base + 0.5 * previous.h
  const forget = sigmoid(zf),
    write = sigmoid(zi),
    read = sigmoid(zo),
    candidate = Math.tanh(zg)
  const kept = forget * previous.c,
    written = write * candidate
  const c = kept + written,
    h = read * Math.tanh(c)
  return { previous, input, zg, forget, write, read, candidate, kept, written, c, h }
}
export function traceLstm(choice: number) {
  const first = cell({ c: 0, h: 0 }, [0, ln3, ln3, ln3])
  const second = cell(first, [
    choice === 1 ? -ln3 : ln3,
    choice === 2 ? ln3 : -ln3,
    choice === 3 ? -ln3 : ln3,
    -ln3,
  ])
  const third = cell(second, [ln3, -ln3, ln3, 0])
  return { first, second, third }
}

const lstm: PaperNode = {
  sources: readingSources('lstm', 'seq'),
  id: 'lstm-memory',
  view: { figure: () => import('../lessons/reading/PaperEvidence').then(m => m.Memory) },
  section: 'LSTM · Gates',
  title: p(
    'What can an LSTM remember without showing it?',
    'LSTM 怎样把记住的内容和读出来的内容分开？',
  ),
  intro: p(
    'Imagine a notebook with a small window. You can cover the window without erasing a line. Does showing less change what you remember now? What about a moment later? We use a one-number LSTM with fixed settings from a simplified version of Graves (2013, §2.1).',
    '想象一本带小窗的笔记本。遮住窗口，里面的字仍在。少露一点，会改变当下记住的内容吗？下一刻呢？这里把 Graves（2013，第 2.1 节）的 LSTM 简化成只存一个数的版本，各项参数固定。',
  ),
  control: p('Change one gate at the distraction', '只改变干扰步的一扇门'),
  options: gateCases,
  needs: [
    {
      id: 'book-sigmoid',
      ask: p(
        'Why does a gate input of −ln 3 pass one quarter?',
        '为什么门的输入为 −ln 3 时放行四分之一？',
      ),
      apply(i) {
        const s = traceLstm(i).second
        return p(
          `At the distraction, σ(${f(s.input[0])}) = ${f(s.forget)} on the forget path. Of the old c = ${f(s.previous.c)}, this keeps ${f(s.kept)}.`,
          `干扰步的遗忘门 σ(${f(s.input[0])}) = ${f(s.forget)}。旧 c = ${f(s.previous.c)}，因此留住 ${f(s.kept)}。`,
        )
      },
    },
    {
      id: 'lang-squash',
      ask: p(
        'How can the candidate write a negative number through a positive gate?',
        '门的开度为正，候选内容怎样还能写入负数？',
      ),
      apply(i) {
        const s = traceLstm(i).second
        return p(
          `The candidate tanh(${f(s.zg)}) ≈ ${f(s.candidate)} is signed. The input gate scales it by ${f(s.write)}, writing ${f(s.written)}.`,
          `候选内容 tanh(${f(s.zg)}) ≈ ${f(s.candidate)}，带有正负号；输入门把它乘以 ${f(s.write)}，写入 ${f(s.written)}。`,
        )
      },
    },
  ],
  run(i) {
    const { first: a, second: b, third: d } = traceLstm(i)
    const pair = (c: number, h: number) => 'c = ' + f(c) + ', h = ' + f(h)
    return {
      frames: [
        frame(
          p('Write the first cue', '写入第一条线索'),
          p(
            'Start with a blank page. The first clue is worth 0.8. Keep three quarters, so 0.6 goes in the notebook (c). The window shows a fraction of a softened reading (h). We picked ln 3 because tanh(ln 3) gives exactly 0.8.',
            '从空白页开始。第一条线索值 0.8，写进四分之三，纸上就记下了 0.6，记作 c。窗口显示的 h 是把 c 压缩后再取一部分。这里特意选 ln 3 作输入，因为 tanh(ln 3) 正好等于 0.8。',
          ),
          row(unit('c₁ = 0.75 × 0.8'), f(a.c)),
          row(unit('h₁ = 0.75 × tanh(c₁)'), f(a.h)),
        ),
        frame(
          p('Set the three gate openings', '设置三扇门的开度'),
          p(
            'Three sliders decide how much to keep, write and show. A gate turns an input into a fraction using σ(z) = 1/(1 + exp(−z)). Try ln 3 and −ln 3. You get 1/(1 + ⅓) = ¾ and 1/(1 + 3) = ¼.',
            '三个开关分别控制留多少、写多少、露多少。每个开关都用 σ(z) = 1/(1 + exp(−z)) 把输入变成比例。代入 ln 3 和 −ln 3，正好得到 1/(1 + ⅓) = ¾ 和 1/(1 + 3) = ¼。',
          ),
          row(
            p('Forget f · keep old memory', '遗忘门 f · 保留旧记忆'),
            `σ(${f(b.input[0])}) ≈ ${f(b.forget)}`,
            b.forget,
          ),
          row(
            p('Input i · write candidate', '输入门 i · 写入候选'),
            `σ(${f(b.input[1])}) ≈ ${f(b.write)}`,
            b.write,
          ),
          row(
            p('Output o · expose memory', '输出门 o · 读出记忆'),
            `σ(${f(b.input[2])}) ≈ ${f(b.read)}`,
            b.read,
          ),
        ),
        frame(
          p('Keep a fraction of the old cell', '先留下旧记忆的一部分'),
          p(
            `Save ${f(b.forget * 100)}% of the old 0.6 first. Separately, a distracting signal of −ln 3 mixes with half of the last window reading. We chose one half as a simple fixed weight. The new suggestion is negative.`,
            `原有的 0.6 先留下 ${f(b.forget * 100)}%。另起一行，把干扰信号 −ln 3 加上上一次窗口读数的一半。这里的一半是演示设定的固定权重。算出来的新内容是个负数。`,
          ),
          row(unit('f₂ × c₁'), `${f(b.forget)} × ${f(a.c)} = ${f(b.kept)}`, b.kept),
          row(unit('zᵍ₂ = −ln 3 + 0.5 h₁'), f(b.zg)),
          row(unit('g₂ = tanh(zᵍ₂)'), f(b.candidate)),
        ),
        frame(
          p('How much does the distraction erase?', '干扰会抵消掉多少？'),
          p(
            `Write ${f(b.write * 100)}% of the suggestion. Because it is negative, adding it lowers the number on the page. Open the input gate wider and check how much more it cancels.`,
            `写入新内容的 ${f(b.write * 100)}%。它是负数，加上去会抵消一部分旧记忆。把输入门开大些，看看会多抵消多少。`,
          ),
          row(unit('i₂ × g₂'), `${f(b.write)} × (${f(b.candidate)}) ≈ ${f(b.written)}`),
          row(unit('c₂ = f₂ c₁ + i₂ g₂'), `${f(b.kept)} + (${f(b.written)}) ≈ ${f(b.c)}`),
        ),
        frame(
          p('Read the cell through a separate gate', '从独立的输出门读出'),
          p(
            `Now the page holds ${f(b.c)}. The window shows ${f(b.read * 100)}% of tanh(${f(b.c)}). Try closing just the output gate. The page stays the same this turn, even as the reading changes.`,
            `纸上现在记着 ${f(b.c)}。窗口显示 tanh(${f(b.c)}) 的 ${f(b.read * 100)}%。试试只关小输出门。这一步窗口读数会变，纸上的数原封不动。`,
          ),
          row(p('Stored memory c₂', '存下的 c₂'), f(b.c)),
          row(unit('h₂ = o₂ tanh(c₂)'), `${f(b.read)} × ${f(Math.tanh(b.c))} ≈ ${f(b.h)}`),
        ),
        frame(
          p('Carry both quantities into the next step', '把两个量带入下一步'),
          p(
            'The next turn sees both the page and the window. It keeps ¾ of the page and uses half the window reading to suggest a new entry. Even if two pages matched a moment ago, they can now differ.',
            '下一步既读纸面，也读窗口。纸面留下四分之三，窗口读数的一半用来生成新内容。所以上一步纸面一样，这一步也可能不同。',
          ),
          row(unit('g₃ = tanh(0.5 h₂)'), f(d.candidate)),
          row(unit('c₃ = 0.75 c₂ + 0.25 g₃'), f(d.c)),
          row(unit('h₃ = 0.75 tanh(c₃)'), f(d.h)),
        ),
      ],
      question: p(
        'At the distraction, which numbers were stored and exposed, respectively?',
        '在干扰步，内部存下的数和对外输出的数依次是多少？',
      ),
      answers: [unit(pair(b.h, b.c)), unit(pair(b.kept, b.written)), unit(pair(b.c, b.h))],
      correct: 2,
      reason: p(
        `The two paths give c₂ = ${f(b.kept)} + (${f(b.written)}) ≈ ${f(b.c)}. The output gate ${f(b.read)} then yields h₂ ≈ ${f(b.h)}.`,
        `两路合并得 c₂ = ${f(b.kept)} + (${f(b.written)}) ≈ ${f(b.c)}；经开度为 ${f(b.read)} 的输出门得到 h₂ ≈ ${f(b.h)}。`,
      ),
    }
  },
}
export const seq2seqPaperNodes = [chain, lstm]
