import type { Scalar } from './types'

/** One operation already evaluated in the lesson's own calculation. */
export type Panel = { name: string; cells: number[][]; active?: number[] }
export type SourceProbe = {
  label: string
  initial?: number
  choices: {
    name: string
    rows: Operation[]
    products?: { input:number; weight:number }[]
  }[]
}

export type Operation = { label: string; input: string; result: Scalar }

export function op(label: string, input: string, result: Scalar): Operation {
  return { label, input, result }
}

// Keep tiny nonzero gradients visible. Never feed display rounding back into the lesson.
export function fmt(value: number) {
  const magnitude = Math.abs(value)
  return magnitude > 0 && (magnitude < 0.0001 || magnitude >= 1e6)
    ? value.toExponential(3)
    : String(Number(value.toPrecision(5)))
}

export function sumTerms(values: readonly number[]) {
  return values.map((x, i) => i === 0 ? fmt(x) : x < 0 ? ' − ' + fmt(-x) : ' + ' + fmt(x)).join('')
}
