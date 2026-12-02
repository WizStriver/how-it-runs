import { readingSources } from '../lessons/reading/sources'
import type { Frame, Reading } from '../lessons/attention-paper/types'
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
  section: 'Seq2Seq · Eq. 1',
  title: p(
    'What is the probability of a whole translation, including its ending?',
    '连同句尾，一整句译文的概率是多少？',
  ),
  intro: p(
    'The French source “viens vite” means “come quickly”. Trace one English word at a time. Sutskever, Vinyals and Le (2014, §2) obtained each next-word distribution from an LSTM and a softmax. This finite teaching tree supplies those distributions directly so that every branch can be checked by hand.',
    '法语 viens vite 意为“快来”。逐个追踪英文输出词。Sutskever、Vinyals 与 Le 的 2014 年论文第 2 节用 LSTM 和 softmax 给出下一词的概率分布；这个有限教学树直接给出分布，便于手算每个分支。',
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
        p('Fix the source and start with an empty target', '固定原句，译文从空前缀开始'),
        t.reference
          ? p(
              'Score a supplied sequence by feeding each reference token into the following prediction. Training raises the log probability of reference translations. You can also use the same calculation to compare a different candidate.',
              '按给定序列逐词打分，每个参考词都成为下一步的输入。训练会提高参考译文的对数概率；同一算法也能为另一条候选译文打分。',
            )
          : p(
              'Generate from the model’s own prefix. Here the greedy rule chooses the largest probability at each fork. The 2014 experiments also used beam search to keep more than one candidate alive.',
              '模型沿自己生成的前缀前进。这里用贪心规则，每次取本行概率最大的候选。2014 年论文还使用束搜索，同时保留多个候选。',
            ),
        row(p('Encoded source x', '已编码原句 x'), t.source),
        row(p('Initial prefix probability', '空前缀概率'), '1', 1),
      ),
    ]
    for (const s of t.steps) {
      const prefix = s.prefix.join(' ') || '∅'
      frames.push(
        frame(
          p(`After ${prefix}, select ${s.token}`, `在前缀 ${prefix} 后选 ${s.token}`),
          p(
            `Read the row conditioned on both “${t.source}” and “${prefix}”. ${t.reference ? 'The supplied sequence selects' : 'The greedy rule picks'} ${s.token}. Multiply the probability of reaching this prefix by this one conditional probability.`,
            `用原句 ${t.source} 和已有前缀 ${prefix} 一起确定本行。${t.reference ? '给定的序列指定' : '贪心规则选中'} ${s.token}。到达前缀的概率，再乘上本次所选分支的条件概率。`,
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
          `A prefix such as “${last.prefix.join(' ')}” may still continue. Its probability is ${f(last.previous)}. Ending here is a separate event with probability ${f(last.factor)} given this prefix. The end marker is scored once and is never fed onward.`,
          `前缀 ${last.prefix.join(' ')} 还可以继续，走到它的概率为 ${f(last.previous)}。恰好在此结束是另一件事，在这条前缀下的条件概率为 ${f(last.factor)}。结束符计分一次，随后停止。`,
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
  section: 'LSTM · Gates',
  title: p(
    'What can an LSTM remember without showing it?',
    'LSTM 怎样把记住的内容和读出来的内容分开？',
  ),
  intro: p(
    'Follow one cell through a cue, a distraction and a later read. In the scalar version of Graves (2013, §2.1, eqs. 7–11), c is stored memory and h is the exposed output. Here the direct cell-to-gate weights are zero, the previous output feeds the new candidate, and all weights are fixed. The original 1997 LSTM used input and output gates; the forget gate was added later.',
    '一个记忆单元依次接收线索、干扰和下一次读取。取 Graves（2013，第 2.1 节，式 7–11）的一维特例，c 是内部存储，h 是对外输出。这里细胞到门的直接连接权重为零，上一次输出会反馈给新的候选内容，所有权重固定。1997 年初版使用输入门和输出门，遗忘门是后来的扩展。',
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
            'Start at c₀ = h₀ = 0. The cue opens input and output gates to 0.75. Its candidate tanh(ln 3) = 0.8. Multiply to store c₁, then expose only a gated reading of that memory.',
            '从 c₀ = h₀ = 0 开始。线索令输入门、输出门各开放 0.75，候选内容 tanh(ln 3) = 0.8。先相乘存下 c₁，再由输出门读出其中一部分。',
          ),
          row(unit('c₁ = 0.75 × 0.8'), f(a.c)),
          row(unit('h₁ = 0.75 × tanh(c₁)'), f(a.h)),
        ),
        frame(
          p('Set the three gate openings', '设置三扇门的开度'),
          p(
            'The distraction supplies four input coordinates. The first three go through σ(z) = 1/(1+exp(−z)). An input of ln 3 gives 0.75, and −ln 3 gives 0.25. Change one coordinate with the selector.',
            '干扰步输入四个坐标。前三个经过 σ(z) = 1/(1+exp(−z))。输入 ln 3 得 0.75，输入 −ln 3 得 0.25。用上方控件单独改变一个坐标。',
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
            'Only the old-memory path is multiplied by f. The output h₁ also returns on a different wire to help form the new candidate. The candidate can be negative.',
            '旧记忆路径乘以 f。上一步的对外输出 h₁ 则走另一条路径，参与形成新候选，候选内容可以为负。',
          ),
          row(unit('f₂ × c₁'), `${f(b.forget)} × ${f(a.c)} = ${f(b.kept)}`, b.kept),
          row(unit('zᵍ₂ = −ln 3 + 0.5 h₁'), f(b.zg)),
          row(unit('g₂ = tanh(zᵍ₂)'), f(b.candidate)),
        ),
        frame(
          p('Add the gated write to get stored memory', '把门控写入量加到保留量上'),
          p(
            'The same candidate reaches all four runs. A larger input gate writes more of its negative value. Add this signed write to the kept part to obtain c₂.',
            '四种设置的候选内容相同。输入门开得越大，写入的负数绝对值越大。把这个带符号的写入量加到保留量上，就得到 c₂。',
          ),
          row(unit('i₂ × g₂'), `${f(b.write)} × (${f(b.candidate)}) ≈ ${f(b.written)}`),
          row(unit('c₂ = f₂ c₁ + i₂ g₂'), `${f(b.kept)} + (${f(b.written)}) ≈ ${f(b.c)}`),
        ),
        frame(
          p('Read the cell through a separate gate', '从独立的输出门读出'),
          p(
            'The output gate scales tanh(c₂). Reducing only this gate changes the number sent outward while preserving the stored c₂ at this instant.',
            '输出门缩放 tanh(c₂)。只调小这扇门，本步传给外部的数会改变，而此刻内部存下的 c₂ 相同。',
          ),
          row(p('Stored memory c₂', '存下的 c₂'), f(b.c)),
          row(unit('h₂ = o₂ tanh(c₂)'), `${f(b.read)} × ${f(Math.tanh(b.c))} ≈ ${f(b.h)}`),
        ),
        frame(
          p('Carry both quantities into the next step', '把两个量带入下一步'),
          p(
            'Apply the same final input in every run. The next cell keeps 0.75 of c₂. With candidate input zero, its write still depends on the previous output through 0.5 h₂.',
            '四种设置最后都接收同一个输入。下一步留下 0.75 份 c₂。此时外部给候选内容的输入为零，但候选仍会通过 0.5 h₂ 读到上一步输出。',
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
