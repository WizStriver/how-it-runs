import type { Pair } from '../lessons/attention-paper/types'

export type { PaperNode, Pair } from '../lessons/attention-paper/types'

/** A prerequisite concept ID and the concrete question this lesson takes there. */
export type Bridge = { id: string; ask: Pair }
export type LessonEdges = Record<string, Bridge[]>
export type ReturnCheck = {
  question: Pair
  answers: Pair[]
  correct: number
  reason: Pair
}
export type LiveQuestion = Bridge & {
  /** Preferred initial preset in the child, when it corresponds to the parent example. */
  choice?: number
  check: ReturnCheck
}
