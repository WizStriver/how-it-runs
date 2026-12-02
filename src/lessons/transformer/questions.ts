import { defineLessonQuestions } from '../../knowledge/lesson-questions'
import type { LiveQuestion } from '../../knowledge/types'
import { fmt, list, percent, check, same, text } from '../../knowledge/language-check'
import { outcomeAt } from '../../knowledge/language-sampling'
import { probabilities, queryColumn, trainBias, vocab, type ForwardTrace } from './model'
import type { Topic } from './outline'

export type TransformerInputs = {
  topic: Topic
  run: ForwardTrace
  tokens: string[]
  step: number
  row: number
  head: number
  keyIndex: number
  temperature: number
  sampling: boolean
  draw: number
  target: number
  rate: number
}
function architectureCheck({ tokens, step, row }: TransformerInputs) {
  const word = tokens[row]
  const encoder = step === 0,
    causal = step === 1,
    reader = step >= 2 ? ['〈start〉', 'le', tokens.includes('dog') ? 'chien' : 'chat'][row] : word
  const available = causal ? tokens.slice(0, row + 1) : tokens
  return check(
    text(
      'How many ' +
        (step >= 2 ? 'source' : 'input') +
        ' rows can “' +
        reader +
        '” read on the illustrated ' +
        (causal ? 'prefix' : 'source') +
        ' path?',
      '沿图中' +
        (causal ? '前缀' : '原句') +
        '路径，' +
        reader +
        ' 能读取几行' +
        (step >= 2 ? '原文' : '输入') +
        '？',
    ),
    same(available.length),
    [0, 1, 2, 3]
      .filter((n) => n !== available.length)
      .slice(0, 2)
      .map(same),
    text(
      'Available rows: ' +
        available.join(', ') +
        '. ' +
        (causal
          ? 'The current index ' + row + ' marks the end of its prefix.'
          : encoder
            ? 'Every source word has arrived before encoding.'
            : 'The decoder’s query can inspect the complete source memory; this says which paths exist, not how large their weights are.'),
      '可读行有 ' +
        available.join('、') +
        '。' +
        (causal
          ? '当前索引 ' + row + ' 标出前缀的末端。'
          : encoder
            ? '编码开始时原文已经全部到齐。'
            : '解码器的查询可以读取全部原文记忆。路径是否存在和分到多大权重是两个问题。'),
    ),
  )
}
const defineQuestions = defineLessonQuestions<TransformerInputs>

export const transformerQuestionSets: Record<Topic, ReturnType<typeof defineQuestions>> = {
  tokens: defineQuestions([
    {
      id: 'subwords',
      ask: text(
        'How does the choice of a tokenizer affect the number of pieces?',
        '分词规则怎样改变一段文字里词元的个数？',
      ),
      when: ({ step }) => step < 2,
      resolve({ tokens }) {
        return check(
          text(
            'Using this model’s spaces, how many input pieces does “' +
              tokens.join(' ') +
              '” give?',
            '本模型按空格切分，「' + tokens.join(' ') + '」提供几个输入词元？',
          ),
          same(tokens.length),
          [same(tokens.join('').length), same(tokens.length + 1)],
          text(
            'Splitting at the spaces gives ' +
              tokens.join(' | ') +
              ', hence ' +
              tokens.length +
              ' positions. A trained subword tokenizer can use different boundaries.',
            '按空格得到 ' +
              tokens.join(' | ') +
              '，共 ' +
              tokens.length +
              ' 个位置。训练得到的子词分词器可以使用不同边界。',
          ),
        )
      },
    },
    {
      id: 'lookup',
      ask: text(
        'Does this vocabulary address depend on the token’s place in the sentence?',
        '这个词表地址会随词在句子里的位置改变吗？',
      ),
      when: ({ step }) => step >= 2,
      resolve({ run, tokens, row }) {
        const word = tokens[row]
        return check(
          text(
            'At position ' + row + ', which vocabulary address does “' + word + '” use?',
            '位置 ' + row + ' 的 ' + word + ' 使用哪个词表地址？',
          ),
          same(run.ids[row]),
          [
            same(row),
            same((run.ids[row] + 1) % vocab.length),
            same((run.ids[row] + 2) % vocab.length),
          ],
          text(
            'Position ' +
              row +
              ' selects “' +
              word +
              '” in the sentence. That word selects ID ' +
              run.ids[row] +
              ' in the six-entry dictionary.',
            '句中位置 ' +
              row +
              ' 选中词元 ' +
              word +
              '，该词在六项词表里选中编号 ' +
              run.ids[row] +
              '。',
          ),
        )
      },
    },
  ]),
  embeddings: defineQuestions([
    {
      id: 'lookup',
      ask: text(
        'Which coordinates are stored at the selected word’s address?',
        '当前这个词的地址里存了哪一排数？',
      ),
      when: ({ step }) => step === 0,
      resolve({ run, tokens, row }) {
        const word = tokens[row]
        return check(
          text('Which row is stored for “' + word + '”?', '表里为 ' + word + ' 存的是哪一行？'),
          same(list(run.embeddings[row])),
          [
            same(list(run.embeddings[(row + 1) % tokens.length])),
            same(list(run.positions[row])),
            same(String(run.ids[row])),
          ],
          text(
            'ID ' +
              run.ids[row] +
              ' retrieves ' +
              list(run.embeddings[row]) +
              '. These four teaching coordinates stay with the word when it moves.',
            '编号 ' +
              run.ids[row] +
              ' 查出 ' +
              list(run.embeddings[row]) +
              '。这四个教学坐标会跟着词走。',
          ),
        )
      },
    },
    {
      id: 'phase',
      ask: text(
        'What changes when the position signal is added to this row?',
        '给这一行加上位置信号后，哪些数发生变化？',
      ),
      when: ({ step }) => step >= 1,
      resolve({ run, row }) {
        return check(
          text(
            'At position ' +
              row +
              ', what is the first input coordinate after adding the current position signal?',
            '在位置 ' + row + '，计入当前位置信号后，第一个输入坐标是多少？',
          ),
          same(fmt(run.input[row][0])),
          [same(fmt(run.positions[row][0])), same(fmt(run.embeddings[row][0])), same(row + 1)],
          text(
            'Word coordinate ' +
              fmt(run.embeddings[row][0]) +
              ' plus position coordinate ' +
              fmt(run.positions[row][0]) +
              ' gives ' +
              fmt(run.input[row][0]) +
              '. This small model uses its own frequencies and amplitude.',
            '词坐标 ' +
              fmt(run.embeddings[row][0]) +
              ' 加位置坐标 ' +
              fmt(run.positions[row][0]) +
              ' 得到 ' +
              fmt(run.input[row][0]) +
              '。本课微型模型采用自己的频率和振幅。',
          ),
          row,
        )
      },
    },
  ]),
  queries: defineQuestions([
    {
      id: 'affine',
      ask: text(
        'How can a four-coordinate input become a two-coordinate query?',
        '四个坐标的输入怎样变成两个坐标的查询？',
      ),
      when: ({ step }) => step === 0,
      resolve({ run, tokens, row, head }) {
        const word = tokens[row],
          h = run.heads[head]
        const q = h.q[row]
        return check(
          text(
            'In head ' + (head + 1) + ', what is the first query coordinate of “' + word + '”?',
            '用头 ' + (head + 1) + ' 投影 ' + word + ' 时，查询的第一个坐标是多少？',
          ),
          same(fmt(q[0])),
          [same(fmt(q[1])), same(fmt(run.input[row][0])), same(fmt(q[0] + 1))],
          text(
            'Multiply the row ' +
              list(run.input[row]) +
              ' against this head’s first query column ' +
              list(queryColumn(head)) +
              ', then add. The result is ' +
              fmt(q[0]) +
              '.',
            '输入行 ' +
              list(run.input[row]) +
              ' 与该头的第一列查询权重 ' +
              list(queryColumn(head)) +
              ' 对应相乘再相加，得到 ' +
              fmt(q[0]) +
              '。',
          ),
        )
      },
    },
    {
      id: 'dot',
      ask: text(
        'How do the selected query and key produce a dot product?',
        '选中的查询和键怎样算出点积？',
      ),
      when: ({ step }) => step === 1,
      resolve({ run, tokens, row, head, keyIndex }) {
        const word = tokens[row],
          h = run.heads[head]
        const q = h.q[row],
          k = h.k[keyIndex],
          dot = q[0] * k[0] + q[1] * k[1]
        return check(
          text(
            'What is the unscaled match between “' +
              word +
              '” and the selected key “' +
              tokens[keyIndex] +
              '”?',
            '用 ' + word + ' 查询选定的键 ' + tokens[keyIndex] + '，缩放前的点积是多少？',
          ),
          same(fmt(dot)),
          [same(fmt(h.scores[row][keyIndex])), same(fmt(q[0] * k[0])), same(fmt(dot + 1))],
          text(
            'Q = ' +
              list(q) +
              ' and K = ' +
              list(k) +
              '. Multiply matching slots and add to obtain ' +
              fmt(dot) +
              '.',
            'Q = ' +
              list(q) +
              '，K = ' +
              list(k) +
              '。对应坐标相乘后相加，结果为 ' +
              fmt(dot) +
              '。',
          ),
        )
      },
    },
    {
      id: 'scaling',
      ask: text(
        'Why divide this dot product before comparing scores?',
        '拿这个点积比较之前，为什么还要做一次除法？',
      ),
      when: ({ step }) => step >= 2,
      resolve({ run, tokens, row, head, keyIndex }) {
        const word = tokens[row],
          h = run.heads[head]
        const q = h.q[row],
          k = h.k[keyIndex],
          dot = q[0] * k[0] + q[1] * k[1]
        return check(
          text(
            'Which scaled score goes into the “' +
              word +
              '” → “' +
              tokens[keyIndex] +
              '” cell of head ' +
              (head + 1) +
              '?',
            '头 ' +
              (head + 1) +
              ' 中 ' +
              word +
              ' → ' +
              tokens[keyIndex] +
              ' 这格的缩放得分是多少？',
          ),
          same(fmt(h.scores[row][keyIndex])),
          [same(fmt(dot)), same(fmt(dot / 2)), same(fmt(dot + 1))],
          text(
            'A key has two coordinates. The dot product ' +
              fmt(dot) +
              ' is divided by √2 to give ' +
              fmt(h.scores[row][keyIndex]) +
              '.',
            '键有两个坐标。先得点积 ' +
              fmt(dot) +
              '，再除以 √2，得到 ' +
              fmt(h.scores[row][keyIndex]) +
              '。',
          ),
        )
      },
    },
  ]),
  attention: defineQuestions([
    {
      id: 'luong-global',
      ask: text(
        'Which raw dot product do global dot attention and this head share before scaling?',
        '全局点积注意力和本头在缩放前共用哪个点积计算？',
      ),
      when: ({ step }) => step === 0,
      resolve({ run, tokens, row, head, keyIndex }) {
        const word = tokens[row],
          h = run.heads[head]
        const q = h.q[row],
          k = h.k[keyIndex],
          raw = q[0] * k[0] + q[1] * k[1]
        return check(
          text(
            `Before scaling or masking, what dot score would head ${head + 1} assign to “${word}” and “${tokens[keyIndex]}”?`,
            `还没缩放或遮挡时，头 ${head + 1} 中 ${word} 与 ${tokens[keyIndex]} 的点积是多少？`,
          ),
          same(fmt(raw)),
          [same(fmt(raw / Math.sqrt(q.length))), same(fmt(q[0] * k[0])), same(fmt(raw + 1))],
          text(
            `Like the dot variant of Luong global attention, multiply corresponding coordinates and add: ${list(q)} · ${list(k)} ≈ ${fmt(raw)}. This Transformer head then scales by √${q.length}, giving ${fmt(raw / Math.sqrt(q.length))}.`,
            `与 Luong 全局注意力的点积变体一样，先把坐标对应相乘再加总：${list(q)} · ${list(k)} ≈ ${fmt(raw)}。当前 Transformer 头还会除以 √${q.length}，得到 ${fmt(raw / Math.sqrt(q.length))}。`,
          ),
        )
      },
    },
    {
      id: 'causal-attention',
      ask: text(
        'Which keys can this reading position use after masking?',
        '加掩码后，当前读取位置能用哪些键？',
      ),
      when: ({ step }) => step === 1,
      resolve({ tokens, row }) {
        const word = tokens[row]
        return check(
          text(
            'After masking, how many positions can “' + word + '” at index ' + row + ' read?',
            '加掩码后，索引 ' + row + ' 的 ' + word + ' 能读取几个位置？',
          ),
          same(row + 1),
          [0, 1, 2, 3]
            .filter((n) => n !== row + 1)
            .slice(0, 2)
            .map(same),
          text(
            'The visible prefix is “' +
              tokens.slice(0, row + 1).join(' ') +
              '”. Each slot on or before index ' +
              row +
              ' is available, giving ' +
              (row + 1) +
              ' keys.',
            '可见前缀是「' +
              tokens.slice(0, row + 1).join(' ') +
              '」，索引 ' +
              row +
              ' 及之前的格子都可用，共 ' +
              (row + 1) +
              ' 个键。',
          ),
        )
      },
    },
    {
      id: 'probability',
      ask: text(
        'How is one unit of weight divided among the visible positions?',
        '一份总权重怎样分给当前能看到的位置？',
      ),
      when: ({ step }) => step === 2,
      resolve({ run, tokens, row, head }) {
        const word = tokens[row],
          h = run.heads[head]
        return check(
          text(
            'In the selected head, what share does “' + word + '” assign to its own position?',
            '当前头中，' + word + ' 给自己所在位置多少权重？',
          ),
          same(percent(h.weights[row][row])),
          [same('0%'), same(percent(1 / tokens.length)), same('100%')],
          text(
            'Only the prefix scores ' +
              list(h.scores[row].slice(0, row + 1)) +
              ' enter softmax. The complete weight row is ' +
              list(h.weights[row]) +
              ', with ' +
              percent(h.weights[row][row]) +
              ' on its own key.',
            '只有前缀分数 ' +
              list(h.scores[row].slice(0, row + 1)) +
              ' 参与 softmax。完整权重行为 ' +
              list(h.weights[row]) +
              '，自身的键占 ' +
              percent(h.weights[row][row]) +
              '。',
          ),
        )
      },
    },
    {
      id: 'mix',
      ask: text(
        'How do the values and weights in this row produce its output?',
        '这一行的值和权重怎样得到输出？',
      ),
      when: ({ step }) => step >= 3,
      resolve({ run, tokens, row, head }) {
        const word = tokens[row],
          h = run.heads[head]
        return check(
          text(
            'What is the first coordinate of this head’s value mixture for “' + word + '”?',
            '当前头为 ' + word + ' 混合出的第一个坐标是多少？',
          ),
          same(fmt(h.output[row][0])),
          [same(fmt(h.v[row][0])), same(fmt(h.output[row][1])), same(fmt(h.output[row][0] + 1))],
          text(
            'Weight row ' +
              list(h.weights[row]) +
              ' reads value column ' +
              list(h.v.map((v) => v[0])) +
              '. Their dot product is ' +
              fmt(h.output[row][0]) +
              '.',
            '权重行 ' +
              list(h.weights[row]) +
              ' 读取值的第一列 ' +
              list(h.v.map((v) => v[0])) +
              '，对应相乘再相加得到 ' +
              fmt(h.output[row][0]) +
              '。',
          ),
        )
      },
    },
  ]),
  block: defineQuestions([
    {
      id: 'multi-head',
      ask: text(
        'How do two short head outputs fit into one full row?',
        '两个短的头输出如何组成完整一行？',
      ),
      when: ({ step }) => step < 2,
      resolve({ run, tokens, row }) {
        const word = tokens[row]
        return check(
          text(
            'Which row is handed to the output projection for “' + word + '”?',
            '为 ' + word + ' 做输出投影之前，拼出的行是哪一组数？',
          ),
          same(list(run.concat[row])),
          [
            same(list([...run.heads[1].output[row], ...run.heads[0].output[row]])),
            same(list(run.projected[row])),
            same(list(run.heads[0].output[row])),
          ],
          text(
            'Keep both slots from head 1 ' +
              list(run.heads[0].output[row]) +
              ' followed by both from head 2 ' +
              list(run.heads[1].output[row]) +
              '. The projection then mixes these four slots.',
            '先保留头 1 的两格 ' +
              list(run.heads[0].output[row]) +
              '，再接上头 2 的两格 ' +
              list(run.heads[1].output[row]) +
              '，投影随后才混合这四格。',
          ),
        )
      },
    },
    {
      id: 'ffn-postnorm',
      ask: text('Where is the incoming row added back?', '在哪一步把原来的输入行加回来？'),
      when: ({ step }) => step >= 2,
      resolve({ run, tokens, step, row }) {
        const word = tokens[row]
        const first = step === 2,
          base = first ? run.input[row] : run.norm1[row],
          update = first ? run.projected[row] : run.ff[row],
          sum = first ? run.residual[row] : run.residual2[row]
        return check(
          text(
            'Just before ' +
              (first ? 'the first' : 'the second') +
              ' normalization, what is the first coordinate for “' +
              word +
              '”?',
            '对 ' + word + ' 做第' + (first ? '一' : '二') + '次归一化之前，第一个坐标是多少？',
          ),
          same(fmt(sum[0])),
          [same(fmt(base[0])), same(fmt(update[0])), same(fmt(sum[0] + 1))],
          text(
            'The incoming slot ' +
              fmt(base[0]) +
              ' and sublayer update ' +
              fmt(update[0]) +
              ' add to ' +
              fmt(sum[0]) +
              '. Normalization happens after this sum.',
            '原来的坐标 ' +
              fmt(base[0]) +
              ' 加上子层更新 ' +
              fmt(update[0]) +
              '，得到 ' +
              fmt(sum[0]) +
              '，然后才归一化。',
          ),
        )
      },
    },
  ]),
  generation: defineQuestions([
    {
      id: 'probability',
      ask: text(
        'Which word has the largest chance at this temperature?',
        '当前温度下哪个词的概率最高？',
      ),
      when: ({ step }) => step < 2,
      resolve({ run, tokens, temperature }) {
        const probs = probabilities(run.logits, temperature),
          best = probs.indexOf(Math.max(...probs))
        return check(
          text(
            'Given “' + tokens.join(' ') + '”, which token has the greatest probability?',
            '前缀为「' + tokens.join(' ') + '」，哪一项概率最高？',
          ),
          same(vocab[best]),
          vocab
            .filter((w) => w !== vocab[best])
            .slice(0, 2)
            .map(same),
          text(
            'At temperature ' +
              temperature +
              ', softmax gives “' +
              vocab[best] +
              '” ' +
              percent(probs[best]) +
              ', the largest share.',
            '在温度 ' +
              temperature +
              ' 下，softmax 给 ' +
              vocab[best] +
              ' 分配 ' +
              percent(probs[best]) +
              '，是最大的份额。',
          ),
        )
      },
    },
    {
      id: 'lang-sample',
      ask: text(
        'How does this decoding rule turn the chances into one word?',
        '当前解码规则怎样把这些概率变成一个词？',
      ),
      when: ({ step }) => step >= 2,
      resolve({ run, tokens, temperature, sampling, draw }) {
        const probs = probabilities(run.logits, temperature),
          best = probs.indexOf(Math.max(...probs)),
          chosen = sampling ? outcomeAt(probs, draw) : best
        const left = probs.slice(0, chosen).reduce((s, v) => s + v, 0),
          right = left + probs[chosen]
        const reason = sampling
          ? text(
              'The draw ' +
                draw +
                ' lands in [' +
                fmt(left) +
                ', ' +
                fmt(right) +
                ') for “' +
                vocab[chosen] +
                '”. The new prefix ends in that token.',
              '抽样点 ' +
                draw +
                ' 落入 ' +
                vocab[chosen] +
                ' 的区间 [' +
                fmt(left) +
                ', ' +
                fmt(right) +
                ')（端点取近似值），所以把这个词接到前缀末尾。',
            )
          : text(
              'The greedy rule picks “' +
                vocab[chosen] +
                '” with ' +
                percent(probs[chosen]) +
                '. The sampled interval rule would consult a draw instead.',
              '贪心规则选到概率 ' +
                percent(probs[chosen]) +
                ' 的 ' +
                vocab[chosen] +
                '。若改用区间抽样，还要参照抽样点。',
            )
        return check(
          text(
            'Using your selected rule, which word gets appended to “' + tokens.join(' ') + '”?',
            '按当前解码规则，要在「' + tokens.join(' ') + '」后接哪个词？',
          ),
          same(vocab[chosen]),
          vocab
            .filter((w) => w !== vocab[chosen])
            .slice(0, 2)
            .map(same),
          reason,
        )
      },
    },
  ]),
  learning: defineQuestions([
    {
      id: 'lang-shift',
      ask: text(
        'Which token supplies the known answer after this training prefix?',
        '训练前缀之后的已知答案来自哪个词元？',
      ),
      when: ({ step }) => step === 0,
      resolve({ tokens, target }) {
        return check(
          text(
            'In the last training row, what is the answer immediately after “' +
              tokens.join(' ') +
              '”?',
            '在最后一行训练样本中，「' + tokens.join(' ') + '」之后的已知答案是什么？',
          ),
          same(vocab[target]),
          vocab
            .filter((w) => w !== vocab[target])
            .slice(0, 2)
            .map(same),
          text(
            'Read one position to the right in the supplied record: “' +
              [...tokens, vocab[target]].join(' ') +
              '”. The last visible prefix is paired with “' +
              vocab[target] +
              '”.',
            '在给定记录「' +
              [...tokens, vocab[target]].join(' ') +
              '」中向右读一格。最后一条前缀配对的参考词是 ' +
              vocab[target] +
              '。',
          ),
        )
      },
    },
    {
      id: 'lang-log-loss',
      ask: text(
        'What loss follows from the probability of this particular target?',
        '当前这个目标词的概率对应多大损失？',
      ),
      when: ({ step }) => step === 1,
      resolve({ run, target, rate }) {
        const trained = trainBias(run.logits, target, rate)
        return check(
          text(
            'For the observed target “' +
              vocab[target] +
              '”, what loss does this prediction incur?',
            '已知目标是 ' + vocab[target] + '，本次预测的损失是多少？',
          ),
          same(fmt(trained.lossBefore)),
          [same(fmt(trained.before[target])), same(fmt(1 - trained.before[target])), same('0')],
          text(
            'The target received ' +
              percent(trained.before[target]) +
              '. Applying −ln to its probability gives ' +
              fmt(trained.lossBefore) +
              ' nats.',
            '目标词分到了 ' +
              percent(trained.before[target]) +
              '。对它的概率取负自然对数，得到 ' +
              fmt(trained.lossBefore) +
              ' nat。',
          ),
        )
      },
    },
    {
      id: 'gradient',
      ask: text(
        'What does the selected step size do to the target bias?',
        '当前步长会把目标词的偏置改成多少？',
      ),
      when: ({ step }) => step >= 2,
      resolve({ run, target, rate }) {
        const trained = trainBias(run.logits, target, rate)
        return check(
          text(
            'Starting from zero, what is the new bias for “' + vocab[target] + '”?',
            '从零出发，' + vocab[target] + ' 的新偏置是多少？',
          ),
          same(fmt(trained.bias[target])),
          [
            same(fmt(trained.gradient[target])),
            same(fmt(-trained.bias[target])),
            same(fmt(trained.bias[target] + 1)),
          ],
          text(
            'Its slope p − 1 is ' +
              fmt(trained.gradient[target]) +
              '. Subtract rate × slope from zero: 0 − ' +
              rate +
              ' × (' +
              fmt(trained.gradient[target]) +
              ') ≈ ' +
              fmt(trained.bias[target]) +
              '.',
            '这个目标词的斜率 p − 1 为 ' +
              fmt(trained.gradient[target]) +
              '。从零减去步长与斜率的乘积：0 − ' +
              rate +
              ' × (' +
              fmt(trained.gradient[target]) +
              ') ≈ ' +
              fmt(trained.bias[target]) +
              '。',
          ),
        )
      },
    },
  ]),
  architectures: defineQuestions([
    {
      id: 'self-attention',
      ask: text(
        'Which source positions are already present for this encoder reader?',
        '这个编码器位置能读到哪些原文位置？',
      ),
      when: ({ step }) => step === 0,
      resolve: architectureCheck,
    },
    {
      id: 'causal-attention',
      ask: text(
        'How long is the prefix that this decoder reader can inspect?',
        '当前解码器位置能读取多长的前缀？',
      ),
      when: ({ step }) => step === 1,
      resolve: architectureCheck,
    },
    {
      id: 'cross-attention',
      ask: text(
        'Which source rows are available to the selected target query?',
        '当前译文查询可以读到哪些原文行？',
      ),
      when: ({ step }) => step >= 2,
      resolve: architectureCheck,
    },
  ]),
}
export function transformerQuestions(input: TransformerInputs): LiveQuestion[] {
  return transformerQuestionSets[input.topic].at(input)
}
