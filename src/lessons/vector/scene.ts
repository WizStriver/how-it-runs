export type Point = readonly [number, number]
export interface Sample {
  id: string
  name: string
  text: string
  point: Point
}
export interface Ranked {
  id: string
  distance: number
}
export interface Term {
  word: string
  point: Point
}
export function countTerms(terms: Term[]) {
  const seen = new Map<string, Term & { count: number }>()
  for (const term of terms) {
    const entry = seen.get(term.word)
    if (entry) entry.count++
    else seen.set(term.word, { ...term, count: 1 })
  }
  return [...seen.values()]
}

export type Phase = 'encode' | 'distance' | 'exact' | 'graph' | 'compare'
export interface Scene {
  phase: Phase
  title: string
  detail: string
  active?: string
  from?: string
  terms?: Term[]
  mean?: Point
  visited: string[]
  best: Ranked[]
  frontier?: string[]
  nextEdge?: [string, string]
  traversed?: [string, string][]
  missed?: string[]
}
export interface Experiment {
  query: string
  queryPoint: Point
  terms: Term[]
  docs: Sample[]
  edges: [string, string][]
  axes: [string, string]
  frames: Scene[]
  exact: Ranked[]
  approx: Ranked[]
  visits: number
}
export const chapters: {
  id: Phase
  label: string
  short: string
  description: string
}[] = [
  {
    id: 'encode',
    label: '文本向量化',
    short: '向量化',
    description: '风味词怎样变成坐标',
  },
  {
    id: 'distance',
    label: '度量相似性',
    short: '距离',
    description: '用一把尺子比较两个点',
  },
  {
    id: 'exact',
    label: '精确检索',
    short: '精确',
    description: '逐条比较，维护前三名',
  },
  {
    id: 'graph',
    label: '图索引检索',
    short: '图索引',
    description: '沿预建连边探索候选',
  },
  {
    id: 'compare',
    label: '结果对照',
    short: '对照',
    description: '核对比较次数与召回率',
  },
]
export const fmt = (n: number) => Number(n.toFixed(2)).toString()
export const pair = (p: Point) => '[' + p.map(fmt).join(', ') + ']'
