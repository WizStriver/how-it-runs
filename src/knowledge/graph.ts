import type { Pair } from '../lessons/attention-paper/types'

export type Relation = 'prerequisite' | 'topic'
export type GraphEdge = { id: string; ask: Pair; relation?: Relation }
export type GraphEntry = {
  id: string
  title: Pair
  summary: Pair
  group: Pair
  kind: 'lesson' | 'concept'
  href: string
  aliases?: readonly string[]
  needs: readonly GraphEdge[]
}

export type Neighbor = { entry: GraphEntry; relation: Relation; questions: Pair[] }
export const firstMapEntry = 'lesson/vector-search'
export const mapHref = (id: string) => '#knowledge-map/' + id

/** Open the question inside its source experiment so its answer can be brought back. */
export function studyHref(source: GraphEntry, target: GraphEntry, relation: Relation, questionCount: number) {
  if (relation !== 'prerequisite' || target.kind !== 'concept' || questionCount !== 1) return null
  const child = target.id.slice('concept/'.length)
  if (source.kind === 'lesson') return source.href + '?study=' + child
  if (source.href.startsWith('#transformer-paper/')) return source.href + '/' + child
  return source.href + '?study=' + source.id.slice('concept/'.length) + '/' + child
}

/** A URL addresses the same node regardless of the interface language. */
export function mapSelection(hash: string) {
  if (hash === '#knowledge-map' || hash === '#knowledge-map/') return firstMapEntry
  return hash.startsWith('#knowledge-map/') ? hash.slice('#knowledge-map/'.length) : ''
}

export function buildGraph(entries: readonly GraphEntry[]) {
  const byId = new Map<string, GraphEntry>()
  const outgoing = new Map<string, Neighbor[]>()
  const incoming = new Map<string, Neighbor[]>()
  for (const entry of entries) {
    if (byId.has(entry.id)) throw new Error('Duplicate knowledge entry: ' + entry.id)
    byId.set(entry.id, entry)
    outgoing.set(entry.id, [])
    incoming.set(entry.id, [])
  }

  function addNeighbor(neighbors: Neighbor[], entry: GraphEntry, edge: GraphEdge) {
    const relation = edge.relation ?? 'prerequisite'
    const existing = neighbors.find(other => other.entry.id === entry.id && other.relation === relation)
    if (existing) {
      if (!existing.questions.some(q => q[0] === edge.ask[0] && q[1] === edge.ask[1])) existing.questions.push(edge.ask)
    } else {
      neighbors.push({ entry, relation, questions: [edge.ask] })
    }
  }
  for (const entry of entries) {
    for (const edge of entry.needs) {
      const target = byId.get(edge.id)
      if (!target) throw new Error('Missing knowledge target: ' + entry.id + ' → ' + edge.id)
      addNeighbor(outgoing.get(entry.id)!, target, edge)
      addNeighbor(incoming.get(target.id)!, entry, edge)
    }
  }
  return { byId, outgoing, incoming }
}

function normalize(text: string) {
  return text.normalize('NFKC').toLowerCase().replace(/[-‐‑–—_/?？!！.,，。]+/g, ' ').replace(/\s+/g, ' ').trim()
}

export function makeSearchIndex(entries: readonly GraphEntry[]) {
  return entries.map(entry => {
    const title = normalize(entry.title.join(' '))
    const name = normalize(entry.id.split('/').at(-1) ?? '')
    const aliases = (entry.aliases ?? []).map(normalize)
    const details = normalize([...entry.summary, ...entry.group, ...entry.needs.flatMap(edge => edge.ask)].join(' '))
    return { entry, title, name, aliases, details }
  })
}

/** Rank names before mentions in an explanation or the wording of an edge. */
export function searchGraph(index: ReturnType<typeof makeSearchIndex>, query: string) {
  const phrase = normalize(query)
  if (!phrase) return index.map(record => record.entry)
  const words = phrase.split(' ')
  return index.flatMap(record => {
    let score = record.name === phrase || record.aliases.includes(phrase) ? 12 : 0
    for (const word of words) {
      if (record.title.includes(word)) score += 5
      else if (record.name.includes(word) || record.aliases.some(alias => alias.includes(word))) score += 3
      else if (record.details.includes(word)) score += 1
      else return []
    }
    return [{ entry: record.entry, score }]
  }).sort((a,b) => b.score - a.score).map(hit => hit.entry)
}

