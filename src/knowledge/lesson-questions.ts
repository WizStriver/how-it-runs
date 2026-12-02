import type { Bridge, LiveQuestion } from './types'

export type QuestionResult = Pick<LiveQuestion, 'check' | 'choice'>

export type LessonQuestion<C> = Bridge & {
  /** The same predicate controls visibility and deep-link frame selection. */
  when: (context: C) => boolean
  resolve: (context: C) => QuestionResult
  /** Lower numbers are offered first. Ties retain declaration order. */
  order?: (context: C) => number
}

export function defineLessonQuestions<C>(definitions: readonly LessonQuestion<C>[]) {
  return {
    edges: definitions.map(({ id, ask }): Bridge => ({ id, ask })),
    at(context: C): LiveQuestion[] {
      return definitions
        .filter((item) => item.when(context))
        .sort((a, b) => (a.order?.(context) ?? 0) - (b.order?.(context) ?? 0))
        .map((item) => ({ id: item.id, ask: item.ask, ...item.resolve(context) }))
    },
    locate(id: string, frameCount: number, contextAt: (frame: number) => C): number {
      const candidates = definitions.filter((item) => item.id === id)
      if (!candidates.length) return -1
      for (let step = 0; step < frameCount; step++) {
        const context = contextAt(step)
        if (candidates.some((item) => item.when(context))) return step
      }
      return -1
    },
  }
}
