import { useState, type ReactNode } from 'react'
import { useLanguage } from '../../i18n/Language'
import './workings.css'

export type State = { choice: number; step: number }
export const n = (x: number, places = 4) => String(Number(x.toFixed(places)))
export const pct = (x: number) => n(100 * x, 1) + '%'
export const add = (terms: readonly number[]) => terms.reduce((sum, value) => sum + value, 0)
export const term = (x: number) => x < 0 ? '(' + n(x) + ')' : n(x)
export const plus = (terms: readonly number[]) => terms.map(term).join(' + ')
export const list = (items: readonly number[]) => '[' + items.map(x => n(x)).join(', ') + ']'

export function Working({ title, children }: { title: string; children: ReactNode }) {
  return <section className="workings" aria-label={title}><strong>{title}</strong>{children}</section>
}

export function Line({ children }: { children: ReactNode }) {
  return <div className="workings-line">{children}</div>
}

/** Inspect one recipe without changing the model input or the parent frame. */
export function Pick({ labels, start = 0, children, title }: {
  title: string; labels: readonly string[]; start?: number; children: (i: number) => ReactNode
}) {
  const [index, pick] = useState(start)
  const active = Math.min(index, labels.length - 1)
  return <>
    <div className="workings-pick" role="group" aria-label={title}>
      {labels.map((label, i) => <button type="button" key={i} aria-pressed={active === i}
        aria-label={title + ' · ' + label} onClick={() => pick(i)}>{label}</button>)}
    </div>
    <div className="workings-result" key={active} aria-live="polite">{children(active)}</div>
  </>
}

export function Products({ input, factors, bias, total }: {
  input: readonly number[]; factors: readonly number[]; bias?: number; total: number
}) {
  const { t } = useLanguage()
  const products = input.map((v, i) => v * factors[i])
  return <>
    <div className="workings-products">
      {products.map((product, i) => <span key={i}>
        <small>{n(input[i])} × {term(factors[i])}</small>
        <b>{n(product)}</b>
      </span>)}
    </div>
    <Line>{plus(products)} ≈ <b>{n(bias === undefined ? total : add(products))}</b></Line>
    {bias !== undefined && <Line>{t('Add the offset', '加偏置')}　{n(add(products))} + {term(bias)} ≈ <b>{n(total)}</b></Line>}
  </>
}

/** The chosen score and denominator are computed at full precision. Masked slots never enter the sum. */
export function Shares({ labels, scores, weights, initial, visible = scores.length, children }: {
  labels: readonly string[]; scores: readonly number[]; weights: readonly number[]
  initial?: number; visible?: number; children?: (index: number) => ReactNode
}) {
  const { t } = useLanguage()
  const amounts = scores.slice(0, visible).map(x => Math.exp(x))
  const sum = add(amounts)
  return <Pick title={t('Follow the score', '追踪得分')} labels={labels}
    start={initial ?? weights.indexOf(Math.max(...weights))}>
    {i => <>
      {children?.(i)}
      <Line>{i >= visible
        ? t('Covered. This score contributes zero tickets.', '这格被遮住，不给总票数添票。')
        : <>{t('Tickets', '票数')}　e<sup>{n(scores[i])}</sup> ≈ <b>{n(amounts[i])}</b></>}</Line>
      <Line>{t('Visible total', '可见的总票数')}　{plus(amounts)} ≈ <b>{n(sum)}</b></Line>
      <Line>{labels[i]}　{n(amounts[i] ?? 0)} ÷ {n(sum)} ≈ <b>{pct(weights[i])}</b></Line>
      <div className="workings-strip" aria-hidden="true">
        {weights.map((w,j) => <i key={j} style={{width: (w*100)+'%'}} data-on={j===i}/>)}
      </div>
      <small>{t('Each point multiplies tickets by e ≈ 2.718. Round after the last step.', '每多 1 分，票数乘 e（约 2.718）。只在显示时取近似数。')}</small>
    </>}
  </Pick>
}

export function Blend({ labels, values, weights, result }: {
  labels: readonly string[]; values: readonly (readonly number[])[]; weights: readonly number[]; result: readonly number[]
}) {
  const { t } = useLanguage()
  return <Pick title={t('Output column', '输出格')} labels={result.map((_,i)=>t('Box ', '第 ') + (i+1) + t('', ' 格'))}>
    {slot => {
      const products = weights.map((w, i) => values[i][slot] * w)
      return <>
        {labels.map((word,i) => <Line key={word}>{word}　{n(weights[i])} × {term(values[i][slot])} ≈ {n(products[i])}</Line>)}
        <Line>{plus(products)} ≈ <b>{n(result[slot])}</b></Line>
      </>
    }}
  </Pick>
}
