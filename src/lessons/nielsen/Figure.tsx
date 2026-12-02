// @Author: XieBaoBin

import { useId } from 'react'
import { useLanguage } from '../../i18n/Language'
import type { Figure, Scalar } from './types'

const palette = [
  'var(--nn-series-0, #216d60)',
  'var(--nn-series-1, #ae4928)',
  'var(--nn-series-2, #555197)',
  'var(--nn-series-3, #326599)',
  'var(--nn-series-4, #83611c)',
  'var(--nn-series-5, #923e73)',
]
const ink = (i: number) => palette[i % palette.length]
function numberLabel(x: number) {
  if (x === 0) return '0'
  if (Math.abs(x) < 0.001 || Math.abs(x) >= 10000) return x.toExponential(1)
  return String(Number(x.toPrecision(4)))
}

function DataTable({
  head,
  rows,
  highlight,
}: {
  head: string[]
  rows: Scalar[][]
  highlight?: number
}) {
  return (
    <div className="nn-table-scroll" tabIndex={0}>
      <table className="nn-table">
        <thead>
          <tr>
            {head.map((s, i) => (
              <th key={i} scope="col">
                {s}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className={i === highlight ? 'chosen' : ''}>
              {row.map((cell, j) => (
                <td
                  key={j}
                  className={
                    typeof cell === 'number' ||
                    /^[-+−]?\d[.,\d]*(?:e[+-]?\d+)?%?$/.test(String(cell))
                      ? 'nn-number'
                      : undefined
                  }
                >
                  {typeof cell === 'number' ? numberLabel(cell) : cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Curves({ fig }: { fig: Extract<Figure, { kind: 'lines' }> }) {
  const { t } = useLanguage()
  const { series, x, focus } = fig
  const ys = series.flatMap((s) => s.values)
  const xmin = Math.min(...x),
    xmax = Math.max(...x),
    ymin = Math.min(...ys),
    ymax = Math.max(...ys)
  const dx = xmax - xmin || 1,
    dy = ymax - ymin || 1
  const X = (v: number) => 62 + 396 * (xmax === xmin ? 0.5 : (v - xmin) / dx)
  const Y = (v: number) => 187 - 153 * (ymax === ymin ? 0.5 : (v - ymin) / dy)
  const xTicks =
    fig.xTicks ??
    Array.from({ length: xmax === xmin ? 1 : 5 }, (_, i) => xmin + (dx * i) / 4)
  const focused =
    focus !== undefined && focus >= 0 && focus < x.length ? focus : undefined
  return (
    <>
      <div className="nn-legend">
        {series.map((s, i) => (
          <span key={i}>
            <i style={{ background: ink(i) }} />
            {s.name}
          </span>
        ))}
      </div>
      <svg
        className="nn-curves"
        viewBox="0 0 490 230"
        role="img"
        aria-label={fig.yLabel + ' / ' + fig.xLabel}
      >
        <text x="12" y="17">
          {fig.yLabel}
        </text>
        {Array.from({ length: ymax === ymin ? 1 : 5 }, (_, i) => {
          const v = ymin + (dy * i) / 4
          return (
            <g key={i}>
              <line className="rule" x1="62" x2="458" y1={Y(v)} y2={Y(v)} />
              <text x="54" y={Y(v) + 4} textAnchor="end">
                {numberLabel(v)}
              </text>
            </g>
          )
        })}
        {xTicks.map((v, i) => {
          return (
            <g key={i}>
              <line className="rule" x1={X(v)} x2={X(v)} y1="34" y2="187" />
              <text
                x={X(v)}
                y="203"
                textAnchor={
                  xmax === xmin
                    ? 'middle'
                    : i === xTicks.length - 1
                      ? 'end'
                      : i === 0
                        ? 'start'
                        : 'middle'
                }
              >
                {numberLabel(v)}
              </text>
            </g>
          )
        })}
        {focused !== undefined && (
          <line
            x1={X(x[focused])}
            x2={X(x[focused])}
            y1="34"
            y2="187"
            stroke="var(--nn-guide, #796b49)"
            strokeDasharray="4 4"
          />
        )}
        {series.map((s, i) => (
          <g key={i}>
            <polyline
              className="nn-trace"
              points={s.values.map((v, j) => X(x[j]) + ',' + Y(v)).join(' ')}
              fill="none"
              stroke={ink(i)}
              strokeWidth="2.8"
              strokeDasharray={i === 1 ? '7 3' : undefined}
              strokeLinejoin="round"
            />
            {(focused !== undefined || x.length === 1) && (
              <circle
                cx={X(x[focused ?? 0])}
                cy={Y(s.values[focused ?? 0])}
                r="4.3"
                fill={ink(i)}
                stroke="var(--nn-paper, white)"
                strokeWidth="1.6"
              />
            )}
          </g>
        ))}
        <text x="260" y="224" textAnchor="middle">
          {fig.xLabel}
        </text>
      </svg>
      {focused !== undefined && (
        <p className="nn-reading nn-readout">
          <span>
            {fig.xLabel} = {numberLabel(x[focused])}
          </span>
          {series.map((line, i) => (
            <span key={i}>
              {' · '}
              {line.name} = {numberLabel(line.values[focused])}
            </span>
          ))}
        </p>
      )}
      <details className="nn-data">
        <summary>{t('Inspect plotted values', '查看曲线数值')}</summary>
        <DataTable
          head={[fig.xLabel, ...series.map((s) => s.name)]}
          rows={x.map((v, i) => [v, ...series.map((s) => s.values[i])])}
          highlight={focused}
        />
      </details>
    </>
  )
}

function Bars({ fig }: { fig: Extract<Figure, { kind: 'bars' }> }) {
  const low = Math.min(0, ...fig.values),
    high = Math.max(0, ...fig.values)
  const position = (v: number) => (100 * (v - low)) / (high - low || 1)
  const zero = position(0)
  return (
    <>
      <h3>{fig.label}</h3>
      <div className="nn-bars">
        {fig.labels.map((label, i) => {
          const v = fig.values[i],
            end = position(v)
          return (
            <div className="nn-bar" key={i}>
              <span>{label}</span>
              <div className="nn-rail">
                <b style={{ left: zero + '%' }} />
                <i
                  style={{
                    left: Math.min(zero, end) + '%',
                    width: Math.abs(end - zero) + '%',
                    background: v < 0 ? ink(1) : ink(0),
                  }}
                />
              </div>
              <output>{numberLabel(v)}</output>
            </div>
          )
        })}
      </div>
    </>
  )
}

function Matrix({ fig }: { fig: Extract<Figure, { kind: 'grid' }> }) {
  const { t } = useLanguage()
  const peak = Math.max(1e-30, ...fig.values.flat().map(Math.abs))
  const dense = fig.values.length > 9 || fig.values[0].length > 9
  return (
    <>
      <h3>{fig.label}</h3>
      <div className="nn-matrix-scroll">
        <table
          className={'nn-matrix' + (dense ? ' dense' : '')}
          aria-label={fig.label}
        >
          {fig.columnLabels && (
            <thead>
              <tr>
                {fig.rowLabels && <td />}
                {fig.columnLabels.map((label, i) => (
                  <th key={i} scope="col">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {fig.values.map((row, i) => (
              <tr key={i}>
                {fig.rowLabels && <th scope="row">{fig.rowLabels[i]}</th>}
                {row.map((v, j) => {
                  const active = fig.active?.some(
                      ([r, c]) => r === i && c === j,
                    ),
                    u = Math.abs(v) / peak
                  return (
                    <td
                      key={j}
                      className={active ? 'active' : ''}
                      title={`[${i}, ${j}] = ${numberLabel(v)}`}
                      style={{
                        backgroundColor: `rgba(var(${v < 0 ? '--nn-neg-rgb' : '--nn-pos-rgb'}),${0.035 + 0.78 * u})`,
                        color: u > 0.66 ? 'var(--nn-cell-strong, white)' : undefined,
                      }}
                    >
                      {dense ? (
                        <span className="nn-visually-hidden">
                          {numberLabel(v)}
                        </span>
                      ) : (
                        numberLabel(v)
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!!fig.active?.length && (
        <p className="nn-reading">
          {fig.activeLegend ??
            t(
              'Outlined cells participate in this step.',
              '带边框的格子参与这一步计算。',
            )}
        </p>
      )}
      {dense && (
        <details className="nn-data">
          <summary>{t('Inspect cells', '查看单元格数值')}</summary>
          <DataTable
            head={fig.values[0].map((_, j) => String(j))}
            rows={fig.values}
          />
        </details>
      )}
    </>
  )
}

function Network({ fig }: { fig: Extract<Figure, { kind: 'network' }> }) {
  const { t } = useLanguage()
  const backward = fig.direction === 'backward'
  const base = useId().replace(/:/g, '')
  const height = Math.max(
    174,
    Math.max(...fig.layers.map((s) => s.length)) * 30 + 24,
  )
  const X = (l: number) => 36 + (382 * l) / Math.max(1, fig.layers.length - 1)
  const Y = (l: number, j: number) =>
    height / 2 +
    (j - (fig.layers[l].length - 1) / 2) *
      Math.min(50, (height - 38) / Math.max(1, fig.layers[l].length - 1))
  return (
    <>
      <h3>{fig.label}</h3>
      <svg
        className="nn-network"
        viewBox={`0 0 454 ${height}`}
        role="img"
        aria-label={fig.label}
      >
        <defs>
          <marker
            id={base}
            viewBox="0 0 8 8"
            refX="7"
            refY="4"
            markerWidth="4"
            markerHeight="4"
            orient="auto"
          >
            <path d="M0 0L8 4L0 8" fill="var(--nn-arrow, #74877c)" />
          </marker>
        </defs>
        {fig.layers.slice(1).map((s, l) =>
          s.map((_, j) =>
            fig.layers[l].map((__, i) => {
              const w = fig.weights?.[l]?.[j]?.[i],
                active = fig.activeLayer === (backward ? l : l + 1)
              const x1 = backward ? X(l + 1) : X(l),
                y1 = backward ? Y(l + 1, j) : Y(l, i),
                x2 = backward ? X(l) : X(l + 1),
                y2 = backward ? Y(l, i) : Y(l + 1, j),
                length = Math.hypot(x2 - x1, y2 - y1)
              return (
                <g key={l + '-' + i + '-' + j}>
                  <line
                    x1={x1 + ((x2 - x1) * 17) / length}
                    y1={y1 + ((y2 - y1) * 17) / length}
                    x2={x2 - ((x2 - x1) * 18) / length}
                    y2={y2 - ((y2 - y1) * 18) / length}
                    stroke={
                      w === undefined
                        ? 'var(--nn-edge-muted, #92a298)'
                        : w < 0
                          ? ink(1)
                          : ink(0)
                    }
                    strokeWidth={
                      w === undefined ? 1.2 : Math.min(4, 0.7 + Math.abs(w))
                    }
                    opacity={active ? 1 : 0.55}
                    markerEnd={`url(#${base})`}
                  >
                    <title>{w === undefined ? '' : numberLabel(w)}</title>
                  </line>
                  {active && w !== 0 && (
                    <circle className="nn-signal" r="3" fill="var(--nn-signal, #6e491a)">
                      <animate
                        attributeName="cx"
                        from={x1 + ((x2 - x1) * 18) / length}
                        to={x2 - ((x2 - x1) * 18) / length}
                        dur="1.15s"
                        repeatCount="2"
                        fill="freeze"
                      />
                      <animate
                        attributeName="cy"
                        from={y1 + ((y2 - y1) * 18) / length}
                        to={y2 - ((y2 - y1) * 18) / length}
                        dur="1.15s"
                        repeatCount="2"
                        fill="freeze"
                      />
                    </circle>
                  )}
                </g>
              )
            }),
          ),
        )}
        {fig.layers.map((s, l) =>
          s.map((v, j) => (
            <g key={l + '-' + j}>
              <circle
                cx={X(l)}
                cy={Y(l, j)}
                r="16"
                fill={
                  l === fig.activeLayer
                    ? 'var(--nn-node-active, #235b50)'
                    : 'var(--nn-node-fill, #fffdf5)'
                }
                stroke={ink(0)}
                strokeWidth="1.7"
              />
              <text
                x={X(l)}
                y={Y(l, j) + 3.5}
                textAnchor="middle"
                style={{
                  fill:
                    l === fig.activeLayer
                      ? 'var(--nn-node-active-ink, white)'
                      : undefined,
                  fontSize: Math.min(9, 43 / numberLabel(v).length),
                }}
              >
                {numberLabel(v)}
              </text>
            </g>
          )),
        )}
      </svg>
      <p className="nn-reading">
        {backward
          ? t(
              'Follow the arrows right to left as the error travels back.',
              '沿箭头从右向左看误差怎样传回。',
            )
          : t(
              'Read the layers left to right. Each circle shows its current value.',
              '从左向右读各层，圆内是当前位置的数值。',
            )}
        {fig.weights &&
          t(
            ' Green weights are nonnegative, orange weights are negative.',
            '绿色边表示非负权重，橙色边表示负权重。',
          )}
      </p>
    </>
  )
}
export function ExperimentFigure({ fig }: { fig: Figure }) {
  switch (fig.kind) {
    case 'lines':
      return <Curves fig={fig} />
    case 'bars':
      return <Bars fig={fig} />
    case 'grid':
      return <Matrix fig={fig} />
    case 'network':
      return <Network fig={fig} />
    case 'table':
      return <DataTable {...fig} />
  }
}
