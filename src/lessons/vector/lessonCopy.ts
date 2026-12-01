// @Author: XieBaoBin
import type { Locale } from '../../i18n/locale'
import type { Point } from './scene'

export interface FlavorConcept {
  id: string
  point: Point
  labels: Record<Locale, string>
  aliases: readonly string[]
}

export const flavorConcepts: readonly FlavorConcept[] = [
  {
    id: 'citrus',
    point: [9, 2],
    labels: { 'zh-CN': '柑橘', en: 'citrus' },
    aliases: ['柑橘', 'citrus'],
  },
  {
    id: 'floral',
    point: [7, 1],
    labels: { 'zh-CN': '花香', en: 'floral' },
    aliases: ['花香', 'floral'],
  },
  {
    id: 'berry',
    point: [10, 3],
    labels: { 'zh-CN': '莓果', en: 'berry' },
    aliases: ['莓果', 'berries', 'berry'],
  },
  {
    id: 'honey',
    point: [6, 4],
    labels: { 'zh-CN': '蜂蜜', en: 'honey' },
    aliases: ['蜂蜜', 'honey'],
  },
  {
    id: 'cocoa',
    point: [2, 8],
    labels: { 'zh-CN': '可可', en: 'cocoa' },
    aliases: ['可可', 'cocoa'],
  },
  {
    id: 'nutty',
    point: [3, 6],
    labels: { 'zh-CN': '坚果', en: 'nutty' },
    aliases: ['坚果', 'nutty', 'nuts', 'nut'],
  },
  {
    id: 'caramel',
    point: [4, 7],
    labels: { 'zh-CN': '焦糖', en: 'caramel' },
    aliases: ['焦糖', 'caramel'],
  },
  {
    id: 'smoky',
    point: [0, 10],
    labels: { 'zh-CN': '烟熏', en: 'smoky' },
    aliases: ['烟熏', 'smoky', 'smokey', 'smoke'],
  },
  {
    id: 'darkChocolate',
    point: [1, 9],
    labels: { 'zh-CN': '黑巧', en: 'dark chocolate' },
    aliases: ['黑巧', 'dark chocolate', 'dark-chocolate'],
  },
  {
    id: 'apple',
    point: [8, 4],
    labels: { 'zh-CN': '苹果', en: 'apple' },
    aliases: ['苹果', 'apples', 'apple'],
  },
  {
    id: 'creamy',
    point: [3, 3],
    labels: { 'zh-CN': '奶油', en: 'creamy' },
    aliases: ['奶油', 'creamy', 'cream'],
  },
  {
    id: 'tea',
    point: [5, 1],
    labels: { 'zh-CN': '茶感', en: 'tea' },
    aliases: ['茶感', 'tea notes', 'tea-like', 'tea'],
  },
]

export interface CoffeeRecordCopy {
  id: string
  'zh-CN': { name: string; text: string }
  en: { name: string; text: string }
}

export const coffeeRecords: readonly CoffeeRecordCopy[] = [
  {
    id: 'A',
    'zh-CN': { name: '榛果拿铁', text: '坚果 奶油' },
    en: { name: 'Hazelnut Latte', text: 'nutty creamy' },
  },
  {
    id: 'B',
    'zh-CN': { name: '柑橘手冲', text: '柑橘 花香' },
    en: { name: 'Citrus Drip', text: 'citrus floral' },
  },
  {
    id: 'C',
    'zh-CN': { name: '深焙浓缩', text: '烟熏 黑巧' },
    en: { name: 'Dark Espresso', text: 'smoky dark chocolate' },
  },
  {
    id: 'D',
    'zh-CN': { name: '莓果日晒', text: '莓果 柑橘' },
    en: { name: 'Berry Natural', text: 'berry citrus' },
  },
  {
    id: 'E',
    'zh-CN': { name: '蜂蜜冷萃', text: '蜂蜜 茶感' },
    en: { name: 'Honey Cold Brew', text: 'honey tea' },
  },
  {
    id: 'F',
    'zh-CN': { name: '焦糖拼配', text: '焦糖 坚果' },
    en: { name: 'Caramel Blend', text: 'caramel nutty' },
  },
  {
    id: 'G',
    'zh-CN': { name: '花香浅烘', text: '花香 茶感' },
    en: { name: 'Floral Light', text: 'floral tea' },
  },
  {
    id: 'H',
    'zh-CN': { name: '黑巧摩卡', text: '黑巧 可可' },
    en: { name: 'Dark Mocha', text: 'dark chocolate cocoa' },
  },
  {
    id: 'I',
    'zh-CN': { name: '苹果水洗', text: '苹果 蜂蜜' },
    en: { name: 'Apple Washed', text: 'apple honey' },
  },
  {
    id: 'J',
    'zh-CN': { name: '坚果拼配', text: '坚果 可可' },
    en: { name: 'Nutty Blend', text: 'nutty cocoa' },
  },
  {
    id: 'K',
    'zh-CN': { name: '果蜜特调', text: '莓果 蜂蜜' },
    en: { name: 'Berry Honey', text: 'berry honey' },
  },
  {
    id: 'L',
    'zh-CN': { name: '奶油冷萃', text: '奶油 茶感' },
    en: { name: 'Creamy Brew', text: 'creamy tea' },
  },
]

export const presetQueries: Record<Locale, readonly [string, string, string]> = {
  'zh-CN': [
    '想喝带柑橘、莓果和花香的咖啡',
    '喜欢黑巧、烟熏和可可风味',
    '来一杯蜂蜜和奶油风味的咖啡',
  ],
  en: [
    'Coffee with citrus, berry, and floral notes',
    'I like dark chocolate, smoky, and cocoa flavors',
    'A cup of coffee with honey and creamy notes',
  ],
}

export const axesByLocale: Record<Locale, readonly [string, string]> = {
  'zh-CN': ['果香', '烘焙感'],
  en: ['Fruitiness', 'Roast'],
}

export interface VectorLessonCopy {
  noTermsError: string
  encodeStart: { title: string; detail: string }
  encodeMatch: (word: string, pointStr: string) => { title: string; detail: string }
  encodeMean: (count: number, pointStr: string) => { title: string; detail: string }
  distanceCompare: (name: string, distStr: string) => { title: string; detail: string }
  exactCompare: (
    name: string,
    distStr: string,
    outcome: { kind: 'replaced'; lostName: string } | { kind: 'entered' } | { kind: 'outside' },
  ) => { title: string; detail: string }
  graphDiscover: (
    name: string,
    distStr: string,
    fromName?: string,
  ) => { title: string; detail: string }
  graphExpand: (name: string) => { title: string; detail: string }
  witness: (fromName: string, toName: string) => string
  graphStop: (allVisited: boolean, limit: number, witnessText: string) => { title: string; detail: string }
  compareAudit: (missedNames: string[], witnessText: string) => { title: string; detail: string }
}

export const copyByLocale: Record<Locale, VectorLessonCopy> = {
  'zh-CN': {
    noTermsError: '查询中需要一个词表内的风味词',
    encodeStart: {
      title: '从一句话开始',
      detail: '文档已用同一张教学词表编码。播放下一步，找出输入里携带风味信息的词。',
    },
    encodeMatch: (word, pointStr) => ({
      title: '识别风味词「' + word + '」',
      detail:
        '按文本顺序匹配词表。「' +
        word +
        '」对应 ' +
        pointStr +
        '，横轴是果香，纵轴是烘焙感。',
    }),
    encodeMean: (count, pointStr) => ({
      title: '逐维取平均',
      detail:
        '将 ' +
        count +
        ' 个词的横坐标相加并除以词数，再对纵坐标做同样的计算，得到查询向量 ' +
        pointStr +
        '。',
    }),
    distanceCompare: (name, distStr) => ({
      title: '与「' + name + '」比距离',
      detail: '虚线拆开两个维度的差，实线连接查询与文档。两点的直线距离为 ' + distStr + '。',
    }),
    exactCompare: (name, distStr, outcome) => {
      const reason =
        outcome.kind === 'replaced'
          ? '取代「' + outcome.lostName + '」进入前三名。'
          : outcome.kind === 'entered'
            ? '进入当前前三名。'
            : '未进入当前前三名。'
      return {
        title: '比较「' + name + '」',
        detail: '距离为 ' + distStr + '，' + reason,
      }
    },
    graphDiscover: (name, distStr, fromName) => ({
      title: (fromName ? '发现「' : '从入口「') + name + (fromName ? '」' : '」出发'),
      detail:
        (fromName
          ? '从「' + fromName + '」沿索引边来到这里。'
          : '入口是预先指定的资料点。') +
        '计算距离 ' +
        distStr +
        '，将其加入按距离排序的待展开队列。',
    }),
    graphExpand: (name) => ({
      title: '展开「' + name + '」',
      detail: '取出队列中距离最小的候选，依次检查它尚未计过距离的邻居。',
    }),
    witness: (fromName, toName) =>
      '再增加一次预算，将从「' + fromName + '」走到「' + toName + '」。',
    graphStop: (allVisited, limit, witnessText) => ({
      title: '停止探索',
      detail: allVisited
        ? '所有资料都已计算距离，可以返回前三名。'
        : '已经用完 ' + limit + ' 次距离计算预算，返回当前前三名。' + witnessText,
    }),
    compareAudit: (missedNames, witnessText) => ({
      title: '核对真正的近邻',
      detail: missedNames.length
        ? '图搜索漏掉了「' + missedNames.join('、') + '」。' + witnessText
        : '图搜索命中了全部真实近邻。本次召回率为 100%。',
    }),
  },
  en: {
    noTermsError: 'Include at least one flavor term from the vocabulary.',
    encodeStart: {
      title: 'Start with a query',
      detail:
        'Every record uses the same teaching vocabulary. Step forward to find the flavor terms in the input.',
    },
    encodeMatch: (word, pointStr) => ({
      title: `Match "${word}"`,
      detail: `Scan the text in order. "${word}" maps to ${pointStr}, where X is fruitiness and Y is roast.`,
    }),
    encodeMean: (count, pointStr) => ({
      title: 'Average each axis',
      detail:
        count === 1
          ? `With 1 matched term, the query vector is ${pointStr}.`
          : `Average the X coordinates of the ${count} matched terms, then average their Y coordinates, giving the query vector ${pointStr}.`,
    }),
    distanceCompare: (name, distStr) => ({
      title: `Measure distance to ${name}`,
      detail: `The dashed legs show each axis difference and the solid segment is the straight-line Euclidean distance: ${distStr}.`,
    }),
    exactCompare: (name, distStr, outcome) => {
      const reason =
        outcome.kind === 'replaced'
          ? `It replaces ${outcome.lostName} in the top 3.`
          : outcome.kind === 'entered'
            ? 'It enters the current top 3.'
            : 'It stays outside the current top 3.'
      return {
        title: `Score ${name}`,
        detail: `Distance is ${distStr}. ${reason}`,
      }
    },
    graphDiscover: (name, distStr, fromName) => ({
      title: fromName ? `Discover ${name}` : `Start at ${name}`,
      detail:
        (fromName ? `Follow an index edge from ${fromName}. ` : 'Start at the fixed entry record. ') +
        `Distance is ${distStr}; add it to the priority queue.`,
    }),
    graphExpand: (name) => ({
      title: `Expand ${name}`,
      detail: 'Pop the closest queued candidate and inspect its unscored neighbors.',
    }),
    witness: (fromName, toName) =>
      `One more unit of budget will follow ${fromName} → ${toName}.`,
    graphStop: (allVisited, limit, witnessText) => ({
      title: 'Stop searching',
      detail: allVisited
        ? 'Every record has been scored, so the top 3 are final.'
        : `Budget of ${limit} distance calculations reached; returning the current top 3.${witnessText ? ' ' + witnessText : ''}`,
    }),
    compareAudit: (missedNames, witnessText) => ({
      title: 'Check true neighbors',
      detail: missedNames.length
        ? `Graph search missed ${missedNames.join(', ')}.${witnessText ? ' ' + witnessText : ''}`
        : 'Graph search found all true top-3 neighbors. Recall@3 is 100%.',
    }),
  },
}
