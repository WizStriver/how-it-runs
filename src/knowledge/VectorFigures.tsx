import { useState } from 'react'
import { useLanguage } from '../i18n/Language'
import { coffeeRecords } from '../lessons/vector/lessonCopy'
import { tokenize } from '../lessons/vector/lessonData'
import { fmt, pair, type Point } from '../lessons/vector/scene'
import { computeVecAnnRecall, computeVecDistance, computeVecDocPooling, computeVecEmbedLearn,
  computeVecExactVsGraph, computeVecSameEncoder, computeVecVocab } from './vector'
import './vector-figures.css'

type Props = { choice: number; step: number }

export function Words({ choice, step }: Props) {
  const { t, locale } = useLanguage()
  const r = computeVecVocab(choice)
  const terms = tokenize(t(r.item.en, r.item.zh), locale)
  return <figure className="v-words">
    {terms.map(({ word, point }, i) => <div key={i}>
      <strong>{word}</strong><code>{pair(point)}</code>
    </div>)}
    {!!step && <div className="v-highlight">
      <strong>{t('Average', '平均')}</strong><code>{pair(r.point)}</code>
    </div>}
    {!!step && <figcaption>
      {r.point.map((v, i) => <code key={i}>{i ? 'y' : 'x'} · ({terms.map(t => t.point[i]).join(' + ')}) ÷ {terms.length} ≈ {fmt(v)}</code>)}
      <code>{t('Closest', '最近')} · {r.topBeanId} {pair(r.nearestPoint)} → {gap(r.point, r.nearestPoint)}</code>
    </figcaption>}
  </figure>
}

type Mark = { id: string; point: Point; en: string; zh: string }
const x = ([a]: Point) => 16 + a * 18
const y = ([, b]: Point) => 196 - b * 18
const origin: Point = [0, 0]

function Pins({ cups, query, from, winner, rays, measure, focus }: {
  cups: Mark[]; query: Point; from?: Point; winner?: string; rays?: boolean; focus?: string; measure?: boolean
}) {
  const { t } = useLanguage()
  const start = rays ? origin : query
  return <figure className="v-map">
    <svg viewBox="0 0 214 214" aria-hidden="true">
      {Array.from({ length: 11 }, (_, i) => <path key={i}
        d={`M${16 + 18 * i} 16v180M16 ${196 - 18 * i}h180`}
        fill="none" stroke={i ? '#37594e' : '#a4c1b1'} strokeWidth={i ? .6 : 1.4} />)}
      {rays && <line x1={x(origin)} y1={y(origin)} x2={x(query)} y2={y(query)} stroke="#ffd38d" strokeWidth="4" />}
      {from && <g>
        <path d={`M${x(from)} ${y(from)}L${x(query)} ${y(query)}`} fill="none" stroke="#ffd38d" strokeDasharray="3 2" />
        <circle cx={x(from)} cy={y(from)} r="7" stroke="#ffd38d" fill="none" />
      </g>}
      {cups.map(cup => {
        const selected = cup.id === winner
        const color = selected ? '#c5f589' : '#a1c5fc'
        return <g key={cup.id}>
          <line x1={x(start)} y1={y(start)} x2={x(cup.point)} y2={y(cup.point)}
            stroke={color} strokeDasharray={measure ? '3 3' : undefined} strokeWidth={selected ? 2.2 : 1.2} />
          {cup.id === focus && <circle cx={x(cup.point)} cy={y(cup.point)} r="10" fill="none" stroke="#ffd38d" strokeWidth="2" />}
          <circle cx={x(cup.point)} cy={y(cup.point)} r={selected ? 6 : 4} fill={color} />
          <text x={x(cup.point)} y={y(cup.point) - 10} fill={color} textAnchor="middle" fontSize="12">{cup.id}</text>
        </g>
      })}
      <g className="v-pin" style={{ transform: `translate(${x(query)}px,${y(query)}px)` }}>
        <path d="M0 -6L6 0L0 6L-6 0Z" fill="#ffd38d" stroke="#112820" />
        <text y="17" textAnchor="middle" fill="#ffd38d" fontSize="12">Q</text>
      </g>
    </svg>
    <figcaption>
      <b>◆ Q · {t('Your taste', '你的口味')} {pair(query)}</b>
      {cups.map(c => <span className={c.id === winner ? 'v-highlight' : ''} key={c.id}>
        {c.id} · {t(c.en, c.zh)} {pair(c.point)}
      </span>)}
      <small>→ {t('More fruit', '果香更浓')}　↑ {t('Darker roast', '烘焙更深')}</small>
    </figcaption>
  </figure>
}

function gap([x, y]: Point, [u, v]: Point) {
  const a = Math.abs(x - u), b = Math.abs(y - v)
  return `√(${fmt(a)}² + ${fmt(b)}²) ≈ ${fmt(Math.hypot(a, b))}`
}

function length([x, y]: Point) {
  return `√(${fmt(x)}² + ${fmt(y)}²) ≈ ${fmt(Math.hypot(x, y))}`
}

export function Ruler({ choice, step }: Props) {
  const { t } = useLanguage()
  const r = computeVecDistance(choice)
  const [selected, select] = useState(0)
  const c = r.candidates[selected]
  const [x, y] = r.query, [a, b] = c.point
  return <>
    <Pins cups={r.candidates} query={r.query} rays={!step || r.idx !== 0}
      focus={c.id} measure={!!step && r.idx === 0} winner={step ? r.winner.id : undefined} />
    <div className="v-proof">
      <div className="v-choices">
        {t('Measure one cup', '选一杯跟着算')}
        {r.candidates.map((item, i) => <button type="button" key={item.id}
          aria-pressed={i === selected} onClick={() => select(i)}>{item.id}</button>)}
      </div>
      <div key={c.id} aria-live="polite">
        {!step || r.idx === 1 ? <>
          <span>{t('Arrow length · from zero to the tip', '箭头有多长 · 从原点量到尖端')}</span>
          <code>Q · {length(r.query)}</code>
          <code>{c.id} · {length(c.point)}</code>
        </> : null}
        {!!step && (r.idx === 0 ? <>
          <span>{t('Tip to tip · use the two gaps', '量两个尖端的距离 · 先求横、竖相差多少')}</span>
          <code>|{x} − {a}| = {fmt(Math.abs(x-a))}　|{y} − {b}| = {fmt(Math.abs(y-b))}</code>
          <code>{gap(r.query, c.point)}</code>
        </> : <>
          <span>{t('Multiply each pair. Add both products.', '同一格相乘，再把两项加起来。')}</span>
          <code>{x} × {a} + {y} × {b} ≈ {fmt(c.dotVal)}</code>
          {r.idx === 1 && <>
            <span>{t('Divide out both lengths to compare directions.', '再除以两支箭头的长度，只比较方向。')}</span>
            <code>{fmt(c.dotVal)} ÷ {fmt(Math.hypot(x, y))} ÷ {fmt(c.length)} ≈ {Number(c.cosine.toFixed(4))}</code>
          </>}
        </>)}
        <small>{t('Rounded for display. The ring follows your choice.', '显示值已取近似。圆环标出你选的杯子。')}</small>
      </div>
    </div>
  </>
}

export function TastePin({ choice, step }: Props) {
  const { t } = useLanguage()
  const r = computeVecEmbedLearn(choice)
  const positive = r.pulledId === 'B' ? r.beanB : r.beanC
  return <>
    <Pins cups={[r.beanB, r.beanC]} query={step ? r.updated : r.start}
      from={step ? r.start : undefined} winner={r.pulledId} measure />
    <div className="v-proof">
      {!step ? [r.beanB, r.beanC].map(c =>
        <code key={c.id}>Q → {c.id} · {gap(r.start, c.point)}</code>) : <>
        <span>{t('Start at', '起点')} {pair(r.start)}. {t(
          `Measure the signed gap from ${r.pulledId} back to Q. Subtract a quarter of it to get closer.`,
          `从 ${r.pulledId} 指向 Q 的差有正负。减去这个差的四分之一，就朝它靠近了。`)}</span>
        {!r.idx && <span>{t('To push away from C, subtract its gap with one fifth of the weight. This is a rule we chose.',
          '还想远离 C，就从差里扣掉 C 那一项。这里规定它只占拉力的五分之一。')}</span>}
        {r.start.map((v, i) => <div key={i}>
          <b>{i ? t('Roast', '烘焙') : t('Fruit', '果香')} · {t('gradient', '梯度')}</b>
          <code>({v} − {positive.point[i]}){!r.idx && ` − 0.2 × (${v} − ${r.beanC.point[i]})`} = {fmt(r.grad[i])}</code>
          <code>{v} − {r.lr} × ({fmt(r.grad[i])}) ≈ {fmt(r.updated[i])}</code>
        </div>)}
      </>}
    </div>
  </>
}

export function Pool({ choice, step }: Props) {
  const { t } = useLanguage()
  const r = computeVecDocPooling(choice)
  return <figure className="v-words">
    {r.slots.map((slot, i) => <div key={i} className={r.poolWeights[i] === null ? 'v-skipped' : ''}>
      <strong>{t(...slot.tok)}</strong>
      <code>{pair(slot.vec)}</code>
      <small>{r.poolWeights[i] === null ? t('Skip', '跳过') : t('Count once', '算一份')}</small>
    </div>)}
    {!!step && <figcaption>
      {r.sumVec.map((sum, i) => <code key={i}>{i ? 'y' : 'x'} · ({r.slots
        .filter((_, j) => r.poolWeights[j] !== null).map(s => s.vec[i]).join(' + ')}) ÷ {r.divisor} = {fmt(sum / r.divisor)}</code>)}
    </figcaption>}
  </figure>
}

export function TwoMaps({ choice, step }: Props) {
  const { t } = useLanguage()
  const r = computeVecSameEncoder(choice)
  return <>
    <Pins cups={[r.top1]} query={r.usedQuery} from={r.idx ? r.baseQuery : undefined}
      measure winner={step ? r.top1.id : undefined} />
    <div className="v-proof">
      <span>{pair(r.baseQuery)} → {t(...[
        ['Keep both numbers', '原样保留'], ['Swap the axes', '交换两轴'], ['Halve both', '两项各减半'],
      ][r.idx] as [string, string])} → {pair(r.usedQuery)}</span>
      {!!step && r.top3.map(bean => <code key={bean.id}>Q → {bean.id} {pair(bean.point)} · {gap(r.usedQuery, bean.point)}</code>)}
    </div>
  </>
}

function Lists({ run, reveal }: { run: ReturnType<typeof computeVecExactVsGraph | typeof computeVecAnnRecall>; reveal: boolean }) {
  const { t, locale } = useLanguage()
  const [picked, pick] = useState('')
  const ids = new Set(run.exactTop3.map(c => c.id))
  if (reveal) run.approxTop3.forEach(c => ids.add(c.id))
  const active = ids.has(picked) ? picked : run.exactTop3[0].id
  const doc = run.docs.find(d => d.id === active)!
  return <figure className="v-lists">
    {[run.exactTop3, run.approxTop3].map((list, i) => (
      <div key={i}>
        <b>{i ? t('Shortcut', '抄近路') : t('All cups', '全部量完')} · {i ? run.budget : run.totalDocs}</b>
        {i && !reveal ? <span>{t('Next step →', '下一步揭晓 →')}</span> : list.map(cup => {
          const hit = run.exactTop3.some(c => c.id === cup.id) && run.approxTop3.some(c => c.id === cup.id)
          return <span key={cup.id} className={reveal && hit ? 'v-highlight' : ''}>
            {reveal && (hit ? '✓ ' : '− ')}{cup.id} · {coffeeRecords.find(c => c.id === cup.id)?.[locale].name} · {fmt(cup.distance)}
          </span>
        })}
      </div>
    ))}
    <div className="v-proof">
      <div className="v-choices">
        {t('Check a distance', '选一杯核对距离')}
        {[...ids].map(id => <button type="button" key={id}
          aria-pressed={id === active} onClick={() => pick(id)}>{id}</button>)}
      </div>
      <div key={active} aria-live="polite">
        <code>Q {pair(run.query)} → {active} {pair(doc.point)}</code>
        <code>{gap(run.query, doc.point)}</code>
      </div>
    </div>
    {reveal && <div className="v-visits">
      <b>{t('Order measured · each cup costs one check', '按量过的先后排列 · 每杯用掉一次预算')}</b>
      <ol key={run.visits.join('')}>
        {run.visits.map((id, i) => <li key={id} style={{ animationDelay: (i * 85) + 'ms' }}
          className={run.approxTop3.some(r => r.id === id) ? 'v-highlight' : ''}>
          {i + 1} · {id}{run.approxTop3.some(r => r.id === id) ? ' ★' : ''}
        </li>)}
      </ol>
      <span>★ {t('Kept by the shortcut', '图搜索保留的三杯')}
        {run.nextEdge && t(` · Next link with one more check: ${run.nextEdge.join(' → ')}`, ` · 多量一次会沿着 ${run.nextEdge.join(' → ')}`)}
      </span>
    </div>}
    {reveal && <figcaption>✓ {t('On both lists', '两张单上都有')}　{run.matches} / 3 · {fmt(run.matches / 3 * 100)}%</figcaption>}
  </figure>
}

export function Scan({ choice, step }: Props) {
  return <Lists run={computeVecExactVsGraph(choice)} reveal={!!step} />
}

export function Recall({ choice }: Props) {
  return <Lists run={computeVecAnnRecall(choice)} reveal />
}
