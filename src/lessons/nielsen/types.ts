export type Pair = readonly [string, string]
export type Translate = (en: string, zh: string) => string
export type Scalar = string | number

export type Figure =
  | { kind: 'bars'; label: string; labels: string[]; values: number[] }
  | {
      kind: 'lines'
      xLabel: string
      yLabel: string
      x: number[]
      xTicks?: number[]
      series: { name: string; values: number[] }[]
      focus?: number
    }
  | {
      kind: 'grid'
      label: string
      values: number[][]
      rowLabels?: string[]
      columnLabels?: string[]
      activeLegend?: string
      active?: [number, number][]
    }
  | { kind: 'table'; head: string[]; rows: Scalar[][]; highlight?: number }
  | {
      kind: 'network'
      label: string
      layers: number[][]
      weights?: number[][][]
      direction?: 'forward' | 'backward'
      activeLayer?: number
    }

export interface Frame {
  title: string
  body: string
  formula: string
  strip?: import('./working').Panel[]
  figure: Figure
  work?: readonly import('./working').Operation[]
  probe?: import('./working').SourceProbe
}
export interface Knob {
  label: Pair
  min: number
  max: number
  step: number
  initial: number
  options?: Pair[]
  sweep?: { label: Pair; frame: number }
}
export interface Unit {
  slug: string
  chapter: number
  title: Pair
  intro: Pair
  sections: string[]
  controls: Knob[]
  frames: (parameters: number[], t: Translate) => Frame[]
  challenge: Pair
  answer: Pair
}
export const n = (x: number, digits = 3) => Number(x.toFixed(digits))
export const sigmoid = (x: number) => 1 / (1 + Math.exp(-x))
