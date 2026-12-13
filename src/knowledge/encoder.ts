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
    rate,
    margin,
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
    "A customer asks for a rich coffee. The café should suggest cocoa before berry. Can we teach it that one preference, then use it to find a new blend? Try leaving yesterday’s labels on the shelves after the shop changes its scoring rule.",
    "客人说想喝浓郁的咖啡（rich）。店员知道他更想要可可（cocoa），其次才是莓果（berry）。能不能让电脑记住这次选择，再给一款新拼配打分？试试改了打分规则，货架却还贴着昨天的标签，会发生什么。",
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
            "Each word gets a card with two numbers. We picked the numbers by hand so you can check the math. Count rich, cocoa and berry in that order. One rich and none of the others gives [1, 0, 0]. That tells us to read the rich card.",
            "给三个词各做一张卡，卡上的两个数先由人填，方便心算。按 rich、cocoa、berry 的顺序数词。只说一次 rich，就记成 [1, 0, 0]，意思是拿第一张卡。",
          ),
          rows: [{
            label: p('Training example used in the next frame', '下一帧使用的训练样本'),
            value: 'Query “rich” · a person marked “cocoa” relevant and “berry” less relevant.',
            valueZh: '查询 rich；人工把 cocoa 标为相关，把 berry 标为较不相关。',
          }],
        },
        {
          title: p('How far is cocoa from the lead?', '可可离目标还差几分？'),
          detail: p(
            "Multiply the matching numbers on two cards, then add. That score is a dot product. Cocoa trails by 0.5. We chose a rule that it should lead by 0.5. Catching up costs 0.5 and taking the lead costs another 0.5. The shortfall is 1. Once we reach the goal, the shortfall stays at zero.",
            "两张卡上对应的数相乘，再相加，就是这里的得分（点积）。可可现在落后 0.5 分。我们约好让它领先 0.5 分。追平要补 0.5 分，再领先还要补 0.5 分，总共差 1 分。这个缺口叫损失。达到要求后，缺口就按 0 算。",
          ),
          rows: [
            row(
              p('Cocoa · preferred', '可可 · 想要的（正例）'),
              list(t.q.vector) + ' · ' + list(t.p.vector) + ' = ' + f(t.positive),
            ),
            row(
              p('Berry · less preferred', '莓果 · 排在后面（负例）'),
              list(t.q.vector) + ' · ' + list(t.n.vector) + ' = ' + f(t.negative),
            ),
            row(
              p('Cocoa needs to reach', '可可至少要得几分'),
              f(t.negative) + ' + ' + f(margin) + ' = ' + f(t.negative + margin),
            ),
            row(
              p('Shortfall · hinge loss', '训练前的缺口 · 铰链损失'),
              'max(0, 0.5 − ' + f(t.positive) + ' + ' + f(t.negative) + ') = ' + f(t.loss),
            ),
          ],
        },
        {
          title: p('Teach the three cards one preference', '把这次选择记到三张卡上'),
          detail: p(
            "To help cocoa win, nudge its card toward the query and berry’s card the other way. The query shifts toward cocoa and away from berry too. Each row below subtracts half of its uphill direction (the gradient). Work from the old cards, v0. The map previews v1 here. Your version setting controls the next search.",
            "让可可的得分升上去，莓果的降下来，查询卡也一起调整。每行都用旧卡 v0 算出让损失上升的方向，叫梯度。往反方向走半步，就得到新卡 v1。这张图先预演 v1。上方的版本选项决定后面实际用哪张表搜索。",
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
          title: p('Give each blend a shelf label', '把各杯的数字贴上货架'),
          detail: p(
            "The shop now has a blend tagged “cocoa berry”. We never trained on that pair. Read both cards, average their numbers and save the result under the blend’s ID. These saved pairs form our tiny search index.",
            "新拼配写着 cocoa berry，训练时从没见过这个组合。各取一张卡，把两对数求平均，和这杯的编号一起存下。这样存好的一排数字，就是这里用来检索的索引。",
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
            'Who gets recommended first?',
            '最后会先推荐哪一杯？',
          ),
          detail:
            i === 1
              ? p(
                  'The query uses new cards but the shelves still have old labels. Berry wins even though training reached its goal. Choose the rebuilt index above to replace the labels.',
                  '查询用新卡，货架却贴着旧标签。训练达标了，找出来的第一杯还是莓果。上方选择“重建索引”，把货架上的标签一起换掉试试。',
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
