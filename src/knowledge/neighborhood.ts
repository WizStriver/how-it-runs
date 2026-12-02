import { shardLoaders } from './generated/map-shards'
import { readNeighborhood, shardHash, type MapShard } from './neighborhood-data'

export type { Neighborhood } from './neighborhood-data'

const loaders: Record<string, () => Promise<{ default: unknown }>> = shardLoaders

export async function loadNeighborhood(id: string) {
  const hash = shardHash(id)
  for (let length = 0; length <= hash.length; length++) {
    const key = hash.slice(0, length)
    if (Object.hasOwn(loaders, key)) {
      const { default: data } = await loaders[key]()
      return readNeighborhood(data as MapShard, id)
    }
  }
  return undefined
}
