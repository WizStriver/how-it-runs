import type { ComponentType, LazyExoticComponent } from 'react'
import type { Locale } from '../i18n/locale'
type Bilingual = Record<Locale, string>

export interface LessonInfo {
  id: string
  category: string
  topic: string
  title: string
  summary: string
}
export interface CatalogSection {
  id: string
  name: Bilingual
}

export interface RegisteredLesson {
  catalogHint?: Bilingual
  series?: CatalogSection & { description?: Bilingual; collapsibleSections?: boolean }
  section?: CatalogSection
  id: string
  copy: Record<Locale, Omit<LessonInfo, 'id'>>
  View: LazyExoticComponent<ComponentType<{ lesson: LessonInfo }>>
}
