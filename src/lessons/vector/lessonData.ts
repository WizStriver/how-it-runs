import type {
  Experiment,
  Phase,
  Point,
  Ranked,
  Sample,
  Scene,
  Term,
} from './scene'
import { fmt, pair } from './scene'

const lexicon: Record<string, Point> = {
  柑橘: [9, 2],
  花香: [7, 1],
  莓果: [10, 3],
  蜂蜜: [6, 4],
  可可: [2, 8],
  坚果: [3, 6],
  焦糖: [4, 7],
  烟熏: [0, 10],
  黑巧: [1, 9],
  苹果: [8, 4],
  奶油: [3, 3],
  茶感: [5, 1],
}
const records = [
  ['A', '榛果拿铁', '坚果 奶油'],
  ['B', '柑橘手冲', '柑橘 花香'],
  ['C', '深焙浓缩', '烟熏 黑巧'],
  ['D', '莓果日晒', '莓果 柑橘'],
  ['E', '蜂蜜冷萃', '蜂蜜 茶感'],
  ['F', '焦糖拼配', '焦糖 坚果'],
  ['G', '花香浅烘', '花香 茶感'],
  ['H', '黑巧摩卡', '黑巧 可可'],
  ['I', '苹果水洗', '苹果 蜂蜜'],
  ['J', '坚果拼配', '坚果 可可'],
  ['K', '果蜜特调', '莓果 蜂蜜'],
  ['L', '奶油冷萃', '奶油 茶感'],
]
export const queries = [
  '想喝带柑橘、莓果和花香的咖啡',
  '喜欢黑巧、烟熏和可可风味',
  '来一杯蜂蜜和奶油风味的咖啡',
]
export const defaultBudget = 8
export const minBudget = 3
export const vocabulary = Object.keys(lexicon)
export function tokenize(text: string): Term[] {
  return [
    ...text.matchAll(new RegExp(Object.keys(lexicon).join('|'), 'g')),
  ].map(([word]) => ({ word, point: lexicon[word] }))
}
function average(terms: Term[]): Point {
  if (!terms.length) throw new Error('查询中需要一个词表内的风味词')
  return [0, 1].map(
    (i) => terms.reduce((sum, t) => sum + t.point[i], 0) / terms.length,
  ) as [number, number]
}
const docs = records.map(([id, name, text]) => ({
  id,
  name,
  text,
  point: average(tokenize(text)),
}))
export const maxBudget = docs.length
const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])
const order = (a: Ranked, b: Ranked) =>
  a.distance - b.distance || a.id.localeCompare(b.id)
const byId = new Map(docs.map((d) => [d.id, d]))

// A fixed, connected teaching graph. These undirected edges exist before the query.
const paths = [
  'C-H',
  'H-J',
  'J-F',
  'F-A',
  'A-L',
  'L-E',
  'E-G',
  'G-B',
  'E-I',
  'I-K',
  'K-D',
  'D-B',
  'F-E',
  'I-B',
  'A-E',
]
const edges = paths.map((path) => path.split('-') as [string, string])
const neighbors = (id: string) =>
  edges.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []))
export function buildExperiment(query: string, budget: number): Experiment {
  const terms = tokenize(query),
    queryPoint = average(terms)
  const frames: Scene[] = []
  const frame = (
    phase: Phase,
    title: string,
    detail: string,
    extra: Partial<Scene> = {},
  ) => frames.push({ phase, title, detail, visited: [], best: [], ...extra })
  frame(
    'encode',
    '从一句话开始',
    '文档已用同一张教学词表编码。播放下一步，找出输入里携带风味信息的词。',
    { terms: [] },
  )
  for (let i = 0; i < terms.length; i++) {
    const t = terms[i]
    frame(
      'encode',
      '识别风味词「' + t.word + '」',
      '按文本顺序匹配词表。「' +
        t.word +
        '」对应 ' +
        pair(t.point) +
        '，横轴是果香，纵轴是烘焙感。',
      { terms: terms.slice(0, i + 1) },
    )
  }
  frame(
    'encode',
    '逐维取平均',
    '将 ' +
      terms.length +
      ' 个词的横坐标相加并除以词数，再对纵坐标做同样的计算，得到查询向量 ' +
      pair(queryPoint) +
      '。',
    { terms, mean: queryPoint },
  )

  const score = (d: Sample): Ranked => ({
    id: d.id,
    distance: dist(queryPoint, d.point),
  })
  const compared = [...docs].sort(
    (a, b) => score(a).distance - score(b).distance,
  )
  for (const d of [
    compared[compared.length - 1],
    compared.find(
      (d) => score(d).distance > 0 && d.id !== compared[compared.length - 1].id,
    )!,
  ]) {
    frame(
      'distance',
      '与「' + d.name + '」比距离',
      '虚线拆开两个维度的差，实线连接查询与文档。两点的直线距离为 ' +
        fmt(score(d).distance) +
        '。',
      { active: d.id },
    )
  }
  const exactScores: Ranked[] = []
  for (const d of docs) {
    const prior = exactScores.slice().sort(order).slice(0, 3)
    exactScores.push(score(d))
    const best = exactScores.slice().sort(order).slice(0, 3)
    const lost = prior.find((x) => !best.some((y) => x.id === y.id))
    const reason = lost
      ? '取代「' + byId.get(lost.id)!.name + '」进入前三名。'
      : best.some((x) => x.id === d.id)
        ? '进入当前前三名。'
        : '未进入当前前三名。'
    frame(
      'exact',
      '比较「' + d.name + '」',
      '距离为 ' + fmt(score(d).distance) + '，' + reason,
      { active: d.id, visited: exactScores.map((x) => x.id), best },
    )
  }
  const exact = exactScores.slice().sort(order).slice(0, 3)
  const visited = new Map<string, Ranked>()
  const queue: Ranked[] = []
  const traversed: [string, string][] = []
  const limit = Math.max(minBudget, Math.min(maxBudget, Math.trunc(budget)))
  const top = () => [...visited.values()].sort(order).slice(0, 3)
  function graphFrame(
    title: string,
    detail: string,
    active?: string,
    from?: string,
  ) {
    frame('graph', title, detail, {
      active,
      from,
      visited: [...visited.keys()],
      best: top(),
      frontier: queue.map((x) => x.id),
      traversed: [...traversed],
    })
  }
  function discover(id: string, from?: string) {
    const d = byId.get(id)!
    const value = score(d)
    if (from) traversed.push([from, id])
    visited.set(id, value)
    queue.push(value)
    queue.sort(order)
    graphFrame(
      (from ? '发现「' : '从入口「') + d.name + (from ? '」' : '」出发'),
      (from
        ? '从「' + byId.get(from)!.name + '」沿索引边来到这里。'
        : '入口是预先指定的资料点。') +
        '计算距离 ' +
        fmt(value.distance) +
        '，将其加入按距离排序的待展开队列。',
      id,
      from,
    )
  }
  let unfinished: string | undefined
  discover('E')
  while (queue.length && visited.size < limit) {
    const current = queue.shift()!
    const unvisited = neighbors(current.id).filter((id) => !visited.has(id))
    if (!unvisited.length) continue
    graphFrame(
      '展开「' + byId.get(current.id)!.name + '」',
      '取出队列中距离最小的候选，依次检查它尚未计过距离的邻居。',
      current.id,
    )
    for (const neighbor of unvisited) {
      if (visited.size === limit) {
        unfinished = current.id
        break
      }
      discover(neighbor, current.id)
    }
  }
  const approx = top()
  const missed = exact
    .filter((x) => !approx.some((y) => x.id === y.id))
    .map((x) => x.id)
  // A budget can expire halfway through a node. Resume that node before popping the queue.
  const remaining = [
    ...(unfinished ? [unfinished] : []),
    ...queue.map((item) => item.id),
  ]
  let nextEdge: [string, string] | undefined
  for (const from of remaining) {
    const to = neighbors(from).find((id) => !visited.has(id))
    if (to) {
      nextEdge = [from, to]
      break
    }
  }
  const witness = nextEdge
    ? '再增加一次预算，将从「' +
      byId.get(nextEdge[0])!.name +
      '」走到「' +
      byId.get(nextEdge[1])!.name +
      '」。'
    : ''
  graphFrame(
    '停止探索',
    visited.size === docs.length
      ? '所有资料都已计算距离，可以返回前三名。'
      : '已经用完 ' + limit + ' 次距离计算预算，返回当前前三名。' + witness,
  )
  const missedNames = missed.map((id) => byId.get(id)!.name).join('、')
  frames[frames.length - 1].nextEdge = nextEdge
  frame(
    'compare',
    '核对真正的近邻',
    missed.length
      ? '图搜索漏掉了「' + missedNames + '」。' + witness
      : '图搜索命中了全部真实近邻。本次召回率为 100%。',
    {
      visited: [...visited.keys()],
      best: approx,
      missed,
      nextEdge,
      frontier: queue.map((item) => item.id),
      traversed: [...traversed],
    },
  )
  return {
    query,
    queryPoint,
    terms,
    docs,
    edges,
    axes: ['果香', '烘焙感'],
    frames,
    exact,
    approx,
    visits: visited.size,
  }
}
