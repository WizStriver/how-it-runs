import { restoreTrail, visit, type NodeIndex, type Trail } from '../../knowledge/trail'
export { descend, takeEvidenceBack, visit, type NodeIndex, type Trail, type Visit } from '../../knowledge/trail'

export const paperRoute = 'transformer-paper'
export const opening = 'translation'

export function pathFor(trail: Trail) {
  if (trail.length === 1 && trail[0].id === opening) return '#' + paperRoute
  return '#' + paperRoute + '/' + trail.map(item => item.id).join('/')
}

export function trailFromPath(hash: string, nodes: NodeIndex): Trail {
  const [route, ...ids] = hash.slice(1).split('/')
  if (route !== paperRoute || !ids.length) return [visit(opening)]
  return restoreTrail(ids, nodes, opening)
}
