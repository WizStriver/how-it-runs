import type {
  Frame as BaseFrame,
  Knob,
  Pair,
  Translate,
} from '../nielsen/types'
export type { Knob, Pair, Translate } from '../nielsen/types'

export interface Frame extends BaseFrame {
  detail?: { title: string; body: string }
  sampleView?: { prefix: string; label: string; empty: string }
  // The calculation can also expose the intermediate values as a reading sequence.
  trail?: { label: string; value: string }[]
}
export interface Experiment {
  controls: Knob[]
  frames: (parameters: number[], t: Translate, inspected?: Record<number, number>, position?: number) => Frame[]
  challenge: Pair
  answer: Pair
}
