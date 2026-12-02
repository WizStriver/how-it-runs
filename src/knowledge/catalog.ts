import { owners, loaders } from './generated/loaders'
import type { ConceptNode } from './model'

export function createConceptCatalog(
  ownership: Readonly<Record<string, string>>,
  load: Readonly<Record<string, () => Promise<readonly ConceptNode[]>>>,
) {
  const pending = new Map<string, Promise<Map<string, ConceptNode>>>()
  function loadPack(key: string) {
    let result = pending.get(key)
    if (!result) {
      result = Promise.resolve().then(() => load[key]()).then(nodes =>
        new Map(nodes.map(node => [node.id, node])),
      ).catch((error: unknown) => {
        pending.delete(key)
        throw error
      })
      pending.set(key, result)
    }
    return result
  }
  async function getConcept(id: string) {
    if (!Object.hasOwn(ownership, id)) return undefined
    return (await loadPack(ownership[id])).get(id)
  }
  async function getConcepts(ids: Iterable<string>) {
    const result = new Map<string, ConceptNode>()
    const wanted = [...new Set(ids)]
    const nodes = await Promise.all(wanted.map(getConcept))
    nodes.forEach((node, index) => { if (node) result.set(wanted[index], node) })
    return result
  }
  return { getConcept, getConcepts }
}

export const { getConcept, getConcepts } = createConceptCatalog(owners, loaders)
