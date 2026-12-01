import type { Locale } from '../../i18n/locale'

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
export const chapters: { id: Phase; label: Record<Locale, string> }[] = [
  { id: 'encode', label: { en: 'Text encoding', 'zh-CN': '文本向量化' } },
  {
    id: 'distance',
    label: { en: 'Measuring distance', 'zh-CN': '度量相似性' },
  },
  { id: 'exact', label: { en: 'Exact search', 'zh-CN': '精确检索' } },
  { id: 'graph', label: { en: 'Graph search', 'zh-CN': '图索引检索' } },
  { id: 'compare', label: { en: 'Compare results', 'zh-CN': '结果对照' } },
]
export const fmt = (n: number) => Number(n.toFixed(2)).toString()
export const pair = (p: Point) => '[' + p.map(fmt).join(', ') + ']'
