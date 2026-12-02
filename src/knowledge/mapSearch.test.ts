import assert from 'node:assert/strict'
import test from 'node:test'
import type { SearchPage } from './graph'
import { searchCatalog, type SearchRequest, type SearchResponse } from './mapSearch'

test('the search client matches concurrent responses, isolates bad requests and rebuilds after worker failure', async () => {
  const workers: TestWorker[] = []
  class TestWorker {
    requests: SearchRequest[] = []
    terminated = false
    onerror?: (event: { message: string }) => void
    onmessage?: (event: { data: SearchResponse }) => void
    onmessageerror?: () => void
    constructor() { workers.push(this) }
    postMessage(request: SearchRequest) { this.requests.push(request) }
    terminate() { this.terminated = true }
  }

  const original = Object.getOwnPropertyDescriptor(globalThis, 'Worker')
  Object.defineProperty(globalThis, 'Worker', { configurable: true, value: TestWorker })
  const options = { kind: 'all', limit: 12 } as const
  const page = (total: number): SearchPage => ({ total, items: [], hasMore: false })
  try {
    const a = searchCatalog('first', options)
    const b = searchCatalog('second', options)
    const worker = workers[0]
    assert.equal(workers.length, 1)
    const [first, second] = worker.requests
    assert.deepEqual([first.query, second.query], ['first', 'second'])
    worker.onmessage!({ data: { id: second.id, page: page(2) } })
    worker.onmessage!({ data: { id: first.id, page: page(1) } })
    assert.deepEqual(await Promise.all([a, b]), [page(1), page(2)])

    const invalid = searchCatalog('invalid', options)
    const valid = searchCatalog('valid', options)
    worker.onmessage!({ data: { id: worker.requests[2].id, error: 'invalid request' } })
    worker.onmessage!({ data: { id: worker.requests[3].id, page: page(3) } })
    await assert.rejects(invalid, /invalid request/)
    assert.deepEqual(await valid, page(3))

    const failed = Promise.allSettled([searchCatalog('a', options), searchCatalog('b', options)])
    worker.onerror!({ message: 'module could not load' })
    assert.ok(worker.terminated)
    assert.ok((await failed).every(r => r.status === 'rejected' && /could not load/.test(r.reason.message)))

    const retry = searchCatalog('retry', options)
    const replacement = workers[1]
    worker.onmessageerror!()
    assert.equal(replacement.terminated, false)
    replacement.onmessage!({ data: { id: replacement.requests[0].id, page: page(4) } })
    assert.deepEqual(await retry, page(4))
    replacement.onmessageerror!()
    assert.ok(replacement.terminated)
  } finally {
    if (original) Object.defineProperty(globalThis, 'Worker', original)
    else Reflect.deleteProperty(globalThis, 'Worker')
  }
})

