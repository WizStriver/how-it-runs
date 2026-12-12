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
    cutoff?: { name: string; distance: string; tied: boolean; entered: boolean },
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
      detail: '图上一点是一杯咖啡。越往右果香越浓，越往上烘焙越深。先看看店里怎样标一杯，再按下一步，给你的口味也标个点。',
    },
    encodeMatch: (word, pointStr) => ({
      title: '识别风味词「' + word + '」',
      detail:
        '这家店事先给每个风味词打了两项分。「' +
        word +
        '」对应 ' +
        pointStr +
        '。先向右走第一个数，再向上走第二个数。',
    }),
    encodeMean: (count, pointStr) => ({
      title: '你的口味落在哪里？',
      detail:
        '果香分求一次平均，烘焙分再求一次。把 ' +
        count +
        ' 个词合成的这对数叫查询向量 ' +
        pointStr +
        '。',
    }),
    distanceCompare: (name, distStr) => ({
      title: '与「' + name + '」比距离',
      detail: '把尺子两端放在你的点和咖啡的点上。实线长 ' + distStr + '。线越短，口味越接近。两条虚线分别是果香和烘焙的差。',
    }),
    exactCompare: (name, distStr, cutoff) => ({
      title: '比较「' + name + '」',
      detail: !cutoff
        ? `距离是 ${distStr}。名单还有空位，先把这杯加进去，按距离从小到大排。`
        : `这杯距离 ${distStr}，原来第三名「${cutoff.name}」是 ${cutoff.distance}。` +
          (cutoff.tied ? '距离相同，按编号的字母顺序决定。' :
            cutoff.distance === distStr ? '显示值四舍五入了，用完整数值比较。' : '') +
          (cutoff.entered ? '这杯排在它前面，替它进了前三。' : '这杯排在它后面，前三不变。'),
    }),
    graphDiscover: (name, distStr, fromName) => ({
      title: (fromName ? '发现「' : '从入口「') + name + (fromName ? '」' : '」出发'),
      detail:
        (fromName
          ? '从「' + fromName + '」沿图上的连线找到这杯。'
          : '每次都从店里指定的这杯开始。') +
        '计算距离 ' +
        distStr +
        '。把它放进等候名单，离你的点越近就排得越靠前。',
    }),
    graphExpand: (name) => ({
      title: '展开「' + name + '」',
      detail: '等候名单里这杯最近。沿它的连线找下一杯，已经量过的就跳过。',
    }),
    witness: (fromName, toName) =>
      '再多量一杯，将从「' + fromName + '」走到「' + toName + '」。',
    graphStop: (allVisited, limit, witnessText) => ({
      title: '停止探索',
      detail: allVisited
        ? '所有资料都已计算距离，可以返回前三名。'
        : '约好只量 ' + limit + ' 杯。先交出目前最近的三杯，再跟全部量完的结果对照。' + witnessText,
    }),
    compareAudit: (missedNames, witnessText) => ({
      title: '核对真正的近邻',
      detail: missedNames.length
        ? '图搜索漏掉了「' + missedNames.join('、') + '」。' + witnessText
        : '两份名单里的三杯全对上了。找回 3 杯中的 3 杯，召回率就是 100%。',
    }),
  },
  en: {
    noTermsError: 'Include at least one flavor term from the vocabulary.',
    encodeStart: {
      title: 'Start with a query',
      detail:
        'Each dot is a coffee. Go right for more fruit and up for a darker roast. See how the café plots one cup, then step forward to plot your wish.',
    },
    encodeMatch: (word, pointStr) => ({
      title: `Match "${word}"`,
      detail: `The café gave "${word}" two scores, ${pointStr}. Move right by the first number for fruit and up by the second for roast.`,
    }),
    encodeMean: (count, pointStr) => ({
      title: 'Where does your wish land?',
      detail:
        count === 1
          ? `With 1 matched term, the query vector is ${pointStr}.`
          : `Average the fruit scores for all ${count} words. Do the same for roast. Together those two numbers mark your spot. We call this pair the query vector ${pointStr}.`,
    }),
    distanceCompare: (name, distStr) => ({
      title: `Measure distance to ${name}`,
      detail: `Imagine laying a ruler along the solid line. It reads ${distStr}. Shorter means a closer match. The dashed lines show how much fruit and roast differ.`,
    }),
    exactCompare: (name, distStr, cutoff) => ({
      title: `Score ${name}`,
      detail: !cutoff
        ? `Distance is ${distStr}. There is room on our list. Add this cup and sort the list, closest first.`
        : `This cup measures ${distStr}. Third place was ${cutoff.name} at ${cutoff.distance}. ` +
          (cutoff.tied ? 'A tie goes to the earlier letter ID. ' :
            cutoff.distance === distStr ? 'The display rounds the numbers. We compare the full values. ' : '') +
          (cutoff.entered ? 'This cup ranks higher and takes its place.' : 'This cup ranks lower. Keep all three.'),
    }),
    graphDiscover: (name, distStr, fromName) => ({
      title: fromName ? `Discover ${name}` : `Start at ${name}`,
      detail:
        (fromName ? `Follow a link from ${fromName}. ` : 'The café always starts here. ') +
        `The ruler reads ${distStr}. Put this cup on the waiting list, closest first.`,
    }),
    graphExpand: (name) => ({
      title: `Expand ${name}`,
      detail: 'This cup is closest on the waiting list. Follow its links and skip any cups we already measured.',
    }),
    witness: (fromName, toName) =>
      `One more check lets us follow ${fromName} → ${toName}.`,
    graphStop: (allVisited, limit, witnessText) => ({
      title: 'Stop searching',
      detail: allVisited
        ? 'Every record has been scored, so the top 3 are final.'
        : `We agreed to check just ${limit} cups. Keep the closest three so far and compare them with the full list.${witnessText ? ' ' + witnessText : ''}`,
    }),
    compareAudit: (missedNames, witnessText) => ({
      title: 'Check true neighbors',
      detail: missedNames.length
        ? `Graph search missed ${missedNames.join(', ')}.${witnessText ? ' ' + witnessText : ''}`
        : 'All three cups appear on both lists. Finding three out of three gives 100% recall@3.',
    }),
  },
}
