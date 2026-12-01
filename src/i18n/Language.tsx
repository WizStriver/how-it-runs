import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  type ReactNode,
} from 'react'
import { localeStorageKey, type Locale } from './locale'

const languages = {
  en: (english: string, _chinese: string) => english,
  'zh-CN': (_english: string, chinese: string) => chinese,
}
interface Language {
  locale: Locale
  setLocale: (locale: Locale) => void
  t: (english: string, chinese: string) => string
}
const LanguageContext = createContext<Language | null>(null)

function initialLocale(): Locale {
  try {
    return localStorage.getItem(localeStorageKey) === 'zh-CN' ? 'zh-CN' : 'en'
  } catch {
    return 'en'
  }
}
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setSelected] = useState<Locale>(initialLocale)
  useLayoutEffect(() => {
    document.documentElement.lang = locale
  }, [locale])
  function setLocale(next: Locale) {
    setSelected(next)
    try {
      localStorage.setItem(localeStorageKey, next)
    } catch {
      /* Switching also works without storage. */
    }
  }
  return (
    <LanguageContext.Provider
      value={{ locale, setLocale, t: languages[locale] }}
    >
      {children}
    </LanguageContext.Provider>
  )
}
export function useLanguage() {
  const value = useContext(LanguageContext)
  if (!value) throw new Error('LanguageProvider is required')
  return value
}
