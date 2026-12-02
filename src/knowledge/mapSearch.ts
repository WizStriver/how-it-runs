import type { SearchPage } from './graph'

type CatalogOptions = { kind: 'all' | 'concept' | 'lesson'; limit: number }
export type SearchRequest = { id: number; query: string; options: CatalogOptions }
export type SearchResponse = { id: number; page: SearchPage } | { id: number; error: string }

let active: Worker | undefined
let nextId = 0
const pending = new Map<number, { resolve: (value: SearchPage) => void; reject: (error: Error) => void }>()

function discard(worker: Worker, error: Error) {
  if (worker !== active) return
  active = undefined
  worker.terminate()
  for (const request of pending.values()) request.reject(error)
  pending.clear()
}

function getWorker(): Worker {
  if (active) return active
  const worker = new Worker(new URL('./map-search.worker.ts', import.meta.url), {
    type: 'module',
    name: 'knowledge-map-search',
  })
  active = worker
  worker.onmessage = ({ data }: MessageEvent<SearchResponse>) => {
    if (worker !== active) return
    const request = pending.get(data.id)
    if (!request) return
    pending.delete(data.id)
    if ('page' in data) request.resolve(data.page)
    else request.reject(new Error(data.error))
  }
  worker.onerror = event => discard(worker, new Error(event.message || 'Could not load the search worker.'))
  worker.onmessageerror = () => discard(worker, new Error('Could not read the search worker response.'))
  return worker
}

/** The catalog and its text index are loaded off the main thread on the first request. */
export async function searchCatalog(query: string, options: CatalogOptions): Promise<SearchPage> {
  const worker = getWorker()
  const id = ++nextId
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    try {
      worker.postMessage({ id, query, options } satisfies SearchRequest)
    } catch (error) {
      pending.delete(id)
      reject(error)
    }
  })
}

