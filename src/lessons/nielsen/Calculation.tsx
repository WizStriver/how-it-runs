import { useState } from 'react'
import { useLanguage } from '../../i18n/Language'
import { fmt, type Operation, type SourceProbe } from './working'
import './calculation.css'

/** These are local arithmetic operations, not extra playback frames or graph destinations. */
export function Calculation({ rows: work, probe, onInspect }: {
  rows: readonly Operation[]
  probe?: SourceProbe
  onInspect?: () => void
}) {
  const { t } = useLanguage()
  const [pick, setPick] = useState<number | null>(null)
  const index = Math.min(pick ?? probe?.initial ?? 0, (probe?.choices.length ?? 1) - 1)
  const products = probe?.choices[index].products
  const rows = probe ? [...probe.choices[index].rows, ...work] : work
  const [limit, setLimit] = useState<number | null>(null)
  const shown = limit === null ? rows.length : Math.min(limit, rows.length)
  function reveal(count: number | null) {
    onInspect?.()
    setLimit(count)
  }
  return (
    <section className="nn-calc" aria-label={t('Working', '计算过程')}>
      <header>
        <strong>{limit === null ? t('Working', '计算过程') : shown + ' / ' + rows.length}</strong>
        {limit !== null && (
          <>
            <button type="button" disabled={shown === 1} onClick={() => reveal(shown - 1)}
              aria-label={t('Previous calculation', '上一行计算')}>←</button>
            <button type="button" disabled={shown === rows.length} onClick={() => reveal(shown + 1)}>
              {t('Next line', '下一行')} →
            </button>
          </>
        )}
        <button type="button" onClick={() => reveal(limit === null ? 1 : null)}>
          {limit === null ? t('One line at a time', '逐行看') : t('Show all', '全部')}
        </button>
      </header>
      {probe && (
        <label className="nn-source">
          <span>{probe.label}</span>
          <select value={index} onChange={event => {
            onInspect?.()
            setPick(Number(event.target.value))
            if (limit !== null) setLimit(1)
          }}>
            {probe.choices.map(({name}, i) => <option key={i} value={i}>{name}</option>)}
          </select>
        </label>
      )}
      {products && (
        <div className="nn-products" aria-label={t('Pair input and weight in order','输入和权重按位置一一配对')}>
          {products.map(({input, weight},i) =>
            <div key={i} data-muted={input === 0}>
              <span>{i+1}</span>
              <code key={input+'×'+weight}>{fmt(input)} × {fmt(weight)}</code>
              <b>{fmt(input * weight)}</b>
            </div>
          )}
        </div>
      )}
      <ol aria-live={limit === null ? 'off' : 'polite'} aria-relevant="additions text">
        {rows.slice(0, shown).map(({label, input, result}, i) => (
          <li key={i} data-source={probe && i < probe.choices[index].rows.length ? 'true' : undefined} style={{animationDelay: (limit === null ? Math.min(5, i) * 100 : 0) + 'ms'}}>
            <span>{label}</span>
            <code key={input + '→' + result}>{input}{' '}<b>→ {typeof result === 'number' ? fmt(result) : result}</b></code>
          </li>
        ))}
      </ol>
    </section>
  )
}
