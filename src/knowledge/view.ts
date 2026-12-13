import type { ComponentType } from 'react'
import type { Pair } from './model'

export type Progress = { choice: number; frame: number }
export type Explore = (id: string, ask: Pair, application?: Pair) => void
export type ViewLoader<Props extends object> = () => Promise<ComponentType<Props>>

/** Optional slots owned by the concept module. The default trace needs no registration. */
export type ExperimentView = {
  figure?: ViewLoader<{ choice: number; step: number; onExplore: Explore }>
  controls?: ViewLoader<{ choice: number; change: (choice: number) => void }>
  /** A custom scene may present its prerequisite at the step where the question arises. */
  questionsInScene?: boolean
  /** Custom scenes may animate more steps than the numerical summary. */
  steps?: readonly Pair[]
  scene?: ViewLoader<{ progress: Progress; onProgress: (p: Progress) => void; onExplore: Explore }>
}
export type Source = { href: string; label: Pair }
