import type { Pair, PaperNode } from './types'

export const paperRoute = 'transformer-paper'
export const opening = 'translation'
export type NodeIndex = ReadonlyMap<string, PaperNode>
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

export function pathFor(trail: Trail) {
  if (trail.length === 1 && trail[0].id === opening) return '#' + paperRoute
  return '#' + paperRoute + '/' + trail.map(item => item.id).join('/')
}

export function trailFromPath(hash: string, nodes: NodeIndex): Trail {
  const [route, ...ids] = hash.slice(1).split('/')
  if (route !== paperRoute || !ids.length) return [visit(opening)]
  const trail: Trail = []
  for (const id of ids) {
    const node = nodes.get(id)
    if (!node || trail.some(item => item.id === id)) break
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
  return trail.length ? trail : [visit(opening)]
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

