import type { GraphEntry, Neighbor, RelatedNeighbor } from './graph'
import type { Pair } from './model'

export type Neighborhood = { entry: GraphEntry; outgoing: Neighbor[]; incoming: Neighbor[]; related: RelatedNeighbor[] }
type Card = Pick<GraphEntry, 'title' | 'group' | 'kind' | 'href'>
type EdgeRef = Omit<Neighbor, 'entry'> & { id: string }
type RelatedRef = Omit<RelatedNeighbor, 'entry'> & { id: string }
export type MapShard = {
  cards: Record<string, Card>
  centers: Record<string, { summary: Pair; outgoing: EdgeRef[]; incoming: EdgeRef[]; related: RelatedRef[] }>
}

/** Prefix partitioning keeps other buckets stable as an individual bucket grows. */
export function shardHash(id: string) {
  let hash = 2166136261
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 16777619)
  return (hash >>> 0).toString(16).padStart(8, '0')
}

export function readNeighborhood(shard: MapShard, id: string): Neighborhood | undefined {
  if (!Object.hasOwn(shard.centers, id)) return undefined
  const center = shard.centers[id]
  const card = (key: string, summary: Pair = ['', '']): GraphEntry =>
    ({ ...shard.cards[key], id: key, summary, needs: [] })
  const neighbors = (refs: EdgeRef[]): Neighbor[] =>
    refs.map(({ id: key, ...edge }) => ({ ...edge, entry: card(key) }))
  return {
    entry: card(id, center.summary),
    outgoing: neighbors(center.outgoing),
    incoming: neighbors(center.incoming),
    related: center.related.map(({ id: key, ...edge }) => ({ ...edge, entry: card(key) })),
  }
}
