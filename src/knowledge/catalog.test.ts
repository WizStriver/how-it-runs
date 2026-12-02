import assert from 'node:assert/strict'
import test from 'node:test'
import { createConceptCatalog } from './catalog'
import { encoderNode } from './encoder'

test('a trail loads only its owning packs, coalesces concurrent requests and retries a failed load', async () => {
  let requests = 0, otherRequests = 0
  const catalog = createConceptCatalog({ [encoderNode.id]: 'vector', other: 'book' }, {
    vector: async () => {
      requests++
      if (requests === 1) throw new Error('temporary failure')
      return [encoderNode]
    },
    book: async () => { otherRequests++; return [] },
  })
  assert.equal(await catalog.getConcept('constructor'), undefined)
  await assert.rejects(catalog.getConcepts([encoderNode.id, encoderNode.id]), /temporary failure/)
  const [result, node] = await Promise.all([
    catalog.getConcepts(['unknown', encoderNode.id, encoderNode.id]),
    catalog.getConcept(encoderNode.id),
  ])
  assert.deepEqual([...result.keys()], [encoderNode.id])
  assert.equal(result.get(encoderNode.id), node)
  assert.equal(await catalog.getConcept(encoderNode.id), encoderNode)
  assert.equal(requests, 2)
  assert.equal(otherRequests, 0)
})
