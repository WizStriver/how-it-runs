import type { GraphEntry, KnowledgeGraph, Neighbor } from '../src/knowledge/graph'
import { shardHash, type MapShard } from '../src/knowledge/neighborhood-data'

export function makeMapShards(graph: KnowledgeGraph, pageSize = 32) {
  const shards = new Map<string, MapShard>()
  function write(prefix: string, ids: string[]) {
    if (ids.length > pageSize && prefix.length < 8) {
      const children = new Map<string, string[]>()
      for (const id of ids) {
        const next = shardHash(id).slice(0, prefix.length + 1)
        const group = children.get(next)
        if (group) group.push(id)
        else children.set(next, [id])
      }
      for (const [child, group] of children) write(child, group)
      return
    }
    const shard: MapShard = { cards: {}, centers: {} }
    function remember({ id, title, group, kind, href }: GraphEntry) {
      shard.cards[id] ??= { title, group, kind, href }
      return id
    }
    function refs(neighbors: Neighbor[]) {
      return neighbors.map(({ entry, ...edge }) => ({ id: remember(entry), ...edge }))
    }
    for (const id of ids) {
      const entry = graph.byId.get(id)!
      remember(entry)
      shard.centers[id] = {
        summary: entry.summary,
        outgoing: refs(graph.outgoing.get(id)!),
        incoming: refs(graph.incoming.get(id)!),
        related: graph.related.get(id)!.map(({ entry, ...edge }) => ({ id: remember(entry), ...edge })),
      }
    }
    shards.set(prefix, shard)
  }
  write('', [...graph.byId.keys()])
  return shards
}
