import { useEffect, useLayoutEffect, useRef, useState } from 'react'

function scope() {
  return location.hash.slice(1).split('?')[0] || 'vector-search'
}

type InputSnapshot = { scope: string; values: Record<string, unknown> }
let pending: InputSnapshot | undefined

export function flushLessonInputs() {
  const update = pending
  pending = undefined
  if (!update || update.scope !== scope()) return
  const previous = history.state?.lessonInputs as InputSnapshot | undefined
  const values = {
    ...(previous?.scope === update.scope ? previous.values : {}),
    ...update.values,
  }
  history.replaceState(
    { ...history.state, lessonInputs: { scope: update.scope, values } },
    '',
  )
}

/** Keep the original controls with this browser history entry, including a reload during a detour. */
export function useLessonState<T>(key: string | null, initial: T | (() => T)) {
  const origin = useRef(scope()).current
  function saved(): { value: T } | undefined {
    const entry = history.state?.lessonInputs as InputSnapshot | undefined
    if (key && entry?.scope === origin && Object.hasOwn(entry.values, key))
      return { value: entry.values[key] as T }
  }
  const [value, setValue] = useState<T>(() => {
    const existing = saved()
    if (existing) return existing.value
    return typeof initial === 'function' ? (initial as () => T)() : initial
  })
  useLayoutEffect(() => {
    if (!key || scope() !== origin) return
    if (pending?.scope !== origin) pending = { scope: origin, values: {} }
    pending.values[key] = value
    queueMicrotask(flushLessonInputs)
  }, [key, origin, value])
  useEffect(() => {
    if (!key) return
    function restore() {
      if (scope() !== origin) return
      const existing = saved()
      if (existing) setValue(existing.value)
    }
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [origin, key])
  return [value, setValue] as const
}
