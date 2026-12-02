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
export interface RegisteredLesson {
  series?: { id: string; name: Bilingual; description?: Bilingual }
  id: string
  copy: Record<Locale, Omit<LessonInfo, 'id'>>
  View: LazyExoticComponent<ComponentType<{ lesson: LessonInfo }>>
}
