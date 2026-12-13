import type { ExperimentView, Source } from './view'
import type { FirstLook } from './firstLook'

export type Pair = readonly [string, string]
export type Reading = {
  label: Pair
  value: string
  valueZh?: string
  /** Fraction of the displayed scale, between 0 and 1. */
  magnitude?: number
}
export type Heatmap = {
  rows: Pair[]
  columns: Pair[]
  /** A null cell is a forbidden connection. */
  cells: (number | null)[][]
}
export type Frame = { title: Pair; detail: Pair; rows: Reading[]; heatmap?: Heatmap; dials?: { label: Pair; radians: number }[] }
export type Run = {
  frames: Frame[]
  question: Pair
  answers: Pair[]
  correct: number
  reason: Pair
}
export type ConceptNode = {
  firstLook?: FirstLook
  reviewFrame?: (choice: number) => number | undefined
  view?: ExperimentView
  sources?: readonly Source[]
  id: string
  title: Pair
  section: string
  intro: Pair
  control: Pair
  options: Pair[]
  run: (choice: number) => Run
  needs: { id: string; ask: Pair; fromFrame?: number; choiceFor?: (parentChoice: number) => number; apply?: (parentChoice: number) => Pair }[]
}

export type PaperNode = ConceptNode

/** Follow a wrong answer to the evidence for this input, by default the final comparison. */
export function reviewTarget(node: ConceptNode, choice: number, run: Run) {
  const steps = node.view?.steps
  const frameCount = steps?.length ?? run.frames.length
  const reviewIndex = node.reviewFrame?.(choice) ?? frameCount - 1
  const reviewTitle = steps ? steps[reviewIndex] : run.frames[reviewIndex].title
  return { frameCount, reviewIndex, reviewTitle }
}
