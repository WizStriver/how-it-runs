import type { ReactNode } from 'react'
import { useLanguage } from '../../i18n/Language'
import { n } from '../foundations/Operations'
import { forward } from './model'

export type Run = ReturnType<typeof forward>
export interface SceneProps {
  run: Run
  tokens: string[]
  step: number
  row: number
  head: number
  keyIndex: number
  inspected: number
}
export function num(n: number, digits = 2) {
  const rounded = Number(n.toFixed(digits))
  return String(Object.is(rounded, -0) ? 0 : rounded)
}
export const pct = (value: number) => n(value * 100, 2) + '%'

export function Vector({
  label,
  values,
  accent = false,
  activeCoordinate,
  digits = 2,
}: {
  label: string
  values: readonly number[]
  accent?: boolean
  activeCoordinate?: number | readonly number[]
  digits?: number
}) {
  return (
    <div className={'tf-vector' + (accent ? ' accent' : '')}>
      <span>{label}</span>
      <div className="tf-coordinates">
        {values.map((value, i) => (
          <b key={i} aria-current={(Array.isArray(activeCoordinate) ? activeCoordinate.includes(i) : i === activeCoordinate) ? 'true' : undefined}>
            {num(value, digits)}
          </b>
        ))}
      </div>
    </div>
  )
}
export function Ribbon({
  tokens,
  active,
  ids,
}: {
  tokens: readonly string[]
  active?: number
  ids?: readonly number[]
}) {
  return (
    <div className="tf-ribbon">
      {tokens.map((token, i) => (
        <div key={i} className={'tf-token' + (active === i ? ' selected' : '')}>
          <small>{ids ? 'ID ' + ids[i] : String(i).padStart(2, '0')}</small>
          <b>{token}</b>
        </div>
      ))}
    </div>
  )
}
export function Formula({ children }: { children: ReactNode }) {
  return <div className="tf-formula">{children}</div>
}
export function Caption({ children }: { children: ReactNode }) {
  return <p className="tf-figure-caption">{children}</p>
}
export function Bars({
  labels,
  values,
  highlight,
  probabilities = false,
}: {
  labels: readonly string[]
  values: readonly number[]
  highlight?: number
  probabilities?: boolean
}) {
  const { t } = useLanguage()
  const max = probabilities ? 1 : Math.max(...values.map(Math.abs), 0.001)
  return (
    <div className={'tf-bars' + (probabilities ? '' : ' signed')}>
      <small>
        {probabilities
          ? t('Probability', '概率')
          : t('Score · zero at center', '得分 · 中线为零')}
      </small>
      {values.map((v, i) => (
        <div
          className={'tf-bar-row' + (highlight === i ? ' marked' : '')}
          aria-current={highlight === i ? 'true' : undefined}
          key={i}
        >
          <b>{labels[i]}</b>
          <div className="tf-track">
            <i
              style={{
                left:
                  (probabilities
                    ? 0
                    : v < 0
                      ? 50 - (Math.abs(v) / max) * 50
                      : 50) + '%',
                width: (Math.abs(v) / max) * (probabilities ? 100 : 50) + '%',
              }}
            />
          </div>
          <code>{probabilities ? pct(v) : n(v)}</code>
        </div>
      ))}
    </div>
  )
}
