import assert from 'node:assert/strict'
import test from 'node:test'
import { buildGraph, type GraphEntry } from './graph'
import { graphEntries } from './metadata'
import { loadNeighborhood } from './neighborhood'
import { readNeighborhood, shardHash } from './neighborhood-data'
import { makeMapShards } from '../../scripts/map-shards'

test('every generated neighborhood preserves the live graph and both directions of cross-subject links', async () => {
  const graph = buildGraph(graphEntries)
  const refs = <T extends { entry: GraphEntry }>(items: T[]) =>
    items.map(({ entry, ...edge }) => ({ ...edge, id: entry.id, href: entry.href, title: entry.title, group: entry.group, kind: entry.kind }))
  for (const entry of graphEntries) {
    const neighborhood = await loadNeighborhood(entry.id)
    assert.ok(neighborhood, entry.id)
    assert.deepEqual(neighborhood.entry.summary, entry.summary)
    assert.deepEqual(refs(neighborhood.outgoing), refs(graph.outgoing.get(entry.id)!))
    assert.deepEqual(refs(neighborhood.incoming), refs(graph.incoming.get(entry.id)!))
    assert.deepEqual(refs(neighborhood.related), refs(graph.related.get(entry.id)!))
  }
  assert.equal(await loadNeighborhood('concept/unknown-entry'), undefined)
})

test('a growing 10k-entry catalog divides into bounded neighborhoods without a global ID lookup', () => {
  const entries: GraphEntry[] = Array.from({ length: 10000 }, (_, i) => ({
    id: 'concept/scale-' + i, kind: 'concept', title: ['Node ' + i, '节点 ' + i],
    summary: ['Details', '详情'], href: '#concept/scale-' + i, group: ['Scale', '规模'],
    needs: i ? [{ id: 'concept/scale-' + (i - 1), ask: ['Why?', '为什么？'] }] : [],
  }))
  const shards = makeMapShards(buildGraph(entries))
  assert.ok(shards.size > 1)
  let count = 0
  for (const [prefix, shard] of shards) {
    const ids = Object.keys(shard.centers)
    assert.ok(ids.length <= 32)
    count += ids.length
    for (const id of ids) assert.ok(shardHash(id).startsWith(prefix))
  }
  assert.equal(count, entries.length)
  const last = entries.at(-1)!.id
  const shard = [...shards].find(([prefix]) => shardHash(last).startsWith(prefix))![1]
  assert.equal(readNeighborhood(shard, last)?.outgoing[0].entry.id, entries.at(-2)!.id)
})
