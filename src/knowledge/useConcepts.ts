import { useEffect, useMemo, useReducer, useState, useSyncExternalStore } from 'react'
import type { ConceptNode } from './model'
import type { NodeIndex, Trail } from '../lessons/attention-paper/notebook'

const loaded = new Map<string, ConceptNode | undefined>()
const empty: NodeIndex = new Map()
let revision = 0
const listeners = new Set<() => void>()
const snapshot = () => revision
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function idsForTrail(trail?: Trail): string[] {
  if (!trail?.length) return []
  return [...trail.map(v => v.id), ...trail.at(-1)!.evidence.map(v => v.id)]
}

/** Resolve just this route. Absence is a completed lookup; a rejected pack remains retryable. */
export function useConcepts(ids: readonly string[], local: NodeIndex = empty) {
  const key = JSON.stringify([...new Set(ids)].sort())
  const selection = useMemo(() => JSON.parse(key) as string[], [key])
  const [attempt, retry] = useReducer(n => n + 1, 0)
  const version = useSyncExternalStore(subscribe, snapshot)
  const [failed, setFailed] = useState<{ key: string; attempt: number }>()
  useEffect(() => {
    const missing = selection.filter(id => !local.has(id) && !loaded.has(id))
    if (!missing.length) return
    let active = true
    import('./catalog').then(catalog => catalog.getConcepts(missing)).then(result => {
      const fresh = missing.filter(id => !loaded.has(id))
      if (!fresh.length) return
      for (const id of fresh) loaded.set(id, result.get(id))
      revision++
      listeners.forEach(listener => listener())
    }, () => { if (active) setFailed({ key, attempt }) })
    return () => { active = false }
  }, [key, selection, local, attempt])
  const { nodes, ready } = useMemo(() => {
    const found = new Map(local)
    for (const id of selection) {
      const node = loaded.get(id)
      if (node) found.set(id, node)
    }
    return { nodes: found, ready: selection.every(id => local.has(id) || loaded.has(id)) }
  }, [local, selection, version])
  return { nodes, ready, retry: failed?.key === key && failed.attempt === attempt ? retry : undefined }
}
