import { useCallback, useEffect, useState } from 'react'

/** Browsers report traversals; the caller also refreshes after writing its own history state. */
export function useReaderLocation<T>(read: () => T) {
  const [route, setRoute] = useState(read)
  const refresh = useCallback(() => setRoute(read()), [read])
  useEffect(() => {
    window.addEventListener('popstate', refresh)
    window.addEventListener('hashchange', refresh)
    return () => {
      window.removeEventListener('popstate', refresh)
      window.removeEventListener('hashchange', refresh)
    }
  }, [refresh])
  return [route, refresh] as const
}
