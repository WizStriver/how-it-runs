import type { Pair, PaperNode } from './types'

export type Point = readonly [number, number]
export type WordTable = readonly Point[]

export const encoderVocabulary: readonly string[] = ['rich', 'cocoa', 'berry']
const training = { query: 'rich', positive: 'cocoa', negative: 'berry' }
const documents = ['cocoa', 'berry', 'cocoa berry']
export const initialTable: WordTable = [
  [1, 0],
  [0, 1],
  [0.5, 0.5],
]
const margin = 0.5
const rate = 0.5

export function encodeText(text: string, table: WordTable) {
  const tokens = text.trim().toLowerCase().split(/\s+/u).filter(Boolean)
  if (!tokens.length) throw new Error('Expected at least one tag')
  const counts = encoderVocabulary.map(() => 0)
  for (const word of tokens) {
    const i = encoderVocabulary.indexOf(word)
    if (i < 0) throw new Error('Tag outside this teaching vocabulary: ' + word)
    counts[i]++
  }
  const shares = counts.map((n) => n / tokens.length)
  const vector: Point = [
    shares.reduce((sum, x, i) => sum + x * table[i][0], 0),
    shares.reduce((sum, x, i) => sum + x * table[i][1], 0),
  ]
  return { tokens, counts, shares, vector }
}

/** Follow a prefix through the same vocabulary and v0 table used by the training example. */
export function traceTagCounts(text: string, read: number, reversed: boolean) {
  const { tokens } = encodeText(text, initialTable)
  const prefix = tokens.slice(0, read)
  const encoded = prefix.length ? encodeText(prefix.join(' '), initialTable) : null
  const columns = encoderVocabulary.map((word, i) => ({
    word, count: encoded?.counts[i] ?? 0, point: initialTable[i],
  }))
  if (reversed) columns.reverse()
  return { tokens, prefix, columns, vector: encoded?.vector }
}

const dot = (x: Point, y: Point) => x[0] * y[0] + x[1] * y[1]

export function trainingSignal(table: WordTable) {
  const q = encodeText(training.query, table)
  const p = encodeText(training.positive, table)
  const n = encodeText(training.negative, table)
  const positive = dot(q.vector, p.vector)
  const negative = dot(q.vector, n.vector)
  const loss = Math.max(0, margin - positive + negative)

  // The same table is used in all three encodings. Each occurrence contributes
  // to the gradient of its row in that shared table. Choose zero at the hinge.
  const gradient = table.map((_, word): Point => {
    const derivative = (axis: 0 | 1) =>
      loss === 0
        ? 0
        : q.shares[word] * (n.vector[axis] - p.vector[axis]) +
          (n.shares[word] - p.shares[word]) * q.vector[axis]
    return [derivative(0), derivative(1)]
  })
  return { q, p, n, positive, negative, loss, gradient }
}

export function traceEncoder(choice: number, startTable: WordTable = initialTable) {
  const before = trainingSignal(startTable)
  const trained: WordTable = startTable.map((w, i) => [
    w[0] - rate * before.gradient[i][0],
    w[1] - rate * before.gradient[i][1],
  ])
  const queryVersion = choice === 0 ? 0 : 1
  const indexVersion = choice === 2 ? 1 : 0
  const queryTable = queryVersion ? trained : startTable
  const indexTable = indexVersion ? trained : startTable
  const query = encodeText(training.query, queryTable)
  const stored = documents.map((text, index) => {
    const encoding = encodeText(text, indexTable)
    return {
      id: 'D' + (index + 1),
      text,
      ...encoding,
      score: dot(query.vector, encoding.vector),
    }
  })
  const ranked = [...stored].sort((a, b) => b.score - a.score)
  return {
    before,
    trained,
    after: trainingSignal(queryTable),
    queryVersion,
    indexVersion,
    query,
    stored,
    ranked,
  }
}

const p = (en: string, zh: string): Pair => [en, zh]
const f = (n: number) => String(Number(n.toFixed(3)))
const list = (v: readonly number[]) => '[' + v.map(f).join(', ') + ']'
const row = (label: Pair, value: string) => ({ label, value })

export const initializationQuestion = {
  id: 'encoder-initialization',
  fromFrame: 0,
  ask: p(
    'If the word counts stay the same, could rich start at different coordinates?',
    'rich 的计数保持不变，它能从另一对坐标开始吗？',
  ),
  apply() {
    const query = encodeText(training.query, initialTable)
    return p(
      'Back in the coffee example, the author set the starting row for rich to ' + list(query.vector) + '. The counts ' + list(query.counts) + ' select that row. Training can now change its two entries.',
      '回到咖啡示例，作者给 rich 填的起点是 ' + list(query.vector) + '。计数 ' + list(query.counts) + ' 选中这一行。接下来训练可以调整其中的两个数。',
    )
  },
}

export const encoderNode: PaperNode = {
  view: { figure: () => import('./EncoderFigure').then(m => m.EncoderFigure) },
  id: 'encoder-to-index',
  section: 'Vector search · Encoder',
  title: p(
    'Where do the document vectors in a search index come from?',
    '向量索引里存的文档向量是怎么来的？',
  ),
  intro: p(
    'Follow a coffee-tag query from labeled examples to stored numbers. One trainable table encodes both queries and documents. You can inspect each of its six parameters.',
    '从一条带标注的咖啡标签查询出发，一直追到数据库实际存入的数。同一张可训练的表既负责查询也负责文档，一共只有六个参数。',
  ),
  control: p('Encoder and index versions', '编码器与索引的版本'),
  options: [
    p('Initial encoder + original index', '初始编码器 + 原索引'),
    p('Trained encoder + original index', '训练后编码器 + 原索引'),
    p('Trained encoder + rebuilt index', '训练后编码器 + 重建索引'),
  ],
  needs: [
    {
      id: 'lookup', fromFrame: 0,
      ask: p('How do the three counts for “rich” select its two coordinates?',
        '训练样本 rich 的三个计数，怎样选出表里的两个数？'),
      apply() {
        const q = encodeText(training.query, initialTable)
        return p(
          'Back in the original vocabulary [rich, cocoa, berry], “rich” has counts ' + list(q.counts) + '. Only the coordinate pair for rich contributes. The initial table gives it ' + list(q.vector) + '.',
          '回到原来的词表 [rich, cocoa, berry]，rich 的计数是 ' + list(q.counts) + '。只有 rich 对应的那对坐标参与计算，从初始表中读出 ' + list(q.vector) + '。',
        )
      },
    },
    initializationQuestion,
    {
      id: 'vec-embed-learn',
      ask: p(
        'How can a positive and a negative example tell a coordinate which way to move?',
        '给一正一负两个样本，怎样判断坐标该往哪边移动？',
      ),
      apply(i) {
        const r = traceEncoder(i)
        return p(
          'For rich, the derivative is the negative word row minus the positive row: ' +
            list(r.before.gradient[0]) +
            '. ' +
            (i
              ? 'Taking one step subtracts half of it, changing rich from [1, 0] to ' +
                list(r.query.vector) +
                '.'
              : 'Zero steps leave the query at [1, 0].'),
          'rich 的梯度是负例词行减正例词行，等于 ' +
            list(r.before.gradient[0]) +
            '。' +
            (i
              ? '迈出一步，减去该梯度的一半，rich 从 [1, 0] 变为 ' + list(r.query.vector) + '。'
              : '这里走了零步，查询仍是 [1, 0]。'),
        )
      },
    },
    {
      id: 'vec-doc-pooling',
      ask: p(
        'How can a document that was absent from the training triple receive one vector?',
        '没有参加这组三元训练的文档，怎样也能得到一个向量？',
      ),
      apply(i) {
        const r = traceEncoder(i)
        const held = r.ranked.find((d) => d.text === 'cocoa berry')!
        return p(
          '“cocoa berry” gives both words a share of 1/2. Looking them up in index table v' +
            r.indexVersion +
            ' and averaging gives ' +
            list(held.vector) +
            '.',
          'cocoa berry 的两个词各占 1/2。用索引表 v' +
            r.indexVersion +
            ' 查出对应两行并取平均，得到 ' +
            list(held.vector) +
            '。',
        )
      },
    },
    {
      id: 'dot',
      ask: p(
        'How do two stored coordinates turn into one retrieval score?',
        '两组坐标怎样变成一个检索分数？',
      ),
      apply(i) {
        const r = traceEncoder(i),
          first = r.ranked[0]
        return p(
          'The query is ' +
            list(r.query.vector) +
            '. For “' +
            first.text +
            '”, multiply matching coordinates by ' +
            list(first.vector) +
            ' and add. Its score is ' +
            f(first.score) +
            '.',
          '查询为 ' +
            list(r.query.vector) +
            '。和 ' +
            first.text +
            ' 的坐标 ' +
            list(first.vector) +
            ' 对应相乘再相加，得到 ' +
            f(first.score) +
            ' 分。',
        )
      },
    },
  ],
  run(i) {
    const r = traceEncoder(i)
    const t = r.before
    const top = r.ranked[0]
    const table = r.indexVersion ? r.trained : initialTable
    const label = (text: string) => p(text, text)
    return {
      frames: [
        {
          title: p('Why does “rich” give [1, 0, 0]?', '为什么 rich 写成 [1, 0, 0]？'),
          detail: p(
            'For this example we chose three coffee tags and gave each one a slot. In the original order we count rich first, cocoa second and berry third. In the text “rich” those counts are one, zero and zero.',
            '这个例子只选了三个咖啡标签，每个词占一格。原来的顺序是先数 rich，再数 cocoa，最后数 berry。输入只有 rich：它出现 1 次，另外两个词各出现 0 次。',
          ),
          rows: [{
            label: p('Training example used in the next frame', '下一帧使用的训练样本'),
            value: 'Query “rich” · a person marked “cocoa” relevant and “berry” less relevant.',
            valueZh: '查询 rich；人工把 cocoa 标为相关，把 berry 标为较不相关。',
          }],
        },
        {
          title: p('Score the triple before learning', '先算训练前的三个文本'),
          detail: p(
            'Similarity here is the dot product. We want the positive score to exceed the negative score by at least 0.5. A hinge loss measures the shortfall, and becomes zero as soon as the requested margin is met.',
            '这里用点积衡量相似性。训练目标是让正例得分至少比负例高 0.5。铰链损失量出距离这个要求还差多少，满足间隔后损失就变为零。',
          ),
          rows: [
            row(
              p('Query · positive', '查询 · 正例'),
              list(t.q.vector) + ' · ' + list(t.p.vector) + ' = ' + f(t.positive),
            ),
            row(
              p('Query · negative', '查询 · 负例'),
              list(t.q.vector) + ' · ' + list(t.n.vector) + ' = ' + f(t.negative),
            ),
            row(
              p('Loss before training', '训练前损失'),
              'max(0, 0.5 − ' + f(t.positive) + ' + ' + f(t.negative) + ') = ' + f(t.loss),
            ),
          ],
        },
        {
          title: p('Update the six entries of one shared table', '更新同一张表里的六个参数'),
          detail: p(
            'While the margin is unmet, the query gradient is n − p, the positive gradient is −q, and the negative gradient is q. All three are computed from v0, then each row subtracts 0.5 times its gradient. Compare the candidate v1 with the version selected above.',
            '间隔还没满足时，查询行的梯度是 n − p，正例行是 −q，负例行是 q。先用旧表 v0 同时算出三个梯度，再让每行减去 0.5 倍的本行梯度。对照算出的新表 v1 与上方实际选用的版本。',
          ),
          rows: [
            ...encoderVocabulary.map((word, j) =>
              row(
                label(word + ' · v0 → v1'),
                list(initialTable[j]) +
                  ' − 0.5 × ' +
                  list(t.gradient[j]) +
                  ' = ' +
                  list(r.trained[j]),
              ),
            ),
            row(
              p(
                'Selected encoder · positive / negative / loss',
                '所选编码器 · 正例分 / 负例分 / 损失',
              ),
              'v' +
                r.queryVersion +
                ' · ' +
                [r.after.positive, r.after.negative, r.after.loss].map(f).join(' / '),
            ),
          ],
        },
        {
          title: p('Freeze the encoder and store document vectors', '冻结编码器，把文档向量入库'),
          detail: p(
            'Store each document ID with its vector from the index version. The held-out text “cocoa berry” appeared in no training triple. Its counts [0, 1, 1] give shares [0, 0.5, 0.5]. No additional training is needed to encode it.',
            '给每个文档编号，把该版本编码器算出的向量与编号一起存下。未参与这组三元训练的文本 cocoa berry 计数为 [0, 1, 1]，份额为 [0, 0.5, 0.5]。编码这篇新文档时无需再训练。',
          ),
          rows: [
            ...r.stored.map((doc) =>
              row(
                label(doc.id + ' · ' + doc.text + ' · v' + r.indexVersion),
                doc.tokens.length === 1
                  ? list(doc.vector)
                  : '(' +
                      doc.tokens.map((word) => list(table[encoderVocabulary.indexOf(word)])).join(' + ') +
                      ') ÷ ' +
                      doc.tokens.length +
                      ' = ' +
                      list(doc.vector),
              ),
            ),
            row(
              p('New query · selected encoder', '新查询 · 所选编码器'),
              'rich · v' + r.queryVersion + ' → ' + list(r.query.vector),
            ),
          ],
        },
        {
          title: p(
            'Search the stored rows and inspect the ranking',
            '对已存向量做检索，检查实际排名',
          ),
          detail:
            i === 1
              ? p(
                  'These rows still come from v0, while the query comes from v1. The training loss of the new encoder is zero, yet the stale index still returns the negative document first. Re-encode stored texts with v1 and rerun.',
                  '这些文档仍来自 v0，查询却来自 v1。新编码器的训练损失已经为零，旧索引依然把负例排第一。切换到重建索引，用 v1 重新编码已存文本再比较。',
                )
              : i === 2
                ? p(
                    'Both sides now use the trained v1. The positive beats the negative by 0.5 and the held-out mixture lies between them. This exact scan isolates encoding and ranking. The single label only tests this tiny vocabulary and query.',
                    '查询和文档都使用训练后的 v1。正例比负例高 0.5，未参与训练的混合文本排在两者之间。本例精确扫描以便单看编码与排名；这一条标注只检验这个小词表和查询。',
                  )
                : p(
                    'Every dot product uses v0. The negative document currently wins. Switch to one training update, then compare searching the original index and rebuilding it.',
                    '每个点积都使用 v0，此时负例排第一。切换到训练一步，再比较沿用旧索引和重建索引的结果。',
                  ),
          rows: r.ranked.map((doc, j) =>
            row(
              label(j + 1 + ' · ' + doc.text),
              list(r.query.vector) + ' · ' + list(doc.vector) + ' = ' + f(doc.score),
            ),
          ),
        },
      ],
      question: p(
        'With your selected query and index versions, which document ranks first and with what score?',
        '按当前查询与索引版本，排第一的是哪个文档，得分多少？',
      ),
      answers: [label('berry · 0.5'), label('cocoa berry · 0.375'), label('cocoa · 0.625')],
      correct: i === 2 ? 2 : 0,
      reason: p(
        'Query v' +
          r.queryVersion +
          ' reads index v' +
          r.indexVersion +
          '. The largest actual dot product is ' +
          list(r.query.vector) +
          ' · ' +
          list(top.vector) +
          ' = ' +
          f(top.score) +
          ' for “' +
          top.text +
          '”.',
        '查询 v' +
          r.queryVersion +
          ' 读取索引 v' +
          r.indexVersion +
          '。最大的实际点积来自 ' +
          top.text +
          '，即 ' +
          list(r.query.vector) +
          ' · ' +
          list(top.vector) +
          ' = ' +
          f(top.score) +
          '。',
      ),
    }
  },
}
