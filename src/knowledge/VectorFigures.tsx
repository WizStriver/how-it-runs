import { useLanguage } from '../i18n/Language'
import { coffeeRecords } from '../lessons/vector/lessonCopy'
import { tokenize } from '../lessons/vector/lessonData'
import { fmt, pair, type Point } from '../lessons/vector/scene'
import { computeVecAnnRecall, computeVecDistance, computeVecEmbedLearn,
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
  </figure>
}

type Mark = { id: string; point: Point; en: string; zh: string }
const x = ([a]: Point) => 16 + a * 18
const y = ([, b]: Point) => 196 - b * 18
const origin: Point = [0, 0]

function Pins({ cups, query, from, winner, rays, measure }: {
  cups: Mark[]; query: Point; from?: Point; winner?: string; rays?: boolean; measure?: boolean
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

export function Ruler({ choice, step }: Props) {
  const r = computeVecDistance(choice)
  return <Pins cups={r.candidates} query={r.query} rays={!step || r.idx !== 0}
    measure={!!step && r.idx === 0} winner={step ? r.winner.id : undefined} />
}

export function TastePin({ choice, step }: Props) {
  const r = computeVecEmbedLearn(choice)
  return <Pins cups={[r.beanB, r.beanC]} query={step ? r.updated : r.start}
    from={step ? r.start : undefined} winner={r.pulledId} measure />
}

export function TwoMaps({ choice, step }: Props) {
  const r = computeVecSameEncoder(choice)
  return <Pins cups={[r.top1]} query={r.usedQuery} from={r.idx ? r.baseQuery : undefined}
    measure winner={step ? r.top1.id : undefined} />
}

function Lists({ run, reveal }: { run: ReturnType<typeof computeVecExactVsGraph | typeof computeVecAnnRecall>; reveal: boolean }) {
  const { t, locale } = useLanguage()
  return <figure className="v-lists">
    {[run.exactTop3, run.approxTop3].map((list, i) => (
      <div key={i}>
        <b>{i ? t('Shortcut', '抄近路') : t('All cups', '全部量完')} · {i ? run.budget : run.totalDocs}</b>
        {i && !reveal ? <span>{t('Next step →', '下一步揭晓 →')}</span> : list.map(cup => {
          const hit = run.exactTop3.some(c => c.id === cup.id) && run.approxTop3.some(c => c.id === cup.id)
          return <span key={cup.id} className={reveal && hit ? 'v-highlight' : ''}>
            {reveal && (hit ? '✓ ' : '− ')}{coffeeRecords.find(c => c.id === cup.id)?.[locale].name}
          </span>
        })}
      </div>
    ))}
    {reveal && <figcaption>✓ {t('On both lists', '两张单上都有')}　{run.matches} / 3 · {fmt(run.matches / 3 * 100)}%</figcaption>}
  </figure>
}

export function Scan({ choice, step }: Props) {
  return <Lists run={computeVecExactVsGraph(choice)} reveal={!!step} />
}

export function Recall({ choice }: Props) {
  return <Lists run={computeVecAnnRecall(choice)} reveal />
}
