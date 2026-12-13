import { ScoreWork, UpdateWork } from './EncoderWork'
import { useId } from 'react'
import { useLanguage } from '../i18n/Language'
import type { Explore } from './view'
import { initializationQuestion, traceEncoder, type Point } from './encoder'
import { TokenCountFigure } from './TokenCountFigure'
import './encoder-figure.css'

type Trace = ReturnType<typeof traceEncoder>
type Pin = {
  word: string
  mark: string
  label: string
  point: Point
  old?: Point
}
const display = (n: number) => String(Number(n.toFixed(3)))
const vector = (v: Point) => '[' + v.map(display).join(', ') + ']'
const chartX = (x: number) => 36 + 193 * x
const chartY = (y: number) => 123 - 103 * y

function movement(start: Point, end: Point) {
  const x = chartX(start[0]),
    y = chartY(start[1])
  const dx = chartX(end[0]) - x,
    dy = chartY(end[1]) - y
  const length = Math.hypot(dx, dy)
  const unitX = dx / length,
    unitY = dy / length
  return `M${x + 5 * unitX} ${y + 5 * unitY} L${x + dx - 8 * unitX} ${y + dy - 8 * unitY}`
}

function CoordinatePlot({ pins, project, showStartingLayout = false }: {
  pins: Pin[]; project: boolean; showStartingLayout?: boolean
}) {
  const arrowId = useId()
  return (
    <svg className="encoder-plane" viewBox="0 0 263 148" aria-hidden="true" focusable="false">
      <defs>
        <marker
          id={arrowId}
          viewBox="0 0 6 6"
          refX="5.8"
          refY="3"
          markerWidth="5"
          markerHeight="5"
          orient="auto"
        >
          <path d="M0 0 L6 3 L0 6 Z" fill="#e6b87c" />
        </marker>
      </defs>
      {[0, 0.5, 1].map((value) => (
        <g key={value}>
          <path
            className="encoder-grid"
            d={`M${chartX(value)} ${chartY(0)} V ${chartY(1)} M${chartX(0)} ${chartY(value)} H ${chartX(1)}`}
          />
          <text className="encoder-tick" x={chartX(value)} y={139} textAnchor="middle">
            {value}
          </text>
          <text className="encoder-tick" x={24} y={chartY(value) + 3.7} textAnchor="end">
            {value}
          </text>
        </g>
      ))}
      <path className="encoder-axes" d="M36 12 V123 H244" />
      <text className="encoder-axis-label" x="249" y="127">
        x
      </text>
      <text className="encoder-axis-label" x="32" y="9">
        y
      </text>
      {showStartingLayout && (
        <line className="encoder-midpoint-line"
          x1={chartX(pins[0].point[0])} y1={chartY(pins[0].point[1])}
          x2={chartX(pins[1].point[0])} y2={chartY(pins[1].point[1])} />
      )}
      {pins.map((pin) => (
        <g key={pin.word}>
          {project && pin.mark !== 'Q' && (
            <path
              className="encoder-shadow"
              d={`M${chartX(pin.point[0])} ${chartY(pin.point[1])} V ${chartY(0)}`}
            />
          )}
          {pin.old && (
            <g>
              <circle
                className="encoder-old"
                cx={chartX(pin.old[0])}
                cy={chartY(pin.old[1])}
                r="4.6"
              />
              <path
                className="encoder-change"
                d={movement(pin.old, pin.point)}
                markerEnd={`url(#${arrowId})`}
              />
            </g>
          )}
          <g
            className={'encoder-pin ' + (pin.mark === 'Q' ? 'encoder-query' : 'encoder-doc')}
            style={{
              transform: `translate(${chartX(pin.point[0])}px,${chartY(pin.point[1])}px)`,
            }}
          >
            {pin.mark === 'Q' ? <path d="M0 -5.5 L5.5 0 L0 5.5 L-5.5 0 Z" /> : <circle r="4.6" />}
            <text
              x={pin.point[0] > 0.7 ? -9 : 9}
              y="-5"
              textAnchor={pin.point[0] > 0.7 ? 'end' : 'start'}
            >
              {showStartingLayout ? pin.word : pin.mark}
            </text>
          </g>
        </g>
      ))}
    </svg>
  )
}

function ScoreBars({ trace }: { trace: Trace }) {
  const { t } = useLanguage()
  return (
    <div className="encoder-bars">
      <div className="encoder-axis-key">
        <span>{t('Dot product · plot scale', '点积 · 图中刻度')}</span>
        <span>0 → 1</span>
      </div>
      <ol>
        {trace.ranked.map((d, rank) => (
          <li key={d.text} className={rank === 0 ? 'encoder-first' : ''}>
            <span className="encoder-rank" aria-label={t('Rank ', '排名 ') + (rank + 1)}>
              {rank + 1}
            </span>
            <span className="encoder-score-row">
              <strong>{d.text}</strong>
              <span className="encoder-score-track" aria-hidden="true">
                <i style={{ width: 100 * d.score + '%' }} />
              </span>
            </span>
            <b>{display(d.score)}</b>
          </li>
        ))}
      </ol>
    </div>
  )
}

export function EncoderFigure({ choice, step, onExplore }: { choice: number; step: number; onExplore: Explore }) {
  const { t } = useLanguage()
  const trace = traceEncoder(choice)
  const usingIndex = step >= 3
  const preview = step === 2 ? traceEncoder(2).after : trace.before
  const current = preview
  const old = [trace.before.q, trace.before.p, trace.before.n]
  const records = [current.q, current.p, current.n]
  const roles = [t('Query', '查询'), t('Positive', '正例'), t('Negative', '负例')]
  const pins: Pin[] = usingIndex
    ? [
        {
          word: trace.query.tokens.join(' '),
          mark: 'Q',
          label: t('Query', '查询'),
          point: trace.query.vector,
        },
        ...trace.stored.map((d) => ({
          word: d.text,
          mark: d.id,
          label: t('Stored', '已存'),
          point: d.vector,
        })),
      ]
    : records.map((record, i) => ({
        word: record.tokens.join(' '),
        mark: ['Q', '+', '−'][i],
        label: roles[i],
        point: record.vector,
        old: step === 2 ? old[i].vector : undefined,
      }))
  if (step === 0) {
    return <TokenCountFigure onCompare={() => onExplore(initializationQuestion.id, initializationQuestion.ask)}>
      <CoordinatePlot pins={pins} project={false} showStartingLayout />
    </TokenCountFigure>
  }
  const caption = [
    t('Project both documents onto the query [1, 0]', '把两个文档投影到查询 [1, 0] 上'),
    t('Watch the shared table change', '观察共享词表发生的变化'),
    t('Compare the query with what is actually stored', '对照查询与实际存储的向量'),
    t('Rank the stored documents for this query', '按当前查询的得分排列已存文档'),
  ][step - 1]
  return (
    <figure className="encoder-figure">
      <figcaption>{caption}</figcaption>
      {usingIndex && (
        <div className="encoder-versions">
          <span>
            ◆ {t('Query', '查询')} <b>v{trace.queryVersion}</b>
          </span>
          <span>
            ● {t('Stored documents', '已存文档')} <b>v{trace.indexVersion}</b>
          </span>
        </div>
      )}
      {step === 4 ? (
        <ScoreBars trace={trace} />
      ) : (
        <div className="encoder-chart">
          <CoordinatePlot pins={pins} project={step === 1} />
          <ul className="encoder-legend" aria-label={t('Coordinates, x then y', '坐标，先 x 后 y')}>
            {pins.map((pin) => (
              <li key={pin.word}>
                <span className="encoder-symbol">{pin.mark}</span>
                <span className="encoder-text">
                  <b>{pin.word}</b>
                  <small>{pin.label}</small>
                </span>
                <span className="encoder-vector">{vector(pin.point)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {step === 1 && (
        <div className="encoder-measure">
          <span>
            Q · cocoa = <b>{display(trace.before.positive)}</b>
          </span>
          <span>
            Q · berry = <b>{display(trace.before.negative)}</b>
          </span>
        </div>
      )}
      {step === 2 && (
        <div className="encoder-measure">
          <span>
            {t('Preview · ○ start → ● after one update', '预演 · ○ 起点 → ● 更新一步')}
          </span>
          <span>
            {t('Loss', '损失')}{' '}
            <b>
              {display(trace.before.loss)} → {display(preview.loss)}
            </b>
          </span>
        </div>
      )}
      {step === 1 && <ScoreWork trace={trace} />}
      {step === 2 && <UpdateWork trace={trace} />}
    </figure>
  )
}
