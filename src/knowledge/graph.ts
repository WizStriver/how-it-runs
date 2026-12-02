// @Author: XieBaoBin

import type { Pair } from './types'

export type Relation = 'prerequisite' | 'topic'
export const RELATED_KINDS = ['contrast', 'evolution', 'analogy', 'extension'] as const
export type RelatedKind = (typeof RELATED_KINDS)[number]
export type RelatedDirection = 'outgoing' | 'incoming' | 'mutual'

export type GraphEdge = { id: string; ask: Pair; relation?: Relation }
export type RelatedEdge = {
  id: string
  kind: RelatedKind
  reason: Pair
  bidirectional?: boolean
}

export type GraphEntry = {
  id: string
  title: Pair
  summary: Pair
  group: Pair
  kind: 'lesson' | 'concept'
  href: string
  aliases?: readonly string[]
  needs: readonly GraphEdge[]
  related?: readonly RelatedEdge[]
}

export type Neighbor = { entry: GraphEntry; relation: Relation; questions: Pair[] }
export type RelatedNeighbor = {
  entry: GraphEntry
  kind: RelatedKind
  direction: RelatedDirection
  reasons: Pair[]
}
export type KnowledgeGraph = {
  byId: Map<string, GraphEntry>
  outgoing: Map<string, Neighbor[]>
  incoming: Map<string, Neighbor[]>
  related: Map<string, RelatedNeighbor[]>
}

export type SearchOptions = {
  kind?: 'all' | 'lesson' | 'concept'
  offset?: number
  limit?: number
}
export type SearchPage = {
  total: number
  items: GraphEntry[]
  hasMore: boolean
}

export const firstMapEntry = 'lesson/vector-search'
export const mapHref = (id: string) => '#knowledge-map/' + id

const RELATED_KIND_LABELS: Record<RelatedKind, Pair> = {
  contrast: ['Contrast', '对比'],
  evolution: ['Evolution', '演进'],
  analogy: ['Analogy', '类比'],
  extension: ['Extension', '延伸'],
}
const RELATED_KIND_SET = new Set<string>(RELATED_KINDS)

export function relatedKindLabel(kind: RelatedKind): Pair {
  return RELATED_KIND_LABELS[kind]
}

export function isSymmetricRelatedKind(kind: RelatedKind): boolean {
  return kind === 'contrast' || kind === 'analogy'
}

/** Open the question inside its source experiment so its answer can be brought back. */
export function studyHref(
  source: GraphEntry,
  target: GraphEntry,
  relation: Relation | RelatedKind,
  questionCount: number,
) {
  if (relation !== 'prerequisite' || target.kind !== 'concept' || questionCount !== 1) return null
  const child = target.id.slice('concept/'.length)
  if (source.kind === 'lesson') return source.href + '?study=' + child
  if (!source.href.startsWith('#concept/')) return source.href.replace(/\/$/, '') + '/' + child
  return source.href + '?study=' + source.id.slice('concept/'.length) + '/' + child
}

/** A URL addresses the same node regardless of the interface language. */
export function mapSelection(hash: string) {
  if (hash === '#knowledge-map' || hash === '#knowledge-map/') return firstMapEntry
  return hash.startsWith('#knowledge-map/') ? hash.slice('#knowledge-map/'.length) : ''
}

function pairKey(pair: Pair): string {
  return pair[0].trim() + '\0' + pair[1].trim()
}

function assertNonEmptyPair(pair: Pair | undefined, message: string) {
  if (!pair || !pair[0]?.trim() || !pair[1]?.trim()) throw new Error(message)
}

function assertAcyclicNeeds(
  entries: readonly GraphEntry[],
  outgoing: Map<string, Neighbor[]>,
) {
  const inDegree = new Map<string, number>()
  const adj = new Map<string, string[]>()

  for (const entry of entries) {
    inDegree.set(entry.id, 0)
    adj.set(entry.id, [])
  }

  for (const entry of entries) {
    const seenTargets = new Set<string>()
    for (const neighbor of outgoing.get(entry.id) ?? []) {
      const targetId = neighbor.entry.id
      if (targetId === entry.id) {
        throw new Error(`Prerequisite cycle: ${entry.id} → ${entry.id}`)
      }
      if (seenTargets.has(targetId)) continue
      seenTargets.add(targetId)
      adj.get(entry.id)!.push(targetId)
      inDegree.set(targetId, (inDegree.get(targetId) ?? 0) + 1)
    }
  }

  const queue: string[] = []
  for (const [id, deg] of inDegree) {
    if (deg === 0) queue.push(id)
  }

  let head = 0
  while (head < queue.length) {
    const id = queue[head]
    head += 1
    for (const nextId of adj.get(id) ?? []) {
      const nextDeg = (inDegree.get(nextId) ?? 0) - 1
      inDegree.set(nextId, nextDeg)
      if (nextDeg === 0) queue.push(nextId)
    }
  }

  if (head === entries.length) return

  // Iterative 3-color DFS on remaining nodes to produce an exact cycle witness without stack overflow.
  const color = new Map<string, 0 | 1 | 2>()
  const path: string[] = []
  const stack: { id: string; nextIdx: number }[] = []

  for (const entry of entries) {
    if ((inDegree.get(entry.id) ?? 0) === 0 || (color.get(entry.id) ?? 0) !== 0) continue
    color.set(entry.id, 1)
    path.push(entry.id)
    stack.push({ id: entry.id, nextIdx: 0 })

    while (stack.length > 0) {
      const top = stack[stack.length - 1]
      const targets = adj.get(top.id) ?? []
      if (top.nextIdx >= targets.length) {
        stack.pop()
        path.pop()
        color.set(top.id, 2)
        continue
      }
      const nextId = targets[top.nextIdx]
      top.nextIdx += 1
      if ((inDegree.get(nextId) ?? 0) === 0) continue

      const nextColor = color.get(nextId) ?? 0
      if (nextColor === 1) {
        const start = path.indexOf(nextId)
        const cycle = start >= 0 ? [...path.slice(start), nextId] : [top.id, nextId]
        throw new Error('Prerequisite cycle: ' + cycle.join(' → '))
      }
      if (nextColor === 0) {
        color.set(nextId, 1)
        path.push(nextId)
        stack.push({ id: nextId, nextIdx: 0 })
      }
    }
  }

  throw new Error('Prerequisite cycle detected')
}

export function buildGraph(entries: readonly GraphEntry[]): KnowledgeGraph {
  const byId = new Map<string, GraphEntry>()
  const outgoing = new Map<string, Neighbor[]>()
  const incoming = new Map<string, Neighbor[]>()
  const related = new Map<string, RelatedNeighbor[]>()

  const outgoingLookup = new Map<string, Map<string, Neighbor>>()
  const outgoingDedup = new Map<string, Set<string>>()
  const incomingLookup = new Map<string, Map<string, Neighbor>>()
  const incomingDedup = new Map<string, Set<string>>()
  const relatedLookup = new Map<string, Map<string, RelatedNeighbor>>()
  const relatedDedup = new Map<string, Set<string>>()

  for (const entry of entries) {
    if (byId.has(entry.id)) throw new Error('Duplicate knowledge entry: ' + entry.id)
    byId.set(entry.id, entry)
    outgoing.set(entry.id, [])
    incoming.set(entry.id, [])
    related.set(entry.id, [])
    outgoingLookup.set(entry.id, new Map())
    outgoingDedup.set(entry.id, new Set())
    incomingLookup.set(entry.id, new Map())
    incomingDedup.set(entry.id, new Set())
    relatedLookup.set(entry.id, new Map())
    relatedDedup.set(entry.id, new Set())
  }

  function addNeighbor(
    ownerId: string,
    list: Neighbor[],
    byKey: Map<string, Neighbor>,
    seenPairs: Set<string>,
    other: GraphEntry,
    relation: Relation,
    ask: Pair,
  ) {
    const bucketKey = other.id + '\0' + relation
    let existing = byKey.get(bucketKey)
    if (!existing) {
      existing = { entry: other, relation, questions: [] }
      byKey.set(bucketKey, existing)
      list.push(existing)
    }
    const qKey = ownerId + '\0' + bucketKey + '\0' + pairKey(ask)
    if (!seenPairs.has(qKey)) {
      seenPairs.add(qKey)
      existing.questions.push(ask)
    }
  }

  function addRelated(
    ownerId: string,
    target: GraphEntry,
    kind: RelatedKind,
    direction: RelatedDirection,
    reason: Pair,
  ) {
    const list = related.get(ownerId)!
    const byKey = relatedLookup.get(ownerId)!
    const seen = relatedDedup.get(ownerId)!
    const bucketKey = target.id + '\0' + kind
    let existing = byKey.get(bucketKey)
    if (!existing) {
      existing = { entry: target, kind, direction, reasons: [] }
      byKey.set(bucketKey, existing)
      list.push(existing)
    } else if (existing.direction !== direction) {
      existing.direction = 'mutual'
    }
    const rKey = bucketKey + '\0' + pairKey(reason)
    if (!seen.has(rKey)) {
      seen.add(rKey)
      existing.reasons.push(reason)
    }
  }

  for (const entry of entries) {
    for (const edge of entry.needs) {
      const relation = edge.relation ?? 'prerequisite'
      if (relation !== 'prerequisite' && relation !== 'topic') {
        throw new Error(`Invalid knowledge relation: ${entry.id} → ${edge.id} (${String(relation)})`)
      }
      const target = byId.get(edge.id)
      if (!target) throw new Error('Missing knowledge target: ' + entry.id + ' → ' + edge.id)
      assertNonEmptyPair(edge.ask, `Empty knowledge question: ${entry.id} → ${edge.id}`)
      addNeighbor(
        entry.id,
        outgoing.get(entry.id)!,
        outgoingLookup.get(entry.id)!,
        outgoingDedup.get(entry.id)!,
        target,
        relation,
        edge.ask,
      )
      addNeighbor(
        target.id,
        incoming.get(target.id)!,
        incomingLookup.get(target.id)!,
        incomingDedup.get(target.id)!,
        entry,
        relation,
        edge.ask,
      )
    }

    for (const rel of entry.related ?? []) {
      if (!RELATED_KIND_SET.has(rel.kind)) {
        throw new Error(`Invalid related kind: ${entry.id} → ${rel.id} (${String(rel.kind)})`)
      }
      if (rel.id === entry.id) {
        throw new Error(`Self-referential related edge: ${entry.id} → ${entry.id}`)
      }
      const target = byId.get(rel.id)
      if (!target) throw new Error('Missing knowledge target (related): ' + entry.id + ' → ' + rel.id)
      assertNonEmptyPair(rel.reason, `Empty related reason: ${entry.id} → ${rel.id}`)

      const symmetric = rel.bidirectional ?? isSymmetricRelatedKind(rel.kind)
      addRelated(entry.id, target, rel.kind, symmetric ? 'mutual' : 'outgoing', rel.reason)
      if (rel.bidirectional !== false) {
        addRelated(target.id, entry, rel.kind, symmetric ? 'mutual' : 'incoming', rel.reason)
      }
    }
  }

  assertAcyclicNeeds(entries, outgoing)

  return { byId, outgoing, incoming, related }
}

function normalize(text: string) {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[-‐‑–—_/?？!！.,，。]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export type SearchRecord = {
  entry: GraphEntry
  title: string
  name: string
  aliases: string[]
  details: string
  allText: string
}

export function makeSearchIndex(entries: readonly GraphEntry[]): SearchRecord[] {
  return entries.map((entry) => {
    const title = normalize(entry.title.join(' '))
    const name = normalize(entry.id.split('/').at(-1) ?? '')
    const aliases = (entry.aliases ?? []).map(normalize)
    const details = normalize(
      [
        ...entry.summary,
        ...entry.group,
        ...entry.needs.flatMap((edge) => edge.ask),
        ...(entry.related ?? []).flatMap((rel) => rel.reason),
      ].join(' '),
    )
    const allText = [title, name, ...aliases, details].join(' ')
    return { entry, title, name, aliases, details, allText }
  })
}

export function searchGraphPage(
  index: readonly SearchRecord[],
  query: string,
  options: SearchOptions = {},
): SearchPage {
  const kind = options.kind ?? 'all'
  const offset = Math.max(0, Math.floor(options.offset ?? 0))
  const limit = options.limit === undefined ? Number.POSITIVE_INFINITY : Math.max(1, Math.floor(options.limit))
  const phrase = normalize(query)

  if (!phrase) {
    const filtered = kind === 'all' ? index.map((r) => r.entry) : index.filter((r) => r.entry.kind === kind).map((r) => r.entry)
    const items = filtered.slice(offset, offset + limit)
    return { total: filtered.length, items, hasMore: offset + items.length < filtered.length }
  }

  const words = phrase.split(' ')
  const hits: { entry: GraphEntry; score: number }[] = []

  for (const record of index) {
    if (kind !== 'all' && record.entry.kind !== kind) continue

    let matched = true
    for (let i = 0; i < words.length; i += 1) {
      if (!record.allText.includes(words[i])) {
        matched = false
        break
      }
    }
    if (!matched) continue

    let score = record.name === phrase || record.aliases.includes(phrase) ? 12 : 0
    for (let i = 0; i < words.length; i += 1) {
      const word = words[i]
      if (record.title.includes(word)) score += 5
      else if (record.name.includes(word) || record.aliases.some((alias) => alias.includes(word))) score += 3
      else score += 1
    }
    hits.push({ entry: record.entry, score })
  }

  hits.sort((a, b) => b.score - a.score)
  const items = hits.slice(offset, offset + limit).map((hit) => hit.entry)
  return { total: hits.length, items, hasMore: offset + items.length < hits.length }
}

/** Rank names before mentions in an explanation or the wording of an edge. */
export function searchGraph(index: readonly SearchRecord[], query: string) {
  return searchGraphPage(index, query).items
}
