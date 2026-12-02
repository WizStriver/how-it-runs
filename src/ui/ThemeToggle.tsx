import { useEffect, useLayoutEffect, useState } from 'react'
import { useLanguage } from '../i18n/Language'
import { Icon } from './Icon'

type Theme = 'light' | 'dark'
const storageKey = 'how-it-runs.theme'

function savedTheme(): Theme {
  try {
    const value = localStorage.getItem(storageKey)
    return value === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function ThemeToggle() {
  const { t } = useLanguage()
  const [theme, setTheme] = useState(savedTheme)
  const next = theme === 'light' ? 'dark' : 'light'

  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(root).backgroundColor)
  }, [theme])

  useEffect(() => {
    function syncPreference(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) setTheme(savedTheme())
    }
    window.addEventListener('storage', syncPreference)
    return () => window.removeEventListener('storage', syncPreference)
  }, [])

  function toggle() {
    setTheme(next)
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
