import { makeSearchIndex, searchGraphPage } from './graph'
import type { SearchRequest, SearchResponse } from './mapSearch'
import { graphEntries } from './metadata'

const index = makeSearchIndex(graphEntries)

self.onmessage = ({ data }: MessageEvent<SearchRequest>) => {
  const { id, query, options } = data
  let response: SearchResponse
  try {
    const result = searchGraphPage(index, query, options)
    const items = result.items.map(({ id, title, summary, group, kind, href }) =>
      ({ id, title, summary, group, kind, href, needs: [] }),
    )
    response = { id, page: { ...result, items } }
  } catch (error) {
    response = { id, error: error instanceof Error ? error.message : String(error) }
  }
  self.postMessage(response)
}

