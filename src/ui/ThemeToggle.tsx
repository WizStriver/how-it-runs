import { useEffect, useLayoutEffect, useState } from 'react'
import { useLanguage } from '../i18n/Language'
import { Icon } from './Icon'

type Theme = 'light' | 'dark'
const storageKey = 'how-it-runs.theme'
const system = window.matchMedia('(prefers-color-scheme: dark)')

function savedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(storageKey)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

export function ThemeToggle() {
  const { t } = useLanguage()
  const [preference, setPreference] = useState(savedTheme)
  const [systemDark, setSystemDark] = useState(() => system.matches)
  const theme = preference ?? (systemDark ? 'dark' : 'light')
  const next = theme === 'light' ? 'dark' : 'light'

  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(root).backgroundColor)
  }, [theme])

  useEffect(() => {
    function syncSystem() { setSystemDark(system.matches) }
    function syncPreference(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) setPreference(savedTheme())
    }
    system.addEventListener('change', syncSystem)
    window.addEventListener('storage', syncPreference)
    syncSystem()
    return () => {
      system.removeEventListener('change', syncSystem)
      window.removeEventListener('storage', syncPreference)
    }
  }, [])

  function toggle() {
    setPreference(next)
    try {
      localStorage.setItem(storageKey, next)
    } catch {
      // Keep the current tab usable when storage is unavailable.
    }
  }

  return <button type="button" className="theme-toggle" onClick={toggle}
    aria-label={next === 'dark' ? t('Switch to dark theme', '切换到夜间主题') : t('Switch to light theme', '切换到日间主题')}>
    <Icon name={next === 'dark' ? 'moon' : 'sun'} size={19} />
  </button>
}
