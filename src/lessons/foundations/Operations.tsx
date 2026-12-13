import { useState, type ReactNode } from 'react'
import { useLanguage } from '../../i18n/Language'
import './operations.css'

export interface Operation {
  label: string
  work: string
  result: string
}
export const op = (label: string, work: string, result: string): Operation => ({ label, work, result })
export const n = (x: number, places = 4) =>
  x !== 0 && Math.abs(x) < 10 ** -places ? x.toExponential(2) : String(Number(x.toFixed(places)))
export const vec = (xs: readonly number[]) => '[' + xs.map(x => n(x)).join(', ') + ']'
export const sum = (xs: readonly number[]) => xs.reduce((s, v) => s + v, 0)
const factor = (x: number) => x < 0 ? '(' + n(x) + ')' : n(x)
export const times = (a: number, b: number) => `${factor(a)} × ${factor(b)}`

/** Keep operands visible as the reader walks either direction through a calculation. */
export function Operations({
  label, steps, initial = 0, active, onInspect, render,
}: {
  label: string
  steps: readonly Operation[]
  initial?: number
  active?: number
  onInspect?: (index: number) => void
  render?: (index: number) => ReactNode
}) {
  const { t } = useLanguage()
  const [cursor, setCursor] = useState(initial)
  const index = Math.min(steps.length - 1, active ?? cursor)
  const item = steps[index]
  if (!item) return null
  return (
    <section className="lang-op" aria-label={label}>
      <div className="lang-op-title">{label}</div>
      {steps.length > 1 && (
        <div className="lang-op-picks" role="group" aria-label={t('Inspect one operation', '逐项查看')}>
          {steps.map(({ label: name }, i) => (
            <button type="button" key={i} aria-pressed={i === index}
              aria-label={t('Inspect ', '查看 ') + (i + 1) + ' · ' + name}
              onClick={() => { onInspect?.(i); setCursor(i) }}
              onKeyDown={event => {
                if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
                event.preventDefault()
                const next = Math.max(0, Math.min(steps.length - 1, i + (event.key === 'ArrowRight' ? 1 : -1)))
                const button = event.currentTarget.parentElement!.querySelectorAll('button')[next]
                button.focus()
                button.click()
              }}>
              {name}
            </button>
          ))}
        </div>
      )}
      {render?.(index)}
      <div aria-live="polite" aria-atomic="true">
        <div className="lang-op-line" key={item.work + index}>
          <code>{item.work}</code>
          <strong>→ {item.result}</strong>
        </div>
      </div>
    </section>
  )
}


export function shareSteps(names: readonly string[], scores: readonly number[], temperature = 1) {
  const top = Math.max(...scores)
  const tickets = scores.map(x => Math.exp((x - top) / temperature))
  const total = sum(tickets)
  return names.map((label, i) => op(label,
    `exp((${n(scores[i])} − (${n(top)})) / ${n(temperature)}) ≈ ${n(tickets[i])}`,
    `${n(tickets[i])} ÷ ${n(total)} ≈ ${n(100 * tickets[i] / total, 2)}%`))
}

export function runningDot(names: readonly string[], left: readonly number[], right: readonly number[]) {
  let total = 0
  return names.map((label, i) => {
    const prev = total
    total += left[i] * right[i]
    return op(label, `${n(prev)} + ${times(left[i], right[i])}`, n(total))
  })
}
