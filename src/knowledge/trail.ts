import type { ConceptNode, Pair } from './model'

export type NodeIndex = ReadonlyMap<string, ConceptNode>
export type Evidence = { id: string; choice: number; ask: Pair; application?: Pair }
export type Visit = {
  id: string
  choice: number
  frame: number
  answer: number | null
  application?: Pair
  asked?: Pair
  evidence: Evidence[]
}
export type Trail = Visit[]

export function visit(id: string, asked?: Pair): Visit {
  return { id, choice: 0, frame: 0, answer: null, asked, evidence: [] }
}

export function restoreTrail(ids: readonly string[], nodes: NodeIndex, fallback: string): Trail {
  const trail: Trail = []
  const visited = new Set<string>()
  for (const id of ids) {
    const node = nodes.get(id)
    if (!node || visited.has(id)) break
    visited.add(id)
    const parent = trail.at(-1)
    const edge = parent && nodes.get(parent.id)?.needs.find(need => need.id === id)
    if (parent && !edge) break
    const next = visit(id, edge?.ask)
    if (parent && edge) {
      parent.frame = edge.fromFrame ?? 0
      next.choice = edge.choiceFor?.(parent.choice) ?? 0
      next.application = edge.apply?.(parent.choice)
    }
    trail.push(next)
  }
  return trail.length ? trail : [visit(fallback)]
}

export function descend(trail: Trail, id: string, ask: Pair, application?: Pair, choice = 0): Trail {
  if (trail.some(item => item.id === id)) return trail
  return [...trail, { ...visit(id, ask), application, choice }]
}

export function takeEvidenceBack(trail: Trail, nodes: NodeIndex): Trail {
  const child = trail.at(-1)!
  const parent = trail.at(-2)
  const childNode = nodes.get(child.id)
  if (!parent || !childNode || !child.asked || child.answer !== childNode.run(child.choice).correct) return trail
  const receipt = { id: child.id, choice: child.choice, ask: child.asked, application: child.application }
  return [...trail.slice(0, -2), {
    ...parent, answer: null,
    evidence: [...parent.evidence.filter(item => item.id !== child.id || item.ask[0] !== receipt.ask[0]), receipt],
  }]
}

