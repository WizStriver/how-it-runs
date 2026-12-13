// @Author: XieBaoBin

import { defineLessonQuestions } from './lesson-questions'
import type { ConceptNode, Frame, Heatmap, Pair } from './model'
import {
  coffeeRecords,
  flavorConcepts,
  presetQueries,
  type FlavorConcept,
} from '../lessons/vector/lessonCopy'
import {
  buildExperiment,
  defaultBudget,
  minBudget,
  maxBudget,
  tokenize,
} from '../lessons/vector/lessonData'
import type { Experiment, Point, Ranked, Sample, Scene } from '../lessons/vector/scene'
import type { LiveQuestion, ReturnCheck } from './types'

const p = (en: string, zh: string): Pair => [en, zh]
const fmt = (x: number, digits = 2): string => {
  const rounded = Number(x.toFixed(digits))
  return Object.is(rounded, -0) ? '0' : String(rounded)
}
const clamp01 = (x: number): number => Math.max(0, Math.min(1, x))
const clampChoice = (choice: number, length: number): number => {
  if (!Number.isFinite(choice)) return 0
  return Math.max(0, Math.min(length - 1, Math.round(choice)))
}
const fmtPoint = (pt: Point, digits = 2): string => `[${fmt(pt[0], digits)}, ${fmt(pt[1], digits)}]`

const coffeeById = new Map(coffeeRecords.map((r) => [r.id, r]))
const conceptByPoint = new Map<string, FlavorConcept>(
  flavorConcepts.map((c) => [`${c.point[0]},${c.point[1]}`, c]),
)

function docPointFromCopy(id: string): Point {
  const rec = coffeeById.get(id)!
  const terms = tokenize(rec.en.text, 'en')
  return [
    terms.reduce((s, t) => s + t.point[0], 0) / terms.length,
    terms.reduce((s, t) => s + t.point[1], 0) / terms.length,
  ]
}

const COFFEE_VECTORS: readonly { id: string; en: string; zh: string; point: Point }[] =
  coffeeRecords.map((r) => ({
    id: r.id,
    en: r.en.name,
    zh: r['zh-CN'].name,
    point: docPointFromCopy(r.id),
  }))

function recordName(id: string, locale: 'en' | 'zh'): string {
  const rec = coffeeById.get(id)
  if (!rec) return id
  return locale === 'en' ? rec.en.name : rec['zh-CN'].name
}

function missedNeighbors(ids: string[]) {
  return {
    value: ids.length ? ids.map(id => recordName(id, 'en')).join(', ') : '0',
    valueZh: ids.length ? ids.map(id => recordName(id, 'zh')).join('、') : '0',
  }
}

function flavorLabelFromPoint(pt: Point, locale: 'en' | 'zh', fallback: string): string {
  const found = conceptByPoint.get(`${pt[0]},${pt[1]}`)
  if (!found) return fallback
  return locale === 'en' ? found.labels.en : found.labels['zh-CN']
}

function dist(a: Point, b: Point): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1])
}

function dot2(a: Point, b: Point): number {
  return a[0] * b[0] + a[1] * b[1]
}

function norm2(a: Point): number {
  return Math.hypot(a[0], a[1])
}

function cosine2(a: Point, b: Point): number {
  const denom = norm2(a) * norm2(b)
  return denom === 0 ? 0 : dot2(a, b) / denom
}

function rankCoffeeByEuclidean(q: Point) {
  return [...COFFEE_VECTORS]
    .map((c) => ({ ...c, distance: dist(q, c.point) }))
    .sort((a, b) => a.distance - b.distance || a.id.localeCompare(b.id))
}

// ---------------------------------------------------------------------------
// 1. vec-vocab: Tokenizer, repeated weights & OOV / negation blind spots
// ---------------------------------------------------------------------------

export const VOCAB_CASES = [
  {
    en: 'citrus, berry, floral',
    zh: '柑橘、莓果、花香',
    rawCount: 3,
  },
  {
    en: 'citrus, citrus, floral',
    zh: '柑橘、柑橘、花香',
    rawCount: 3,
  },
  {
    en: 'iced sweet citrus, no smoky',
    zh: '冰镇清甜柑橘，不要烟熏',
    rawCount: 5,
  },
] as const

export function computeVecVocab(choice: number) {
  const idx = clampChoice(choice, VOCAB_CASES.length)
  const item = VOCAB_CASES[idx]
  const enTerms = tokenize(item.en, 'en')
  const zhTerms = tokenize(item.zh, 'zh-CN')
  const exp = buildExperiment(item.en, defaultBudget, 'en')
  const topBean = exp.exact[0]
  return {
    idx,
    item,
    matchedCount: enTerms.length,
    skippedCount: item.rawCount - enTerms.length,
    enWords: enTerms.map((t) => t.word),
    zhWords: zhTerms.map((t) => t.word),
    point: exp.queryPoint,
    nearestPoint: exp.docs.find(d => d.id === topBean.id)!.point,
    topBeanId: topBean.id,
    topBeanDist: topBean.distance,
  }
}

// ---------------------------------------------------------------------------
// 2. vec-distance: Euclidean vs Cosine vs Dot product on coffee records
// ---------------------------------------------------------------------------

const DISTANCE_QUERY: Point = [4.5, 0.75]
const DISTANCE_CANDIDATE_IDS = ['G', 'B', 'C'] as const // Floral Light, Citrus Drip, Dark Espresso

export function computeVecDistance(metricChoice: number) {
  const idx = clampChoice(metricChoice, 3) // 0: Euclidean, 1: Cosine, 2: Dot
  const candidates = DISTANCE_CANDIDATE_IDS.map((id) => {
    const rec = COFFEE_VECTORS.find((c) => c.id === id)!
    const euclidean = dist(DISTANCE_QUERY, rec.point)
    const cosine = cosine2(DISTANCE_QUERY, rec.point)
    const dotVal = dot2(DISTANCE_QUERY, rec.point)
    const length = norm2(rec.point)
    return { ...rec, euclidean, cosine, dotVal, length }
  })
  const scores = candidates.map((c) =>
    idx === 0 ? -c.euclidean : idx === 1 ? c.cosine : c.dotVal,
  )
  const winnerIdx = scores.indexOf(Math.max(...scores))
  return {
    idx,
    query: DISTANCE_QUERY,
    candidates,
    winner: candidates[winnerIdx],
    winnerIdx,
  }
}

// ---------------------------------------------------------------------------
// 3. vec-embed-learn: 1-step 2D contrastive pair update (toy illustration)
// ---------------------------------------------------------------------------

export const EMBED_ANCHOR_START: Point = [6.0, 4.0]

export function computeVecEmbedLearn(choice: number) {
  const idx = clampChoice(choice, 3) // 0: pull B + push C, 1: pull B only, 2: pull C only
  const beanB = COFFEE_VECTORS.find((c) => c.id === 'B')! // Citrus Drip [8, 1.5]
  const beanC = COFFEE_VECTORS.find((c) => c.id === 'C')! // Dark Espresso [0.5, 9.5]
  const lr = 0.25
  const distB0 = dist(EMBED_ANCHOR_START, beanB.point)
  const distC0 = dist(EMBED_ANCHOR_START, beanC.point)

  const grad: Point =
    idx === 0
      ? [
          (EMBED_ANCHOR_START[0] - beanB.point[0]) - 0.2 * (EMBED_ANCHOR_START[0] - beanC.point[0]),
          (EMBED_ANCHOR_START[1] - beanB.point[1]) - 0.2 * (EMBED_ANCHOR_START[1] - beanC.point[1]),
        ]
      : idx === 1
        ? [EMBED_ANCHOR_START[0] - beanB.point[0], EMBED_ANCHOR_START[1] - beanB.point[1]]
        : [EMBED_ANCHOR_START[0] - beanC.point[0], EMBED_ANCHOR_START[1] - beanC.point[1]]

  const updated: Point = [
    EMBED_ANCHOR_START[0] - lr * grad[0],
    EMBED_ANCHOR_START[1] - lr * grad[1],
  ]
  const distB1 = dist(updated, beanB.point)
  const distC1 = dist(updated, beanC.point)
  const pulledId = idx === 2 ? 'C' : 'B'
  return {
    idx,
    lr,
    start: EMBED_ANCHOR_START,
    beanB,
    beanC,
    grad,
    updated,
    distB0,
    distB1,
    distC0,
    distC1,
    pulledId,
  }
}

// ---------------------------------------------------------------------------
// 4. vec-same-encoder: Why query & records must share the same encoder space
// ---------------------------------------------------------------------------

export function computeVecSameEncoder(choice: number) {
  const idx = clampChoice(choice, 3) // 0: matched [8.67, 2], 1: swapped [2, 8.67], 2: scaled [4.33, 1]
  const baseExp = buildExperiment(presetQueries.en[0], defaultBudget, 'en')
  const baseQuery = baseExp.queryPoint // [8.67, 2]
  const usedQuery: Point =
    idx === 0
      ? baseQuery
      : idx === 1
        ? [baseQuery[1], baseQuery[0]]
        : [baseQuery[0] * 0.5, baseQuery[1] * 0.5]
  const ranked = rankCoffeeByEuclidean(usedQuery)
  const top3 = ranked.slice(0, 3)
  const exactIds = new Set(baseExp.exact.map((e) => e.id))
  const overlap = top3.filter((c) => exactIds.has(c.id)).length
  return {
    idx,
    baseQuery,
    usedQuery,
    baselineTop3: baseExp.exact.map((e) => e.id),
    top1: top3[0],
    top3,
    overlap,
  }
}

// ---------------------------------------------------------------------------
// 5. vec-doc-pooling (#673): Tokens -> fixed doc vector (masking, pooling rule, context)
// ---------------------------------------------------------------------------

export function computeVecDocPooling(choice: number) {
  const idx = clampChoice(choice, 3)
  // 4-slot sequence -> fixed 2D document vector
  // 0: "citrus floral [PAD] [PAD]" mask ON -> [8, 1.5]
  // 1: "citrus floral [PAD] [PAD]" mask OFF bug -> divides by 4 -> [4, 0.75]
  // 2: "not citrus [PAD] [PAD]" contextualized toy vectors + mask ON -> [3, 6]
  const slots =
    idx === 2
      ? [
          { tok: p('not', '不要'), vec: [2.5, 6.5] as Point, masked: false },
          { tok: p('citrus', '柑橘'), vec: [3.5, 5.5] as Point, masked: false },
          { tok: p('[PAD]', '填充位 [PAD]'), vec: [0, 0] as Point, masked: true },
          { tok: p('[PAD]', '填充位 [PAD]'), vec: [0, 0] as Point, masked: true },
        ]
      : [
          { tok: p('citrus', '柑橘'), vec: [9, 2] as Point, masked: false },
          { tok: p('floral', '花香'), vec: [7, 1] as Point, masked: false },
          { tok: p('[PAD]', '填充位 [PAD]'), vec: [0, 0] as Point, masked: true },
          { tok: p('[PAD]', '填充位 [PAD]'), vec: [0, 0] as Point, masked: true },
        ]
  const applyMask = idx !== 1
  const divisor = applyMask ? 2 : 4
  const poolWeights: (number | null)[] = slots.map((s) =>
    applyMask ? (s.masked ? null : 1 / 2) : 1 / 4,
  )
  const sumVec: Point = [
    slots.reduce((a, s) => a + (applyMask && s.masked ? 0 : s.vec[0]), 0),
    slots.reduce((a, s) => a + (applyMask && s.masked ? 0 : s.vec[1]), 0),
  ]
  const docVec: Point = [sumVec[0] / divisor, sumVec[1] / divisor]
  const nearest = rankCoffeeByEuclidean(docVec)[0]
  return {
    idx,
    slots,
    applyMask,
    divisor,
    poolWeights,
    sumVec,
    docVec,
    nearest,
  }
}

// ---------------------------------------------------------------------------
// 6. vec-exact-vs-graph: O(N) scan vs greedy best-first on real coffee presets
// ---------------------------------------------------------------------------

export function computeVecExactVsGraph(choice: number) {
  const idx = clampChoice(choice, 3)
  const exp = buildExperiment(presetQueries.en[idx], defaultBudget, 'en')
  const matches = exp.approx.filter((a) => exp.exact.some((e) => e.id === a.id)).length
  const stopScene = exp.frames[exp.frames.length - 2]
  const compareScene = exp.frames[exp.frames.length - 1]
  const missed = compareScene.missed ?? []
  return {
    idx,
    query: exp.queryPoint,
    docs: exp.docs,
    enQuery: presetQueries.en[idx],
    zhQuery: presetQueries['zh-CN'][idx],
    totalDocs: exp.docs.length,
    budget: exp.visits,
    saved: exp.docs.length - exp.visits,
    matches,
    exactTop3: exp.exact,
    approxTop3: exp.approx,
    missed,
    visits: stopScene.visited,
    nextEdge: stopScene.nextEdge,
  }
}

// ---------------------------------------------------------------------------
// 7. vec-ann-recall: Budget vs Recall@3 & witness edge on presetQueries[0]
// ---------------------------------------------------------------------------

export const ANN_BUDGET_LEVELS = [5, defaultBudget, maxBudget] as const

export function computeVecAnnRecall(choice: number) {
  const idx = clampChoice(choice, ANN_BUDGET_LEVELS.length)
  const budget = ANN_BUDGET_LEVELS[idx]
  const exp = buildExperiment(presetQueries.en[0], budget, 'en')
  const matches = exp.approx.filter((a) => exp.exact.some((e) => e.id === a.id)).length
  const stopScene = exp.frames[exp.frames.length - 2]
  const missed = exp.frames[exp.frames.length - 1].missed ?? []
  return {
    idx,
    budget,
    query: exp.queryPoint,
    docs: exp.docs,
    totalDocs: exp.docs.length,
    saved: exp.docs.length - exp.visits,
    matches,
    recall: matches / 3,
    exactTop3: exp.exact,
    approxTop3: exp.approx,
    missed,
    visits: stopScene.visited,
    nextEdge: stopScene.nextEdge,
  }
}

// ---------------------------------------------------------------------------
// Exported ConceptNode[] definitions (`vec-*`, strictly acyclic DAG)
// ---------------------------------------------------------------------------

const vecVocabNode: ConceptNode = {
  id: 'vec-vocab',
  view: { figure: () => import('./VectorFigures').then(m => m.Words) },
  title: p('Which words actually contribute to the query vector?', '哪些词真正参与了查询向量的计算？'),
  section: 'Vector · §1',
  intro: p(
    "Tell a café “no smoky coffee”. What if its list has “smoky” but no word for “no”? Try each order below. Only the words on this tiny list get a vote.",
    "告诉店员“不要烟熏”，可他的记事本上只有“烟熏”，没有“不要”。他会给你什么？换三张点单纸试试，只有表里的 12 个词能投票。",
  ),
  control: p('Query text', '测试查询句'),
  options: [
    p('citrus, berry, floral (3 distinct)', '柑橘、莓果、花香（3 个不同词）'),
    p('citrus, citrus, floral (repeated citrus)', '柑橘、柑橘、花香（重复“柑橘”）'),
    p('iced sweet citrus, no smoky (watch “no”)', '冰镇清甜柑橘，不要烟熏（含未收录词与“不要”）'),
  ],
  run(choice): ReturnType<ConceptNode['run']> {
    const r = computeVecVocab(choice)
    const c0 = computeVecVocab(0)
    const c1 = computeVecVocab(1)
    const c2 = computeVecVocab(2)
    return {
      frames: [
        {
          title: p('1 · Which words does the café hear?', '1 · 店员听到了哪些词？'),
          detail:
            r.skippedCount > 0
              ? p(
                  `Words outside the table ("iced", "sweet", "no") are skipped silently—leaving "${r.enWords.join('", "')}" treated positively!`,
                  `不在词表里的词（"冰镇"、"清甜"、"不要"）全被忽略，系统只剩下 ["${r.zhWords.join('", "')}"]！`,
                )
              : p(
                  `The café knows all ${r.matchedCount} words. Each mention counts, so a word said twice gets two votes.`,
                  `这 ${r.matchedCount} 个词都在表里。每说一次就投一票，同一个词说两次就有两票。`,
                ),
          rows: [
            { label: p('Matched / skipped', '命中词数 / 跳过词数'), value: `${r.matchedCount} / ${r.skippedCount}`, magnitude: clamp01(r.matchedCount / 3) },
            { label: p('Tokens kept', '参与计算的词'), value: r.enWords.join(' · '), valueZh: r.zhWords.join(' · '), magnitude: 1 },
          ],
        },
        {
          title: p('2 · Mark the average and find its closest cup', '2 · 标出平均位置，找离它最近的一杯'),
          detail: p(
            `Averaging matched vectors yields ${fmtPoint(r.point)}, pulling top rank to ${recordName(r.topBeanId, 'en')} (dist ${fmt(r.topBeanDist)}).`,
            `将命中坐标求均值得到 ${fmtPoint(r.point)}，此时精确扫描第一名落在「${recordName(r.topBeanId, 'zh')}」（距离 ${fmt(r.topBeanDist)}）。`,
          ),
          rows: [
            { label: p('Query vector', '查询均值坐标'), value: fmtPoint(r.point), magnitude: clamp01(r.point[0] / 10) },
            { label: p('Nearest coffee', '当前最近咖啡'), value: `${recordName(r.topBeanId, 'en')} (${fmt(r.topBeanDist)})`, valueZh: `${recordName(r.topBeanId, 'zh')}（${fmt(r.topBeanDist)}）`, magnitude: clamp01(1 - r.topBeanDist / 10) },
          ],
        },
      ],
      question: p(
        'What query vector comes out of the current flavor lookup and averaging?',
        '经过当前词表匹配与均值后，得到的查询向量坐标是多少？',
      ),
      answers: [
        p(`${fmtPoint(c0.point)} → ${recordName(c0.topBeanId, 'en')}`, `${fmtPoint(c0.point)} → ${recordName(c0.topBeanId, 'zh')}`),
        p(`${fmtPoint(c1.point)} → ${recordName(c1.topBeanId, 'en')}`, `${fmtPoint(c1.point)} → ${recordName(c1.topBeanId, 'zh')}`),
        p(`${fmtPoint(c2.point)} → ${recordName(c2.topBeanId, 'en')}`, `${fmtPoint(c2.point)} → ${recordName(c2.topBeanId, 'zh')}`),
      ],
      correct: r.idx,
      reason:
        r.skippedCount > 0
          ? p(
              `Matched [${r.enWords.join(', ')}] average to ${fmtPoint(r.point)}, placing ${recordName(r.topBeanId, 'en')} closest at distance ${fmt(r.topBeanDist)} while ${r.skippedCount} unmapped words including "no" were silently skipped.`,
              `命中 [${r.zhWords.join('、')}] 后求均值得到 ${fmtPoint(r.point)}，「${recordName(r.topBeanId, 'zh')}」最近（距离 ${fmt(r.topBeanDist)}）；另外有 ${r.skippedCount} 个词表外字词（含“不要”）被静默忽略。`,
            )
          : p(
              `Matched [${r.enWords.join(', ')}] (${r.matchedCount} / ${r.matchedCount} tokens in vocab, 0 skipped) average to ${fmtPoint(r.point)}, placing ${recordName(r.topBeanId, 'en')} closest at distance ${fmt(r.topBeanDist)}.`,
              `输入的 [${r.zhWords.join('、')}]（共 ${r.matchedCount} 个词全部命中、未跳过任何词）平均得到 ${fmtPoint(r.point)}，「${recordName(r.topBeanId, 'zh')}」最近（距离 ${fmt(r.topBeanDist)}）。`,
            ),
    }
  },
  needs: [
    {
      id: 'lookup',
      ask: p('How does an embedding table turn a token ID into a fixed row vector?', '查表怎样把词元编号换成嵌入表里对应的一行向量？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const r = computeVecVocab(parentChoice)
        return p(
          `Like E[id], the flavor table maps [${r.enWords.join(', ')}] to fixed 2D rows before averaging to ${fmtPoint(r.point)}.`,
          `就像嵌入查表 E[id]，本例先把 [${r.zhWords.join('、')}] 映射成固定二维坐标，再求均值得到 ${fmtPoint(r.point)}。`,
        )
      },
    },
    {
      id: 'vector',
      ask: p('Why must every matched word store coordinates in the exact same slot order?', '为什么每个命中词的坐标必须按同一顺序排成固定格位？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const r = computeVecVocab(parentChoice)
        return p(
          `Slot 0 always tracks Fruitiness and slot 1 Roast across all ${r.matchedCount} matched terms, so coordinate-wise averaging yields valid ${fmtPoint(r.point)}.`,
          `命中 [${r.zhWords.join('、')}]（共 ${r.matchedCount} 词）都遵守“第 0 格果香、第 1 格烘焙感”，按维相加除以 ${r.matchedCount} 才得到合法坐标 ${fmtPoint(r.point)}。`,
        )
      },
    },
  ],
}

const vecDistanceNode: ConceptNode = {
  id: 'vec-distance',
  view: { figure: () => import('./VectorFigures').then(m => m.Ruler) },
  title: p('Why can three similarity measures rank the same items differently?', '同一批文档，为什么换种度量就换了排名？'),
  section: 'Vector · §2',
  intro: p(
    "Lay three arrows on a map. Which tip is closest to yours? Which points the same way? Which reaches farthest along your direction? Keep all the arrows still and switch the rule.",
    "在地图上画三支箭。哪支的尖离你的箭尖最近？哪支跟你同方向？哪支沿你的方向伸得最远？让箭留在原地，只换判断规则。",
  ),
  control: p('Similarity metric', '度量方式'),
  options: [
    p('Euclidean distance (shortest gap wins)', '欧氏距离（直线距离越短越靠前）'),
    p('Cosine similarity (same direction wins)', '余弦相似度（只看夹角方向，忽略模长）'),
    p('Dot product (reach along your arrow)', '点积（方向与向量模长同时决定得分）'),
  ],
  run(choice): ReturnType<ConceptNode['run']> {
    const r = computeVecDistance(choice)
    const label = r.idx === 0 ? 'Euclidean distance' : r.idx === 1 ? 'Cosine' : 'Dot product'
    const labelZh = r.idx === 0 ? '欧氏距离' : r.idx === 1 ? '余弦相似度' : '点积得分'
    const gBean = r.candidates[0]
    const bBean = r.candidates[1]
    return {
      frames: [
        {
          title: p('1 · Trace the arrows from the same corner', '1 · 从同一个角落出发画箭头'),
          detail: p(
            `Start at [0, 0]. Your arrow ends at [4.5, 0.75]. Floral Light G points exactly the same way. Citrus Drip B points almost the same way but reaches farther. Their lengths are ${fmt(gBean.length)} and ${fmt(bBean.length)}.`,
            `从原点出发，你的箭头指向 [4.5, 0.75]。花香浅烘 G 和你方向完全一样，箭长约 ${fmt(gBean.length)}。柑橘手冲 B 的方向略偏一点，箭更长，约 ${fmt(bBean.length)}。`,
          ),
          rows: r.candidates.map((c) => ({
            label: p(`${c.en} ${fmtPoint(c.point)}`, `${c.zh} ${fmtPoint(c.point)}`),
            value: `length ${fmt(c.length)}`, valueZh: `箭长 ${fmt(c.length)}`,
            magnitude: clamp01(c.length / 10),
          })),
        },
        {
          title: p(`2 · Rank using ${label}`, `2 · 用「${labelZh}」比较三条记录`),
          detail:
            r.idx === 2
              ? p(
                  `Citrus Drip reaches farther in your direction. Multiply matching scores and add them. It earns 4.5 × 8 + 0.75 × 1.5 ≈ ${fmt(bBean.dotVal)} against ${fmt(gBean.dotVal)} for Floral Light.`,
                  `柑橘手冲沿你的方向伸得更远。对应的分数相乘再相加，得到 4.5 × 8 + 0.75 × 1.5 ≈ ${fmt(bBean.dotVal)}，超过花香浅烘的 ${fmt(gBean.dotVal)} 分。`,
                )
              : p(
                  r.idx === 0 ? `The shortest gap wins. G is only ${fmt(gBean.euclidean)} units away. The longer bars here mean closer cups.` : 'G points exactly the same way as Q, so its cosine is 1. B turns slightly away. Its extra length gives it no advantage here.',
                  r.idx === 0 ? `只比两个尖端相隔多远。G 只差约 ${fmt(gBean.euclidean)} 格，最近。下方的条越长代表越近。` : 'G 和 Q 同向，夹角为零，余弦是 1。B 略微偏了一点。只比方向时，箭再长也不会加分。',
                ),
          rows: r.candidates.map((c) => {
            const val = r.idx === 0 ? c.euclidean : r.idx === 1 ? c.cosine : c.dotVal
            const mag = r.idx === 0 ? clamp01(1 - c.euclidean / 12) : r.idx === 1 ? clamp01(c.cosine) : clamp01(c.dotVal / 40)
            return {
              label: p(c.en, c.zh),
              value: `${label} · ${fmt(val, r.idx === 1 ? 4 : 2)}`,
              valueZh: `${labelZh} · ${fmt(val, r.idx === 1 ? 4 : 2)}`,
              magnitude: mag,
            }
          }),
        },
      ],
      question: p(
        `Under ${label}, which coffee record ranks #1 for query [4.5, 0.75]?`,
        `在「${labelZh}」下，查询 [4.5, 0.75] 选出的第 1 名咖啡是谁？`,
      ),
      answers: r.candidates.map((c) => p(`${c.en} (${c.id})`, `${c.zh}（${c.id}）`)),
      correct: r.winnerIdx,
      reason: p(
        r.idx === 2
          ? `Dot product scores Citrus Drip (B) at ${fmt(bBean.dotVal)} vs Floral Light (G) ${fmt(gBean.dotVal)} because B is long enough to compensate for its slight tilt.`
          : `${r.winner.en} (${r.winner.id}) wins under ${label} (Euclidean ${fmt(r.winner.euclidean)}, Cosine ${fmt(r.winner.cosine, 4)}).`,
        r.idx === 2
          ? `点积中「${bBean.zh} (B)」得 ${fmt(bBean.dotVal)} 高于「${gBean.zh} (G)」的 ${fmt(gBean.dotVal)}，因为 B 多出的长度足以抵消方向上那一点偏差。`
          : `在「${labelZh}」下，「${r.winner.zh} (${r.winner.id})」综合最优（欧氏距 ${fmt(r.winner.euclidean)}、余弦 ${fmt(r.winner.cosine, 4)}）。`,
      ),
    }
  },
  needs: [
    {
      id: 'dot',
      ask: p('How does dot product multiply matching coordinates and add them into one score?', '点积怎样把对应坐标相乘后相加算出一个匹配分？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const r = computeVecDistance(parentChoice)
        const b = r.candidates[1]
        const g = r.candidates[0]
        const metricEn = ['Euclidean distance', 'Cosine similarity', 'Dot product'][r.idx]
        const metricZh = ['欧氏距离', '余弦相似度', '点积得分'][r.idx]
        const activeVal = r.idx === 0 ? fmt(g.euclidean) : r.idx === 1 ? fmt(g.cosine, 4) : fmt(b.dotVal)
        return p(
          `Raw dot product computes 4.5×8 + 0.75×1.5 = ${fmt(b.dotVal)} for B vs ${fmt(g.dotVal)} for G; under your active ${metricEn}, ${r.winner.en} wins at ${activeVal}.`,
          `原始点积算得 B=${fmt(b.dotVal)}、G=${fmt(g.dotVal)}；而在你当前选的「${metricZh}」下，第 1 名落在「${r.winner.zh}」（读数 ${activeVal}）。`,
        )
      },
    },
    {
      id: 'vector',
      ask: p('What do each coordinate slot and arrow length represent geometrically?', '向量里的各个格位和箭头长度在几何上各代表什么？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const r = computeVecDistance(parentChoice)
        const noteEn =
          r.idx === 0
            ? `Euclidean distance minimizes tip-to-tip gap (${fmt(r.winner.euclidean)})`
            : r.idx === 1
              ? `Cosine divides by vector length (${fmt(r.winner.cosine, 4)})`
              : `Unnormalized dot multiplies norm (${fmt(r.winner.length)}) directly into score (${fmt(r.winner.dotVal)})`
        const noteZh =
          r.idx === 0
            ? `欧氏距离只量终点直线跨度（${fmt(r.winner.euclidean)}）`
            : r.idx === 1
              ? `余弦除以各自模长，只看方向重合（${fmt(r.winner.cosine, 4)}）`
              : `未归一化点积直接把模长 ${fmt(r.winner.length)} 乘进总分（${fmt(r.winner.dotVal)}）`
        return p(
          `In our 2D coffee space, ${r.winner.en} at ${fmtPoint(r.winner.point)} wins #1 because ${noteEn}.`,
          `在二维咖啡空间里，「${r.winner.zh}」${fmtPoint(r.winner.point)} 排第 1，因为当前规则下${noteZh}。`,
        )
      },
    },
  ],
}

const vecEmbedLearnNode: ConceptNode = {
  id: 'vec-embed-learn',
  view: { figure: () => import('./VectorFigures').then(m => m.TastePin) },
  title: p('How can a positive and a negative example move a vector?', '一正一负两个样本怎样改变向量的坐标？'),
  section: 'Vector · §1b',
  intro: p(
    "Mark your taste with a pin. You picked one cup, so slide the pin a quarter of the way toward it. Try letting the disliked cup push the pin away too. Here only the pin moves. The database keeps the cups still.",
    "用图钉标出你的口味。你选中一杯，就让图钉往它那边挪四分之一。还可以让没选的那杯把图钉轻轻推开。这里模拟一次学习，只有图钉在动，库里的咖啡都不动。",
  ),
  control: p('Training pair signal (step η = 0.25)', '训练对目标（步长 η = 0.25）'),
  options: [
    p('Pull Citrus Drip (+) & push Dark Espresso (−)', '拉近柑橘手冲（正例），推远深焙浓缩（负例）'),
    p('Pull Citrus Drip (+) only', '只拉近柑橘手冲（仅正例）'),
    p('Pull Dark Espresso (+) only', '只拉近深焙浓缩（仅正例）'),
  ],
  run(choice): ReturnType<ConceptNode['run']> {
    const r = computeVecEmbedLearn(choice)
    const c0 = computeVecEmbedLearn(0)
    const c1 = computeVecEmbedLearn(1)
    const c2 = computeVecEmbedLearn(2)
    return {
      frames: [
        {
          title: p('1 · Put the pin at [6, 4]', '1 · 先把图钉放在 [6, 4]'),
          detail: p(
            `Anchor q starts at ${fmtPoint(r.start)}: distance ${fmt(r.distB0)} to Citrus Drip (B) and ${fmt(r.distC0)} to Dark Espresso (C).`,
            `起始向量位于 ${fmtPoint(r.start)}，离柑橘手冲 B=${fmt(r.distB0)}，离深焙浓缩 C=${fmt(r.distC0)}。`,
          ),
          rows: [
            { label: p('d(q, Citrus Drip B)', '距柑橘手冲 B'), value: fmt(r.distB0), magnitude: clamp01(r.distB0 / 10) },
            { label: p('d(q, Dark Espresso C)', '距深焙浓缩 C'), value: fmt(r.distC0), magnitude: clamp01(r.distC0 / 10) },
          ],
        },
        {
          title: p('2 · Slide the pin and measure again', '2 · 挪动图钉，再量一次'),
          detail: p(
            `Move a quarter of the way toward ${r.pulledId}.${r.idx === 0 ? ' Add a push away from C equal to 5% of the old gap.' : ''} The same move written as a training rule is old pin − 0.25 × gradient ${fmtPoint(r.grad)} ≈ ${fmtPoint(r.updated)}.`,
            `朝 ${r.pulledId} 走原来距离的四分之一。${r.idx === 0 ? '再背着 C 走它与原位置距离的 5%。' : ''}写成训练公式就是原坐标 − 0.25 × 梯度 ${fmtPoint(r.grad)} ≈ ${fmtPoint(r.updated)}。`,
          ),
          rows: [
            { label: p('New anchor q_new', '更新后坐标 q_new'), value: fmtPoint(r.updated), magnitude: clamp01(r.updated[0] / 10) },
            { label: p('d(q_new, B) before → after', '距 B：更新前 → 后'), value: `${fmt(r.distB0)} → ${fmt(r.distB1)}`, magnitude: clamp01(r.distB1 / 10) },
            { label: p('d(q_new, C) before → after', '距 C：更新前 → 后'), value: `${fmt(r.distC0)} → ${fmt(r.distC1)}`, magnitude: clamp01(r.distC1 / 10) },
          ],
        },
      ],
      question: p(
        'After this single training step, what is the updated anchor vector?',
        '经过这一步训练样本更新后，新锚点坐标变成了多少？',
      ),
      answers: [
        p(`${fmtPoint(c0.updated)} (closest to Citrus B: ${fmt(c0.distB1)})`, `${fmtPoint(c0.updated)}（离 B 缩到 ${fmt(c0.distB1)}）`),
        p(`${fmtPoint(c1.updated)} (closest to Citrus B: ${fmt(c1.distB1)})`, `${fmtPoint(c1.updated)}（离 B 缩到 ${fmt(c1.distB1)}）`),
        p(`${fmtPoint(c2.updated)} (pulled toward Espresso C: ${fmt(c2.distC1)})`, `${fmtPoint(c2.updated)}（转向接近 C：${fmt(c2.distC1)}）`),
      ],
      correct: r.idx,
      reason: p(
        `Moving the toy table entry by −0.25 × ${fmtPoint(r.grad)} shifts it to ${fmtPoint(r.updated)} (closer to ${recordName(r.pulledId, 'en')}), showing how a contrastive objective updates parameters before DB indexing stores inference vectors.`,
        `将玩具表项按当前目标减去 0.25 × ${fmtPoint(r.grad)} 后移到 ${fmtPoint(r.updated)}（更接近「${recordName(r.pulledId, 'zh')}」）；训练改的是参数/表项，入库阶段只写入推理后的向量。`,
      ),
    }
  },
  needs: [
    {
      id: 'gradient',
      ask: p('How does moving opposite the slope step a weight downhill?', '沿着斜率反方向迈步怎样让误差（损失）变小？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const r = computeVecEmbedLearn(parentChoice)
        return p(
          `Just like w − 0.1×slope reduces loss on a 1D parabola, subtracting 0.25×${fmtPoint(r.grad)} shifts q from ${fmtPoint(r.start)} to ${fmtPoint(r.updated)} toward ${recordName(r.pulledId, 'en')}.`,
          `正如单参数损失用“当前值减去 0.1×斜率”往低处走，这里用 ${fmtPoint(r.start)} 减去 0.25×${fmtPoint(r.grad)} 移到 ${fmtPoint(r.updated)}，朝「${recordName(r.pulledId, 'zh')}」靠近。`,
        )
      },
    },
    {
      id: 'vec-distance',
      ask: p('How is distance measured before and after updating the vector?', '更新前后怎样计算锚点与咖啡向量之间的距离？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const r = computeVecEmbedLearn(parentChoice)
        return p(
          `Euclidean distance tracks the shift cleanly: d(q, Citrus Drip B) moved ${fmt(r.distB0)} → ${fmt(r.distB1)} while d(q, Dark Espresso C) moved ${fmt(r.distC0)} → ${fmt(r.distC1)}.`,
          `用欧氏距离对比更新效果：锚点距柑橘手冲 B 从 ${fmt(r.distB0)} 变成 ${fmt(r.distB1)}，距深焙浓缩 C 从 ${fmt(r.distC0)} 变成 ${fmt(r.distC1)}。`,
        )
      },
    },
  ],
}

const vecSameEncoderNode: ConceptNode = {
  id: 'vec-same-encoder',
  view: { figure: () => import('./VectorFigures').then(m => m.TwoMaps) },
  title: p('When are query and document vectors comparable?', '查询和文档的坐标在什么条件下可以比较？'),
  section: 'Vector · §1c',
  intro: p(
    "The café reads the first number as fruit and the second as roast. What if you write them in reverse? Try switching the order or halving your scores. The cups stay put. Even two different models can work together if they learn compatible maps. This is how dual-tower search works.",
    "店员按“果香、烘焙”读两个数。如果你按“烘焙、果香”写，会喝到什么？把你的两个数交换，或都减半试试。店里的咖啡一直在原地。即使两边各用一个模型，只要训练出互相兼容的地图，也能一起找咖啡。这就是双塔检索的思路。",
  ),
  control: p('How you write the scores', '你怎样写下分数'),
  options: [
    p('Aligned compatible space ([8.67, 2])', '已对齐兼容空间（[8.67, 2]）'),
    p('Unaligned dual encoder: axes swapped ([2, 8.67])', '未对齐：两维轴序对调（[2, 8.67]）'),
    p('Unaligned scale: shrunk ×0.5 ([4.33, 1])', '未对齐：尺度缩半（[4.33, 1]）'),
  ],
  run(choice): ReturnType<ConceptNode['run']> {
    const r = computeVecSameEncoder(choice)
    const c0 = computeVecSameEncoder(0)
    const c1 = computeVecSameEncoder(1)
    const c2 = computeVecSameEncoder(2)
    return {
      frames: [
        {
          title: p('1 · Did we use the same map?', '1 · 我们用的是同一张地图吗？'),
          detail:
            r.idx === 0
              ? p(
                  `Query ${fmtPoint(r.usedQuery)} uses the exact same Fruitiness-first, Roast-second space as all 12 stored coffee beans.`,
                  `查询 ${fmtPoint(r.usedQuery)} 与库内 12 条咖啡豆采用完全一致的“果香在前、烘焙感在后”空间。`,
                )
              : p(
                  `Database stays on Encoder A while query lands at mismatched ${fmtPoint(r.usedQuery)}—even good queries point to wrong records!`,
                  `资料库仍停留在编码器 A 的坐标系，而查询端落在了错位的 ${fmtPoint(r.usedQuery)}——好词也找错豆！`,
                ),
          rows: [
            { label: p('Matched reference query', '正确同空间基准向量'), value: fmtPoint(r.baseQuery), magnitude: 1 },
            { label: p('Active query point', '当前落入坐标'), value: fmtPoint(r.usedQuery), magnitude: clamp01(r.usedQuery[0] / 10) },
          ],
        },
        {
          title: p('2 · Which cups are still on the list?', '2 · 原来三杯里还剩哪几杯？'),
          detail: p(
            `Top-1 becomes ${r.top1.en} (dist ${fmt(r.top1.distance)}); overlap with true Top-3 is ${r.overlap} / 3.`,
            `此时排第 1 的是「${r.top1.zh}」（距 ${fmt(r.top1.distance)}），与正确前三名重合 ${r.overlap} / 3。`,
          ),
          rows: r.top3.map((bean, i) => ({
            label: p(`#${i + 1} · ${bean.en}`, `第 ${i + 1} 名 · ${bean.zh}`),
            value: `dist ${fmt(bean.distance)}`,
            valueZh: `距离 ${fmt(bean.distance)}`,
            magnitude: clamp01(1 - bean.distance / 10),
          })),
        },
      ],
      question: p(
        'With this query encoder, how many of the true Top-3 fruity coffees survive in the returned Top-3?',
        '当前查询编码设置下，返回结果能保留几条真正的果香前三名？',
      ),
      answers: [
        p(`${c0.overlap} / 3 (spaces match, #1 = ${c0.top1.en})`, `${c0.overlap} / 3（空间一致，第 1 名 ${c0.top1.zh}）`),
        p(`${c1.overlap} / 3 (swapped axes point to ${c1.top1.en})`, `${c1.overlap} / 3（轴序错乱，第 1 名变 ${c1.top1.zh}）`),
        p(`${c2.overlap} / 3 (scaled vector shifts #1 to ${c2.top1.en})`, `${c2.overlap} / 3（尺度失配，第 1 名变 ${c2.top1.zh}）`),
      ],
      correct: r.idx,
      reason: p(
        `Query ${fmtPoint(r.usedQuery)} retrieves [${r.top3.map((b) => b.en).join(', ')}], keeping ${r.overlap} / 3 of true Encoder-A neighbors [${r.baselineTop3.join(', ')}].`,
        `查询 ${fmtPoint(r.usedQuery)} 找回 [${r.top3.map((b) => b.zh).join('、')}]，与同编码器真实前三名 [${r.baselineTop3.map((id) => recordName(id, 'zh')).join('、')}] 只重合 ${r.overlap} / 3。`,
      ),
    }
  },
  needs: [
    {
      id: 'vec-vocab',
      ask: p('How does the shared lookup rule map "citrus, berry, floral" into [8.67, 2]?', '同一套词表怎样把“柑橘、莓果、花香”先变成 [8.67, 2]？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const r = computeVecSameEncoder(parentChoice)
        return p(
          `Encoder A's lookup turns "citrus, berry, floral" into ${fmtPoint(r.baseQuery)}; current encoder shifted it to ${fmtPoint(r.usedQuery)} (${r.overlap}/3 overlap).`,
          `编码器 A 查表平均后原为 ${fmtPoint(r.baseQuery)}；当前设置将其输出为 ${fmtPoint(r.usedQuery)}，使召回重合数变为 ${r.overlap}/3。`,
        )
      },
    },
    {
      id: 'vec-distance',
      ask: p('Why does Euclidean distance immediately rank the wrong beans when coordinates shift?', '坐标一旦偏离或换轴，欧氏距离为什么立刻选错咖啡？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const r = computeVecSameEncoder(parentChoice)
        return p(
          `Distance blindly compares [x, y] numbers: from ${fmtPoint(r.usedQuery)}, nearest distance ${fmt(r.top1.distance)} lands on ${r.top1.en} (overlap ${r.overlap}/3).`,
          `欧氏距离只认数字不问来源：从 ${fmtPoint(r.usedQuery)} 出发最近的是「${r.top1.zh}」（距离 ${fmt(r.top1.distance)}），重合 ${r.overlap}/3。`,
        )
      },
    },
  ],
}

const vecDocPoolingNode: ConceptNode = {
  id: 'vec-doc-pooling',
  view: { figure: () => import('./VectorFigures').then(m => m.Pool) },
  title: p('How do several token vectors become one document vector?', '多个词元向量怎样汇成一个文档向量？'),
  section: 'Vector · §1d',
  intro: p(
    "Two words arrive in a tray with four spaces. Do you divide by two or four? Count the empty spaces by mistake and both scores shrink. A mask is a little “skip this space” sign.",
    "一张纸能填四个词，你只写了两个。求平均该除以二还是四？把空格也算上，两项分数都会变小。给空格贴个“跳过”的标记，就是这里的掩码。",
  ),
  control: p('4-slot token sequence & mask rule', '4 槽位词元序列与掩码设置'),
  options: [
    p('"citrus floral [PAD] [PAD]" · padding mask ON', '"柑橘 花香 [PAD] [PAD]" · 开启填充掩码'),
    p('"citrus floral [PAD] [PAD]" · mask OFF bug (÷ 4)', '"柑橘 花香 [PAD] [PAD]" · 未屏蔽 [PAD]（错除以 4）'),
    p('"not citrus [PAD] [PAD]" · toy contextualized vectors', '"不要 柑橘 [PAD] [PAD]" · 经上下文改写的玩具向量'),
  ],
  run(choice): ReturnType<ConceptNode['run']> {
    const r = computeVecDocPooling(choice)
    const c0 = computeVecDocPooling(0)
    const c1 = computeVecDocPooling(1)
    const c2 = computeVecDocPooling(2)
    const maskHeatmap: Heatmap = {
      rows: [p('Pool weight', '池化权重')],
      columns: r.slots.map((s) => s.tok),
      cells: [r.poolWeights],
    }
    return {
      frames: [
        {
          title: p('1 · Cross out the empty spaces', '1 · 给空位打个叉'),
          detail: r.idx === 2
            ? p(
                '“Not” changes the request. We made up two new pairs to show what reading the words together could do. A real model learns how context changes the numbers.',
                '“不要”改变了整句话的意思。这里手填两对新数字，演示连起来读可能产生的变化。真实模型会从训练中学习上下文怎样影响数字。',
              )
            : r.applyMask
              ? p(
                  'Batch padding adds two [0, 0] slots. Setting mask weights to null excludes [PAD] so active weights stay [0.5, 0.5].',
                  '成批对齐长度补出两个 [PAD] 零向量；开启掩码后将 [PAD] 权重设为屏蔽，仅对前两个真实词各取 0.5。',
                )
              : p(
                  'BUG: forgetting the attention/padding mask lets [PAD] = [0, 0] claim 0.25 + 0.25 = 50% of the average!',
                  '常见故障：忘记加填充掩码，导致两个 [0, 0] 填充位也平分了 0.25 + 0.25 = 50% 权重！',
                ),
          heatmap: maskHeatmap,
          rows: r.slots.map((s, i) => ({
            label: s.tok,
            value: `${fmtPoint(s.vec)} · w = ${r.poolWeights[i] === null ? 'masked' : fmt(r.poolWeights[i]!, 2)}`,
            valueZh: `${fmtPoint(s.vec)} · ${r.poolWeights[i] === null ? '跳过' : '占比 ' + fmt(r.poolWeights[i]!, 2)}`,
            magnitude: r.poolWeights[i] ?? 0,
          })),
        },
        {
          title: p('2 · Share the total and search for a cup', '2 · 算出平均分，再去找咖啡'),
          detail: p(
            `Dividing active sum ${fmtPoint(r.sumVec)} by ${r.divisor} gives doc vector ${fmtPoint(r.docVec)}, matching ${r.nearest.en} (dist ${fmt(r.nearest.distance)}) in Encoder A.`,
            `把有效词和 ${fmtPoint(r.sumVec)} 除以 ${r.divisor} 得到固定二维向量 ${fmtPoint(r.docVec)}，按同空间距离最接近「${r.nearest.zh}」（距离 ${fmt(r.nearest.distance)}）。`,
          ),
          rows: [
            { label: p('Fixed doc vector', '定长文档向量'), value: fmtPoint(r.docVec), magnitude: clamp01(r.docVec[0] / 10) },
            { label: p('Active slot divisor', '有效词除数'), value: `÷ ${r.divisor}`, magnitude: clamp01(r.divisor / 4) },
            { label: p('Nearest DB coffee', '库中最匹配咖啡'), value: `${r.nearest.en} (${fmt(r.nearest.distance)})`, valueZh: `${r.nearest.zh}（${fmt(r.nearest.distance)}）`, magnitude: clamp01(1 - r.nearest.distance / 10) },
          ],
        },
      ],
      question: p(
        'Which fixed document vector leaves this pooling step, and which coffee does it match?',
        '这一步池化输出了哪个定长文档向量，又匹配到哪款咖啡？',
      ),
      answers: [
        p(`${fmtPoint(c0.docVec)} → ${c0.nearest.en}`, `${fmtPoint(c0.docVec)} → ${c0.nearest.zh}`),
        p(`${fmtPoint(c1.docVec)} (shrunk by [PAD]) → ${c1.nearest.en}`, `${fmtPoint(c1.docVec)}（被填充位拉偏）→ ${c1.nearest.zh}`),
        p(`${fmtPoint(c2.docVec)} (contextualized) → ${c2.nearest.en}`, `${fmtPoint(c2.docVec)}（受上下文与训练目标改写）→ ${c2.nearest.zh}`),
      ],
      correct: r.idx,
      reason: p(
        `Summing ${fmtPoint(r.sumVec)} and dividing by ${r.divisor} yields ${fmtPoint(r.docVec)} (${r.applyMask ? 'padding masked out' : 'bug: [PAD] diluted vector'}), matching ${r.nearest.en}.`,
        `求和 ${fmtPoint(r.sumVec)} 除以 ${r.divisor} 得 ${fmtPoint(r.docVec)}（${r.applyMask ? '已屏蔽 [PAD]' : '故障：[PAD] 稀释了向量'}），最近咖啡落在「${r.nearest.zh}」。`,
      ),
    }
  },
  needs: [
    {
      id: 'vec-vocab',
      ask: p('What happens when a sequence drops unseen tokens vs adds repeated/padding tokens?', '词表查表时怎样处理重复词、未收录词与补长占位？'),
      choiceFor: (c) => (clampChoice(c, 3) === 2 ? 2 : 0),
      apply(parentChoice) {
        const r = computeVecDocPooling(parentChoice)
        return p(
          `Simple vocab lookup skips unseen words like "no", whereas here 4 slots divide by ${r.divisor} (${r.applyMask ? 'ignoring [PAD]' : 'diluted by [PAD]'}) to form ${fmtPoint(r.docVec)}.`,
          `简单查表会直接忽略 "不要"，而本例通过 4 槽位${r.applyMask ? '掩码后除以 2' : '漏掩码除以 4'}得到 ${fmtPoint(r.docVec)}，定位到「${r.nearest.zh}」。`,
        )
      },
    },
    {
      id: 'vec-embed-learn',
      ask: p('Why do training pairs change where tokens sit instead of fixed human axis names?', '为什么说训练对（而非人工命名坐标）决定词元与语境向量的落点？'),
      choiceFor: (c) => (clampChoice(c, 3) === 2 ? 2 : 0),
      apply(parentChoice) {
        const r = computeVecDocPooling(parentChoice)
        return p(
          `Because contrastive training pairs move context representations before pooling, ${fmtPoint(r.sumVec)} ÷ ${r.divisor} places this sequence at ${fmtPoint(r.docVec)} near ${r.nearest.en}.`,
          `正负训练对会在池化前改写各词在空间里的位置：当前序列经 ${fmtPoint(r.sumVec)} ÷ ${r.divisor} 落到 ${fmtPoint(r.docVec)}，靠近「${r.nearest.zh}」。`,
        )
      },
    },
    {
      id: 'vec-same-encoder',
      ask: p('Why must the pooled document vector share the same space and scaling as database beans?', '池化得到的文档向量为什么必须和库内咖啡保持同空间与同尺度？'),
      choiceFor: (c) => (clampChoice(c, 3) === 1 ? 2 : 0),
      apply(parentChoice) {
        const r = computeVecDocPooling(parentChoice)
        return p(
          r.applyMask
            ? `Keeping divisor = ${r.divisor} preserves the Encoder-A scale so ${fmtPoint(r.docVec)} matches ${r.nearest.en} at distance ${fmt(r.nearest.distance)}.`
            : `Dividing by ${r.divisor} cuts magnitude in half to ${fmtPoint(r.docVec)}—breaking scale alignment so nearest bean flips to ${r.nearest.en}!`,
          r.applyMask
            ? `保持有效除数 ${r.divisor} 才能与库内尺度对齐，使 ${fmtPoint(r.docVec)} 准确落到「${r.nearest.zh}」（距离 ${fmt(r.nearest.distance)}）。`
            : `误除以 ${r.divisor} 等于把向量尺幅压半变成 ${fmtPoint(r.docVec)}，空间尺度破坏后最近豆直接漂移成「${r.nearest.zh}」！`,
        )
      },
    },
  ],
}

const vecExactVsGraphNode: ConceptNode = {
  id: 'vec-exact-vs-graph',
  view: { figure: () => import('./VectorFigures').then(m => m.Scan) },
  title: p('Which distances can an index skip?', '沿图搜索能省去哪几次距离计算？'),
  section: 'Vector · §3–4',
  intro: p(
    "You can check all twelve cups or follow links from Honey Cold Brew and stop after eight. Will the shortcut find the same three? Change your order and see when the shortcut works.",
    "你可以把十二杯都量一遍，也可以从蜂蜜冷萃出发，顺着连线只量八杯。这样还能找齐最近的三杯吗？换个口味试试。",
  ),
  control: p('Preset coffee query (budget = 8)', '预设咖啡查询（预算 = 8）'),
  options: [
    p('Citrus, berry & floral notes', '柑橘、莓果和花香'),
    p('Dark chocolate, smoky & cocoa', '黑巧、烟熏和可可'),
    p('Honey & creamy notes', '蜂蜜和奶油风味'),
  ],
  run(choice): ReturnType<ConceptNode['run']> {
    const r = computeVecExactVsGraph(choice)
    const c0 = computeVecExactVsGraph(0)
    const c1 = computeVecExactVsGraph(1)
    const c2 = computeVecExactVsGraph(2)
    return {
      frames: [
        {
          title: p('1 · Measure all twelve to find the closest three', '1 · 量完十二杯，记下最近的三杯'),
          detail: p(
            `Scanning every stored vector guarantees true Top-3: ${r.exactTop3.map((e) => recordName(e.id, 'en')).join(', ')}.`,
            `逐条算遍全部 12 条咖啡距离，得到真实前三名：${r.exactTop3.map((e) => recordName(e.id, 'zh')).join('、')}。`,
          ),
          rows: r.exactTop3.map((e, i) => ({
            label: p(`Exact #${i + 1}: ${recordName(e.id, 'en')}`, `精确第 ${i + 1}：${recordName(e.id, 'zh')}`),
            value: `dist ${fmt(e.distance)}`,
            valueZh: `距离 ${fmt(e.distance)}`,
            magnitude: clamp01(1 - e.distance / 10),
          })),
        },
        {
          title: p(`2 · Graph walk from entry E (${r.budget} checks · saved ${r.saved})`, `2 · 从入口 E 出发游走（算 ${r.budget} 次 · 省 ${r.saved} 次）`),
          detail:
            r.missed.length > 0
              ? p(
                  `Budget expires at 8 checks before reaching ${r.missed.map((id) => recordName(id, 'en')).join(', ')}—yielding ${r.matches} / 3 overlap with exact scan.`,
                  `算完 8 次耗尽预算，仍漏掉了「${r.missed.map((id) => recordName(id, 'zh')).join('、')}」，图检索只命中 ${r.matches} / 3。`,
                )
              : p(
                  `Here 8 comparisons already cover every exact Top-3 bean (${r.matches} / 3 recall while skipping 4 distant beans).`,
                  `这条查询沿图只花 8 次计算就已经覆盖真实前三名（命中 ${r.matches} / 3，同时省下 4 次比较）。`,
                ),
          rows: [
            { label: p('Graph Top-3', '图检索前三'), value: r.approxTop3.map((a) => recordName(a.id, 'en')).join(' · '), valueZh: r.approxTop3.map((a) => recordName(a.id, 'zh')).join(' · '), magnitude: clamp01(r.matches / 3) },
            { label: p('Missed neighbor(s)', '漏掉的真近邻'), ...missedNeighbors(r.missed), magnitude: r.missed.length ? 0.5 : 1 },
          ],
        },
      ],
      question: p(
        'For this preset query at budget = 8, how many true Top-3 beans did the graph return?',
        '当前预设查询、预算设为 8 时，图搜索一共命中了几个真正的前三名？',
      ),
      answers: [
        p(`${c0.matches} / 3 (missed ${c0.missed.map((id) => recordName(id, 'en')).join(', ') || 'none'})`, `命中 ${c0.matches} / 3（漏掉 ${c0.missed.map((id) => recordName(id, 'zh')).join('、') || '无'}）`),
        p(`${c1.matches} / 3 (dark roast · missed ${c1.missed.map((id) => recordName(id, 'en')).join(', ') || 'none'})`, `命中 ${c1.matches} / 3（深焙角 · 漏掉 ${c1.missed.map((id) => recordName(id, 'zh')).join('、') || '无'}）`),
        p(`${c2.matches} / 3 (near entry E · missed ${c2.missed.map((id) => recordName(id, 'en')).join(', ') || 'none'})`, `命中 ${c2.matches} / 3（紧邻入口 E · 漏掉 ${c2.missed.map((id) => recordName(id, 'zh')).join('、') || '无'}）`),
      ],
      correct: r.idx,
      reason: p(
        `Exact scan checked all ${r.totalDocs} beans; at budget ${r.budget} from E, the graph saved ${r.saved} checks and returned ${r.matches} / 3 true Top-3 (${r.missed.length ? 'missed ' + r.missed.map((id) => recordName(id, 'en')).join(', ') : 'none missed'}).`,
        `精确扫描共算 ${r.totalDocs} 次；图搜索从 E 出发花 ${r.budget} 次（省下 ${r.saved} 次）命中 ${r.matches} / 3（${r.missed.length ? '漏掉 ' + r.missed.map((id) => recordName(id, 'zh')).join('、') : '无漏召回'}）。`,
      ),
    }
  },
  needs: [
    {
      id: 'path-count',
      ask: p('How does moving one neighbor hop at a time limit reach when budget is small?', '每次只能沿连边走一跳时，预算不足怎样限制你能到达的距离？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const r = computeVecExactVsGraph(parentChoice)
        return p(
          `Starting from entry E and scoring ${r.budget} distinct documents yields ${r.matches}/3 of exact Top-3 (${r.missed.length ? 'stopping short of ' + r.missed.map((id) => recordName(id, 'en')).join(', ') : 'reaching all 3 near E'}).`,
          `从入口 E 沿边探索，计算了 ${r.budget} 条不同记录的距离后，本例找回 ${r.matches}/3（${r.missed.length ? '来不及触达 ' + r.missed.map((id) => recordName(id, 'zh')).join('、') : '因为真近邻离入口很近而全部触达'}）。`,
        )
      },
    },
    {
      id: 'vec-distance',
      ask: p('How does each newly discovered node get scored to sort the candidate queue?', '每发现一个图节点时，怎样计算距离并排序待展开队列？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const r = computeVecExactVsGraph(parentChoice)
        return p(
          `For "${r.enQuery}" (exact #1: ${recordName(r.exactTop3[0].id, 'en')}), exact scan scores all 12 while graph walk scores ${r.budget} (${r.matches}/3 overlap, skipping ${r.saved} nodes).`,
          `对「${r.zhQuery}」（精确第 1 名「${recordName(r.exactTop3[0].id, 'zh')}」），精确扫 12 次而图索引仅算 ${r.budget} 次同款欧氏距离（命中 ${r.matches}/3，省算 ${r.saved} 次）。`,
        )
      },
    },
  ],
}

const vecAnnRecallNode: ConceptNode = {
  id: 'vec-ann-recall',
  view: { figure: () => import('./VectorFigures').then(m => m.Recall) },
  title: p('Which neighbor does the search budget leave out?', '预算用完时，漏掉了哪个近邻？'),
  section: 'Vector · §5',
  intro: p(
    "Make a list of the three closest cups by checking all twelve. Hide the list and try the shortcut. How many of the same cups can you find in five checks? What if you get eight?",
    "量完十二杯，先记下最近的三杯。把清单扣起来，试试抄近路。只量五杯，能找回清单上的几杯？改成八杯呢？",
  ),
  control: p('Graph search budget', '图搜索预算'),
  options: [
    p('Low budget (5 distances · saves 7)', '低预算（仅算 5 次 · 省 7 次）'),
    p('Default budget (8 distances · saves 4)', '默认预算（算 8 次 · 省 4 次）'),
    p('Full budget (12 distances · saves 0)', '全量预算（算满 12 次 · 省 0 次）'),
  ],
  run(choice): ReturnType<ConceptNode['run']> {
    const r = computeVecAnnRecall(choice)
    const c0 = computeVecAnnRecall(0)
    const c1 = computeVecAnnRecall(1)
    const c2 = computeVecAnnRecall(2)
    return {
      frames: [
        {
          title: p(`1 · Graph returns ${r.matches} / 3 at budget = ${r.budget}`, `1 · 预算 ${r.budget} 下图检索命中 ${r.matches} / 3`),
          detail: r.nextEdge
            ? p(
                `Search stopped after ${r.budget} scores. Notice witness edge ${recordName(r.nextEdge[0], 'en')} → ${recordName(r.nextEdge[1], 'en')} is queued right next!`,
                `计算 ${r.budget} 次后停下，待展开队列正指着下一条边：${recordName(r.nextEdge[0], 'zh')} → ${recordName(r.nextEdge[1], 'zh')}！`,
              )
            : p(
                `At budget = 12, all 12 records are scored: Recall@3 reaches 100%, with zero speedup over exact scan.`,
                `预算拉满到 12 时扫遍全部记录：Recall@3 达到 100%，同时也不再比精确扫描省计算。`,
              ),
          rows: [
            { label: p('Graph Top-3', '图返回前三名'), value: r.approxTop3.map((a) => `${a.id} (${fmt(a.distance)})`).join(' · '), magnitude: clamp01(r.matches / 3) },
            { label: p('True Exact Top-3', '精确扫描前三'), value: r.exactTop3.map((e) => `${e.id} (${fmt(e.distance)})`).join(' · '), magnitude: 1 },
          ],
        },
        {
          title: p('2 · How many matches for how many checks?', '2 · 省了几次，又找回几杯？'),
          detail: p(
            `Recall@3 = ${r.matches} ÷ 3 = ${fmt(r.recall * 100, 1)}% while saving ${r.saved} / ${r.totalDocs} distance checks.`,
            `本次 Recall@3 = ${r.matches} ÷ 3 = ${fmt(r.recall * 100, 1)}%，同时比精确全扫少算了 ${r.saved} 次距离。`,
          ),
          rows: [
            { label: p('Recall@3', 'Recall@3 召回率'), value: `${r.matches} / 3 (${fmt(r.recall * 100, 1)}%)`, magnitude: r.recall },
            { label: p('Missed records', '漏召回'), ...missedNeighbors(r.missed), magnitude: r.missed.length ? 0.5 : 1 },
            { label: p('Checks saved', '节省距离计算'), value: `${r.saved} / ${r.totalDocs}`, magnitude: clamp01(r.saved / r.totalDocs) },
          ],
        },
      ],
      question: p(
        `At budget = ${r.budget}, what Recall@3 does the graph index achieve?`,
        `把图搜索预算设为 ${r.budget} 时，Recall@3 召回率是多少？`,
      ),
      answers: [
        p(`${c0.matches} / 3 (${fmt(c0.recall * 100, 1)}% · misses ${c0.missed.join(' & ')})`, `${c0.matches} / 3（${fmt(c0.recall * 100, 1)}% · 漏掉 ${c0.missed.map((id) => recordName(id, 'zh')).join('、')}）`),
        p(`${c1.matches} / 3 (${fmt(c1.recall * 100, 1)}% · misses Berry Natural D)`, `${c1.matches} / 3（${fmt(c1.recall * 100, 1)}% · 漏掉莓果日晒 D）`),
        p(`${c2.matches} / 3 (${fmt(c2.recall * 100, 1)}% · all 12 scored)`, `${c2.matches} / 3（${fmt(c2.recall * 100, 1)}% · 全扫 12 条）`),
      ],
      correct: r.idx,
      reason: p(
        `Budget ${r.budget} evaluates ${r.budget}/${r.totalDocs} beans, overlapping ${r.matches}/3 with Exact Top-3 (${fmt(r.recall * 100, 1)}% Recall@3; ${r.missed.length ? 'missed ' + r.missed.map((id) => recordName(id, 'en')).join(', ') : '0 missed'}).`,
        `预算 ${r.budget} 共计算 ${r.budget}/${r.totalDocs} 次距离，命中真实前三名里的 ${r.matches} 条（Recall@3 = ${fmt(r.recall * 100, 1)}%，${r.missed.length ? '漏掉 ' + r.missed.map((id) => recordName(id, 'zh')).join('、') : '零漏召回'}）。`,
      ),
    }
  },
  needs: [
    {
      id: 'overlap-counts',
      ask: p('With the same hit count, what changes when you divide by returned count vs wanted count?', '同样命中这几条，除以“实际返回数”和除以“应找回总数”分别回答什么问题？'),
      choiceFor: (c) => (clampChoice(c, 3) === 2 ? 2 : 0),
      apply(parentChoice) {
        const r = computeVecAnnRecall(parentChoice)
        return p(
          `Budget ${r.budget} gets ${r.matches} hits across 3 wanted exact beans and 3 returned graph beans: Recall@3 divides by the 3 wanted (${r.matches}/3 = ${fmt(r.recall * 100, 1)}%), while Precision@K divides by returned list length.`,
          `预算 ${r.budget} 从 3 条精确应找回与 3 条图返回中命中 ${r.matches} 条：Recall@3 以应找回总数 3 为分母（${r.matches}/3 = ${fmt(r.recall * 100, 1)}%），而精确率以实际返回条数为分母。`,
        )
      },
    },
    {
      id: 'vec-exact-vs-graph',
      ask: p('How does exact brute-force Top-3 reveal which neighbors the graph missed?', '怎样先用精确逐条扫描找出“真前三名”作为对照基准？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const r = computeVecAnnRecall(parentChoice)
        return p(
          `Comparing budget ${r.budget}'s [${r.approxTop3.map((x) => x.id).join(', ')}] against Exact Top-3 [B, D, K] exposes ${r.missed.length} missed record(s): ${r.missed.length ? r.missed.map((id) => recordName(id, 'en')).join(', ') : 'none'}.`,
          `拿预算 ${r.budget} 的图结果 [${r.approxTop3.map((x) => x.id).join(', ')}] 对照精确前三 [B, D, K]，立刻发现漏掉了 ${r.missed.length} 条：${r.missed.length ? r.missed.map((id) => recordName(id, 'zh')).join('、') : '无'}。`,
        )
      },
    },
    {
      id: 'share',
      ask: p('How does dividing matched count by 3 turn overlap into a Recall@3 fraction?', '把命中条数除以总数 3 怎样换成 Recall@3 份额？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const r = computeVecAnnRecall(parentChoice)
        return p(
          `Out of 3 exact winners, budget ${r.budget} catches ${r.matches}: Recall@3 = ${r.matches} ÷ 3 = ${fmt(r.recall, 2)} (${fmt(r.recall * 100, 1)}%).`,
          `真实前三名总共 3 条，预算 ${r.budget} 命中 ${r.matches} 条，所以 Recall@3 = ${r.matches} ÷ 3 = ${fmt(r.recall, 2)}（${fmt(r.recall * 100, 1)}%）。`,
        )
      },
    },
  ],
}

export const vectorNodes: ConceptNode[] = [
  vecVocabNode,
  vecDocPoolingNode,
  vecEmbedLearnNode,
  vecSameEncoderNode,
  vecDistanceNode,
  vecExactVsGraphNode,
  vecAnnRecallNode,
]

// ---------------------------------------------------------------------------
// Questions that return to the coffee run currently on screen.
// ---------------------------------------------------------------------------

function encoderOriginCheck(run: Experiment): ReturnCheck {
  const top = rankCoffeeByEuclidean(run.queryPoint)[0]
  const matchedEn = run.terms.map((t) => flavorLabelFromPoint(t.point, 'en', 'term')).join(', ')
  const matchedZh = run.terms.map((t) => flavorLabelFromPoint(t.point, 'zh', t.word)).join('、')
  const qPt = fmtPoint(run.queryPoint)
  const totalDocs = run.docs.length
  return {
    question: p(
      `Your active coffee run puts [${matchedEn}] at ${qPt} (closest: ${recordName(top.id, 'en')}). How do this lab’s vectors differ from a trainable retrieval index?`,
      `你当前把 [${matchedZh}] 算到了坐标 ${qPt}（最近「${recordName(top.id, 'zh')}」）。这里用到的向量和可训练向量检索系统是怎么分工的？`,
    ),
    answers: [
      p(
        `This lab uses a hand-set flavor table for ${qPt} and ${totalDocs} coffees; a trained system first learns parameters, freezes the encoder to index inference vectors, then encodes query ${qPt} to rank`,
        `本实验用手工风味词表固定算出 ${qPt} 与 ${totalDocs} 条咖啡；真实系统先训练好参数并冻结编码器，把全部文档编码入库，再用兼容编码器把查询算成向量后排序`,
      ),
      p(
        `Running this query at ${qPt} trains a brand-new neural encoder over all ${totalDocs} beans during search`,
        `每当查询落到 ${qPt} 并发起检索时，数据库会自动对这 ${totalDocs} 条记录在线重新训练神经网络`,
      ),
      p(
        `The index only stores raw coffee text and never computes vectors before search time`,
        `向量索引里其实只保存咖啡原文字符串，等查询到达时才现算所有文档的坐标`,
      ),
    ],
    correct: 0,
    reason: p(
      `Here [${matchedEn}] → ${qPt} (${recordName(top.id, 'en')} closest at dist ${fmt(top.distance)}) comes from a hand-set lookup table so every number stays traceable; in production retrieval, vectors come from a frozen trained encoder applied offline to all ${totalDocs} records and at query time.`,
      `本课为了每一步可算可追溯，用手工词表把 [${matchedZh}] 变成 ${qPt}（最近为「${recordName(top.id, 'zh')}」，距离 ${fmt(top.distance)}）；而在可训练检索链路中，向量来自“先训练并冻结编码器 → 给 ${totalDocs} 条记录编码建库 → 对查询编码排序”。`,
    ),
  }
}

function vocabularyCheck(run: Experiment): ReturnCheck {
  const top = rankCoffeeByEuclidean(run.queryPoint)[0]
  const firstTerms = run.terms.map((t) => flavorLabelFromPoint(t.point, 'en', 'term'))
  const zhTerms = run.terms.map((t) => flavorLabelFromPoint(t.point, 'zh', t.word))
  const qPt = run.queryPoint
  const wrongA: Point = [Number((qPt[0] + 1).toFixed(2)), qPt[1]]
  const swapped = qPt[0] === qPt[1]
  const wrongB: Point = [
    Number((swapped ? qPt[0] + 2 : qPt[1]).toFixed(2)),
    Number((swapped ? Math.max(0, qPt[1] - 1) : qPt[0]).toFixed(2)),
  ]
  return {
    question: p(
      `From your current query's ${run.terms.length} matched term(s) ([${firstTerms.join(', ')}]), which averaged query coordinate enters the space?`,
      `对你当前输入命中的 ${run.terms.length} 个风味词（[${zhTerms.join('、')}]）求均值后，进入向量空间的是哪一点？`,
    ),
    answers: [
      p(`${fmtPoint(qPt)} (closest to ${recordName(top.id, 'en')})`, `${fmtPoint(qPt)}（最近的是「${recordName(top.id, 'zh')}」）`),
      p(`${fmtPoint(wrongA)} (shifted off mean)`, `${fmtPoint(wrongA)}（偏离均值坐标）`),
      p(`${fmtPoint(wrongB)} (${swapped ? 'alt shift' : 'axes swapped'})`, `${fmtPoint(wrongB)}（${swapped ? '偏移坐标' : '果香与烘焙轴对调'}）`),
    ],
    correct: 0,
    reason: p(
      `Averaging the ${run.terms.length} matched flavor coordinates gives ${fmtPoint(qPt)}, nearest to ${recordName(top.id, 'en')} (dist ${fmt(top.distance)}).`,
      `将命中的 ${run.terms.length} 个风味坐标按维平均得 ${fmtPoint(qPt)}，离「${recordName(top.id, 'zh')}」最近（距离 ${fmt(top.distance)}）。`,
    ),
  }
}

function compatibleSpaceCheck(run: Experiment): ReturnCheck {
  const ranked = rankCoffeeByEuclidean(run.queryPoint)
  const top = ranked[0]
  const runners = [ranked[0], ranked[Math.min(3, ranked.length - 1)], ranked[ranked.length - 1]]
  const uniqueNames = new Set(runners.map((x) => x.id))
  const choices = uniqueNames.size === 3 ? runners : [ranked[0], ranked[1], ranked[ranked.length - 1]]
  const altQuery: Point = [run.queryPoint[1], run.queryPoint[0]]
  const mismatchTop = rankCoffeeByEuclidean(altQuery)[0]
  const sameWinner = mismatchTop.id === top.id
  return {
    question: p(
      `In your active run at ${fmtPoint(run.queryPoint)}, which coffee ranks #1 when query & collection sit in compatible spaces with matching metric?`,
      `当查询 ${fmtPoint(run.queryPoint)} 与资料库处于相互对齐的兼容空间（同一手工词表即为其中特例）时，哪款咖啡豆排第 1 名？`,
    ),
    answers: choices.map((c) =>
      p(`${recordName(c.id, 'en')} (${c.id})`, `${recordName(c.id, 'zh')}（${c.id}）`),
    ),
    correct: 0,
    reason: p(
      sameWinner
        ? `At ${fmtPoint(run.queryPoint)}, ${recordName(top.id, 'en')} is nearest (distance ${fmt(top.distance)}). Swapping the axes gives ${fmtPoint(altQuery)}, where the same coffee still ranks first.`
        : `In a compatible space with Euclidean distance, ${recordName(top.id, 'en')} ranks #1 at dist ${fmt(top.distance)}; unaligned dual towers swapping coordinates to ${fmtPoint(altQuery)} would misrank ${recordName(mismatchTop.id, 'en')} first.`,
      sameWinner
        ? `${fmtPoint(run.queryPoint)} 的最近邻是「${recordName(top.id, 'zh')}」（距离 ${fmt(top.distance)}）。交换坐标轴得到 ${fmtPoint(altQuery)}，第一名仍是同一款咖啡。`
        : `在空间与度量彼此兼容时（本站直接共用同一张手工词表），真实第 1 名是「${recordName(top.id, 'zh')}」（距离 ${fmt(top.distance)}）；若双塔未对齐把坐标错位成 ${fmtPoint(altQuery)}，就会误排到「${recordName(mismatchTop.id, 'zh')}」。`,
    ),
  }
}

function poolingCheck(run: Experiment): ReturnCheck {
  const unmaskedBug: Point = [run.queryPoint[0] * 0.5, run.queryPoint[1] * 0.5]
  const bugTop = rankCoffeeByEuclidean(unmaskedBug)[0]
  const sameWinner = bugTop.id === run.exact[0].id
  return {
    question: p(
      `For your active query vector ${fmtPoint(run.queryPoint)} (divisor = ${run.terms.length}), what happens if [PAD] slots double the divisor without masking?`,
      `对于当前查询均值 ${fmtPoint(run.queryPoint)}（有效词除数 = ${run.terms.length}），如果忘记屏蔽 [PAD] 使除数翻倍，向量会怎样？`,
    ),
    answers: [
      p(
        `Shrinks to ${fmtPoint(unmaskedBug)} (nearest bean ${sameWinner ? 'remains' : 'changes to'} ${recordName(bugTop.id, 'en')})`,
        `模长缩半变成 ${fmtPoint(unmaskedBug)}（最近咖啡${sameWinner ? '仍是' : '变为'}「${recordName(bugTop.id, 'zh')}」）`,
      ),
      p(`Stays unchanged at ${fmtPoint(run.queryPoint)}`, `坐标完全不变，仍留在 ${fmtPoint(run.queryPoint)}`),
      p(`Doubles both coordinates to ${fmtPoint([run.queryPoint[0] * 2, run.queryPoint[1] * 2])}`, `两维数值各自翻倍变成 ${fmtPoint([run.queryPoint[0] * 2, run.queryPoint[1] * 2])}`),
    ],
    correct: 0,
    reason: p(
      sameWinner
        ? `Zero [PAD] slots in the divisor halve the coordinates from ${fmtPoint(run.queryPoint)} to ${fmtPoint(unmaskedBug)}. The closest coffee remains ${recordName(bugTop.id, 'en')}.`
        : `Without a padding mask, zero [PAD] tokens dilute ${fmtPoint(run.queryPoint)} down to ${fmtPoint(unmaskedBug)}—shifting nearest coffee away toward ${recordName(bugTop.id, 'en')}.`,
      sameWinner
        ? `把零向量 [PAD] 也算入除数，坐标从 ${fmtPoint(run.queryPoint)} 缩半为 ${fmtPoint(unmaskedBug)}。最近的咖啡仍是「${recordName(bugTop.id, 'zh')}」。`
        : `未加填充掩码时，零向量的 [PAD] 会把 ${fmtPoint(run.queryPoint)} 稀释到 ${fmtPoint(unmaskedBug)}，导致最近豆偏向「${recordName(bugTop.id, 'zh')}」。`,
    ),
  }
}

function trainingCheck(run: Experiment): ReturnCheck {
  const top = rankCoffeeByEuclidean(run.queryPoint)[0]
  const matchedLabelsEn = run.terms.map((t) => flavorLabelFromPoint(t.point, 'en', 'term')).join(', ')
  const matchedLabelsZh = run.terms.map((t) => flavorLabelFromPoint(t.point, 'zh', t.word)).join('、')
  return {
    question: p(
      `Your active query mapped [${matchedLabelsEn}] to ${fmtPoint(run.queryPoint)}. During retrieval vs training, what actually moves coordinates closer?`,
      `当前查询将 [${matchedLabelsZh}] 放到 ${fmtPoint(run.queryPoint)}。在检索与训练两个阶段里，究竟是什么改变了向量的位置？`,
    ),
    answers: [
      p('An offline training objective (such as contrastive pairs) updates parameters before DB indexing stores inference vectors', '由训练阶段的目标（如正负对比对）更新模型参数，之后建库仅存入推理得到的向量'),
      p('Human editors typing fixed "Fruitiness" and "Roast" scores for every text', '由人工编写每篇文档的“果香 / 烘焙感”数值'),
      p('Inserting records into the vector index automatically trains every word weight', '每把文档写入向量数据库就会自动训练更新词表权重'),
    ],
    correct: 0,
    reason: p(
      `This lab starts from a hand-set lookup table at ${fmtPoint(run.queryPoint)} (nearest: ${recordName(top.id, 'en')}); updating weights happens during model training, while DB indexing only stores frozen inference vectors.`,
      `本实验直接读取手工给定的初始表得出 ${fmtPoint(run.queryPoint)}（最近「${recordName(top.id, 'zh')}」）；参数更新只发生在训练阶段，写入向量库本身不会做训练。`,
    ),
  }
}

function metricCheck(run: Experiment, frame: Scene): ReturnCheck {
  const activeId = frame.active ?? run.exact[0].id
  const activeDoc = run.docs.find((d) => d.id === activeId) ?? run.docs[0]
  const activeDist = dist(run.queryPoint, activeDoc.point)
  const sorted = rankCoffeeByEuclidean(run.queryPoint)
  const byDot = [...COFFEE_VECTORS]
    .map((c) => ({ ...c, dot: dot2(run.queryPoint, c.point) }))
    .sort((a, b) => b.dot - a.dot || a.id.localeCompare(b.id))
  const dotWinner = byDot[0]
  const euclidWinner = sorted[0]
  const ansSet: typeof sorted = [euclidWinner]
  if (!ansSet.some((b) => b.id === dotWinner.id)) {
    ansSet.push({ ...dotWinner, distance: dist(run.queryPoint, dotWinner.point) })
  }
  for (const c of [sorted[sorted.length - 1], sorted[1], ...sorted]) {
    if (ansSet.length >= 3) break
    if (!ansSet.some((b) => b.id === c.id)) ansSet.push(c)
  }
  return {
    question: p(
      `Comparing your query ${fmtPoint(run.queryPoint)} against ${recordName(activeDoc.id, 'en')} (dist ${fmt(activeDist)}), which record ranks #1 under Euclidean distance across all ${run.docs.length} beans?`,
      `对照查询 ${fmtPoint(run.queryPoint)} 与当前比较的「${recordName(activeDoc.id, 'zh')}」（距 ${fmt(activeDist)}），按全库欧氏距离谁排第 1？`,
    ),
    answers: ansSet.map((b) =>
      p(`${recordName(b.id, 'en')} (dist ${fmt(dist(run.queryPoint, b.point))})`, `${recordName(b.id, 'zh')}（距 ${fmt(dist(run.queryPoint, b.point))}）`),
    ),
    correct: 0,
    reason: p(
      `Euclidean distance scores ${recordName(euclidWinner.id, 'en')} lowest at ${fmt(euclidWinner.distance)} (even when unnormalized dot product might favor ${recordName(dotWinner.id, 'en')}).`,
      `欧氏距离把「${recordName(euclidWinner.id, 'zh')}」排第 1（距离仅 ${fmt(euclidWinner.distance)}），而当前示例点积最大值在「${recordName(dotWinner.id, 'zh')}」。`,
    ),
  }
}

function countMatches(run: Experiment) {
  return run.approx.filter(candidate => run.exact.some(hit => hit.id === candidate.id)).length
}

function recallCheck(run: Experiment): ReturnCheck {
  const exactTop = run.exact
  const matches = countMatches(run)
  const compareMissed = run.frames.at(-1)?.missed ?? []
  const recallPct = fmt((matches / 3) * 100, 1)
  const distinctCounts = [0, 1, 2, 3].filter((n) => n !== matches)
  const opts = [matches, distinctCounts[0], distinctCounts[1]]
  return {
    question: p(
      `At your current budget = ${run.visits} / ${run.docs.length} comparisons, how many true Top-3 beans does the graph return?`,
      `在你当前设置的预算（${run.visits} / ${run.docs.length} 次比较）下，图检索命中了几个真实前三名？`,
    ),
    answers: opts.map((m) =>
      p(`${m} / 3 (Recall@3 = ${fmt((m / 3) * 100, 1)}%)`, `命中 ${m} / 3（召回率 Recall@3 = ${fmt((m / 3) * 100, 1)}%）`),
    ),
    correct: 0,
    reason: p(
      `Budget ${run.visits} hits ${matches} / 3 of Exact Top-3 [${exactTop.map((e) => recordName(e.id, 'en')).join(', ')}] (${recallPct}% Recall@3; ${compareMissed.length ? 'missed ' + compareMissed.map((m) => recordName(m, 'en')).join(', ') : '0 missed'}).`,
      `预算 ${run.visits} 共计算 ${run.visits} 次，命中真实前三 [${exactTop.map((e) => recordName(e.id, 'zh')).join('、')}] 中的 ${matches} 条（Recall@3=${recallPct}%；${compareMissed.length ? '漏掉 ' + compareMissed.map((m) => recordName(m, 'zh')).join('、') : '无漏召回'}）。`,
    ),
  }
}

function searchCostCheck(run: Experiment, frame: Scene): ReturnCheck {
  const exactTop = run.exact
  const matches = countMatches(run)
  const saved = run.docs.length - run.visits
  const activeRankText =
    frame.best.length > 0
      ? frame.best.map((r: Ranked) => recordName(r.id, 'en')).join(', ')
      : exactTop.map((e) => recordName(e.id, 'en')).join(', ')
  const wrongBest1 = Math.max(0, matches - 1)
  const altSavedA = Math.min(run.docs.length, saved + 3)
  const altSavedB = saved > 0 ? 0 : 4
  return {
    question: p(
      `Compared with scanning all ${run.docs.length} beans (${activeRankText ? 'current leader: ' + recordName((frame.best[0] ?? exactTop[0]).id, 'en') : ''}), how many distance checks does budget ${run.visits} save while hitting ${matches}/3?`,
      `对比精确扫完 ${run.docs.length} 条记录，当前预算 ${run.visits} 省下了几次距离计算？`,
    ),
    answers: [
      p(`${saved} saved (${run.visits} vs ${run.docs.length} checks)`, `省下 ${saved} 次（${run.visits} 对 ${run.docs.length} 次）`),
      p(`${altSavedA} saved (${Math.max(0, run.docs.length - altSavedA)} checks)`, `省下 ${altSavedA} 次（${Math.max(0, run.docs.length - altSavedA)} 次计算）`),
      p(`${altSavedB} saved (${run.docs.length - altSavedB} checks · ${wrongBest1}/3 hit)`, `省下 ${altSavedB} 次（${run.docs.length - altSavedB} 次计算）`),
    ],
    correct: 0,
    reason: p(
      `Exact scan always pays ${run.docs.length} checks; capping the graph walk at ${run.visits} saves ${saved} checks and recovers ${matches}/3 of the exact Top-3.`,
      `精确全扫固定计算 ${run.docs.length} 次；将图检索预算设为 ${run.visits} 可省下 ${saved} 次，并找回 ${matches}/3 的真实前三名。`,
    ),
  }
}

type VectorFrame = { run: Experiment; frame: Scene }

function searchPreset(run: Experiment): number {
  const queryIndex = Math.max(
    presetQueries.en.indexOf(run.query),
    presetQueries['zh-CN'].indexOf(run.query),
  )
  return Math.max(0, queryIndex)
}

function recallPreset({ run, frame }: VectorFrame): number {
  const lowBudget = frame.phase === 'graph' ? 6 : minBudget + 2
  if (run.visits <= lowBudget) return 0
  return run.visits >= maxBudget ? 2 : 1
}

const vectorExperiment = defineLessonQuestions<VectorFrame>([
  {
    id: 'encoder-to-index',
    ask: p(
      'Where do the vectors stored inside a vector database come from?',
      '向量数据库里存的向量是怎么来的？',
    ),
    when: ({ frame }) => frame.phase === 'encode',
    resolve: ({ run }) => ({
      choice: 0,
      check: encoderOriginCheck(run),
    }),
  },
  {
    id: 'vec-vocab',
    ask: p(
      'How does vocabulary lookup average words—and miss unseen or negative ones?',
      '词表查表怎样平均词坐标，又为何会漏掉词表外的词与否定词？',
    ),
    when: ({ frame }) => frame.phase === 'encode' && !frame.mean,
    resolve: ({ run }) => ({
      choice: 0,
      check: vocabularyCheck(run),
    }),
  },
  {
    id: 'vec-doc-pooling',
    ask: p(
      'Why is knowing word vectors not enough for real multi-token document vectors?',
      '为什么光知道单个词向量，还不够得到真实的整句/文档向量？',
    ),
    when: ({ frame }) => frame.phase === 'encode' && !!frame.mean,
    resolve: ({ run }) => ({
      choice: 0,
      check: poolingCheck(run),
    }),
  },
  {
    id: 'vec-embed-learn',
    ask: p(
      'How do training pairs shape embedding vectors instead of human-named axes?',
      '真实模型没有人类命名的坐标轴时，正负训练对怎样拉出向量位置？',
    ),
    when: ({ frame }) => frame.phase === 'encode' && !frame.mean,
    resolve: ({ run }) => ({
      choice: 0,
      check: trainingCheck(run),
    }),
  },
  {
    id: 'vec-same-encoder',
    ask: p(
      'Why must query and database enter a compatible vector space with a matching metric?',
      '为什么查询和入库文档必须进入彼此兼容的向量空间，并使用匹配的相似度度量？',
    ),
    when: ({ frame }) => (frame.phase === 'encode' && !!frame.mean) || frame.phase === 'distance',
    order: ({ frame }) => frame.phase === 'distance' ? 1 : 0,
    resolve: ({ run }) => ({
      choice: 0,
      check: compatibleSpaceCheck(run),
    }),
  },
  {
    id: 'vec-distance',
    ask: p(
      'When do Euclidean distance, cosine similarity, and dot product disagree?',
      '欧氏距离、余弦相似度和点积什么时候会排出完全不同的第 1 名？',
    ),
    when: ({ frame }) => frame.phase === 'distance' || frame.phase === 'exact',
    order: ({ frame }) => frame.phase === 'exact' ? 1 : 0,
    resolve: ({ run, frame }) => ({
      choice: 0,
      check: metricCheck(run, frame),
    }),
  },
  {
    id: 'vec-exact-vs-graph',
    ask: p(
      'How does an exact scan guarantee Top-3 while a graph walk skips nodes?',
      '精确扫描如何保住真前三，图游走又是怎么通过跳节点省下计算的？',
    ),
    when: ({ frame }) => frame.phase === 'exact' || frame.phase === 'graph' || frame.phase === 'compare',
    resolve: ({ run, frame }) => ({
      choice: searchPreset(run),
      check: searchCostCheck(run, frame),
    }),
  },
  {
    id: 'vec-ann-recall',
    ask: p(
      'How does the search budget trade distance checks for Recall@3?',
      '搜索预算怎样用更少的距离计算去换 Recall@3，何时还会漏掉真近邻？',
    ),
    when: ({ frame }) => frame.phase === 'graph' || frame.phase === 'compare',
    order: ({ frame }) => frame.phase === 'compare' ? -1 : 0,
    resolve: context => ({
      choice: recallPreset(context),
      check: recallCheck(context.run),
    }),
  },
])

export const vectorEdges = { 'vector-search': vectorExperiment.edges }

export function liveVectorQuestions(run: Experiment, frame: Scene): LiveQuestion[] {
  return vectorExperiment.at({ run, frame })
}

export function vectorQuestionFrame(run: Experiment, id: string): number {
  return vectorExperiment.locate(id, run.frames.length, index => ({ run, frame: run.frames[index] }))
}
