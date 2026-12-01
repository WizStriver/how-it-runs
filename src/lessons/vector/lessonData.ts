import type { Locale } from '../../i18n/locale'
import {
  axesByLocale,
  coffeeRecords,
  copyByLocale,
  flavorConcepts,
  presetQueries,
  type FlavorConcept,
} from './lessonCopy'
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

interface AliasEntry {
  concept: FlavorConcept
  aliasLocale: Locale
}

const normalizeAlias = (raw: string) =>
  raw.toLowerCase().trim().replace(/[\s-]+/g, ' ')

const aliasMap = new Map<string, AliasEntry>()
const aliasPatterns: string[] = []

const allAliases = flavorConcepts
  .flatMap((concept) =>
    concept.aliases.map((alias) => ({
      alias,
      concept,
      aliasLocale: (/^[\x00-\x7f]+$/.test(alias) ? 'en' : 'zh-CN') as Locale,
    })),
  )
  .sort((a, b) => b.alias.length - a.alias.length)

for (const entry of allAliases) {
  aliasMap.set(normalizeAlias(entry.alias), {
    concept: entry.concept,
    aliasLocale: entry.aliasLocale,
  })
  const escaped = entry.alias
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/[\s-]+/g, '[\\s-]+')
  aliasPatterns.push(
    entry.aliasLocale === 'en' ? `\\b${escaped}\\b` : escaped,
  )
}

const tokenRegex = new RegExp(aliasPatterns.join('|'), 'gi')

export const defaultBudget = 8
export const minBudget = 3
export const maxBudget = coffeeRecords.length

export function queriesFor(locale: Locale): string[] {
  return [...presetQueries[locale]]
}

export function vocabularyFor(locale: Locale): string[] {
  return flavorConcepts.map((concept) => concept.labels[locale])
}

export const queries = queriesFor('zh-CN')
export const vocabulary = vocabularyFor('zh-CN')

export function localizeQuery(query: string, locale: Locale): string {
  const trimmed = query.trim()
  for (const sourceLocale of ['zh-CN', 'en'] as const) {
    const index = presetQueries[sourceLocale].indexOf(trimmed)
    if (index !== -1) return presetQueries[locale][index]
  }
  return query
}

export function tokenize(text: string, locale?: Locale): Term[] {
  const matches = [...text.matchAll(tokenRegex)]
  const terms: Term[] = []
  for (const [raw] of matches) {
    const entry = aliasMap.get(normalizeAlias(raw))
    if (!entry) continue
    const targetLocale = locale ?? entry.aliasLocale
    terms.push({
      word: entry.concept.labels[targetLocale],
      point: entry.concept.point,
    })
  }
  return terms
}

function average(terms: Term[], locale: Locale = 'zh-CN'): Point {
  if (!terms.length) throw new Error(copyByLocale[locale].noTermsError)
  return [0, 1].map(
    (i) => terms.reduce((sum, t) => sum + t.point[i], 0) / terms.length,
  ) as [number, number]
}

const docsByLocale: Record<Locale, Sample[]> = {
  'zh-CN': coffeeRecords.map((r) => ({
    id: r.id,
    name: r['zh-CN'].name,
    text: r['zh-CN'].text,
    point: average(tokenize(r['zh-CN'].text, 'zh-CN'), 'zh-CN'),
  })),
  en: coffeeRecords.map((r) => ({
    id: r.id,
    name: r.en.name,
    text: r.en.text,
    point: average(tokenize(r.en.text, 'en'), 'en'),
  })),
}

const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])
const order = (a: Ranked, b: Ranked) =>
  a.distance - b.distance || a.id.localeCompare(b.id)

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

export function buildExperiment(
  query: string,
  budget: number,
  locale: Locale = 'zh-CN',
): Experiment {
  const copy = copyByLocale[locale]
  const displayQuery = localizeQuery(query, locale)
  const terms = tokenize(displayQuery, locale)
  const queryPoint = average(terms, locale)
  const docs = docsByLocale[locale]
  const byId = new Map(docs.map((d) => [d.id, d]))
  const frames: Scene[] = []
  const frame = (
    phase: Phase,
    title: string,
    detail: string,
    extra: Partial<Scene> = {},
  ) => frames.push({ phase, title, detail, visited: [], best: [], ...extra })

  frame('encode', copy.encodeStart.title, copy.encodeStart.detail, {
    terms: [],
  })
  for (let i = 0; i < terms.length; i++) {
    const t = terms[i]
    const msg = copy.encodeMatch(t.word, pair(t.point))
    frame('encode', msg.title, msg.detail, { terms: terms.slice(0, i + 1) })
  }
  const meanMsg = copy.encodeMean(terms.length, pair(queryPoint))
  frame('encode', meanMsg.title, meanMsg.detail, { terms, mean: queryPoint })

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
    const msg = copy.distanceCompare(d.name, fmt(score(d).distance))
    frame('distance', msg.title, msg.detail, { active: d.id })
  }

  const exactScores: Ranked[] = []
  for (const d of docs) {
    const prior = exactScores.slice().sort(order).slice(0, 3)
    exactScores.push(score(d))
    const best = exactScores.slice().sort(order).slice(0, 3)
    const lost = prior.find((x) => !best.some((y) => x.id === y.id))
    const outcome = lost
      ? ({ kind: 'replaced', lostName: byId.get(lost.id)!.name } as const)
      : best.some((x) => x.id === d.id)
        ? ({ kind: 'entered' } as const)
        : ({ kind: 'outside' } as const)
    const msg = copy.exactCompare(d.name, fmt(score(d).distance), outcome)
    frame('exact', msg.title, msg.detail, {
      active: d.id,
      visited: exactScores.map((x) => x.id),
      best,
    })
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
    const msg = copy.graphDiscover(
      d.name,
      fmt(value.distance),
      from ? byId.get(from)!.name : undefined,
    )
    graphFrame(msg.title, msg.detail, id, from)
  }

  let unfinished: string | undefined
  discover('E')
  while (queue.length && visited.size < limit) {
    const current = queue.shift()!
    const unvisited = neighbors(current.id).filter((id) => !visited.has(id))
    if (!unvisited.length) continue
    const expandMsg = copy.graphExpand(byId.get(current.id)!.name)
    graphFrame(expandMsg.title, expandMsg.detail, current.id)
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
  const witnessText = nextEdge
    ? copy.witness(byId.get(nextEdge[0])!.name, byId.get(nextEdge[1])!.name)
    : ''
  const stopMsg = copy.graphStop(
    visited.size === docs.length,
    limit,
    witnessText,
  )
  graphFrame(stopMsg.title, stopMsg.detail)
  frames[frames.length - 1].nextEdge = nextEdge

  const missedNames = missed.map((id) => byId.get(id)!.name)
  const auditMsg = copy.compareAudit(missedNames, witnessText)
  frame('compare', auditMsg.title, auditMsg.detail, {
    visited: [...visited.keys()],
    best: approx,
    missed,
    nextEdge,
    frontier: queue.map((item) => item.id),
    traversed: [...traversed],
  })

  return {
    query: displayQuery,
    queryPoint,
    terms,
    docs,
    edges,
    axes: [...axesByLocale[locale]] as [string, string],
    frames,
    exact,
    approx,
    visits: visited.size,
  }
}
