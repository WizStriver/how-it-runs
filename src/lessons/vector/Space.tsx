import type { Leg } from './Measure'
import { useLanguage } from '../../i18n/Language'
import { useEffect, useRef, useState } from 'react'
import type { Experiment, Scene, Point } from './scene'
import { countTerms, fmt, pair } from './scene'

type Box = { x: number; y: number; w: number; h: number }
function touches(a: Box, b: Box) {
  return (
    a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
  )
}

export function Space({ run, frame, sample, leg }: { leg: Leg; run: Experiment; frame: Scene; sample?: Experiment['docs'][number] }) {
  const { t } = useLanguage()
  const container = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(620)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(270, Math.round(entry.contentRect.width))),
    )
    if (container.current) observer.observe(container.current)
    return () => observer.disconnect()
  }, [])
  const height = width < 460 ? 299 : 342
  const terms = countTerms(frame.terms ?? [])
  const padX = width < 460 ? 30 : 54
  const padY = 44
  const lower = 0
  const upper = 10
  const unit = Math.min(
    (width - 2 * padX) / (upper - lower),
    (height - 2 * padY) / (upper - lower),
  )
  const x0 = (width - unit * (upper - lower)) / 2
  const y0 = height - padY
  const xy = (p: Point): Point => [
    x0 + (p[0] - lower) * unit,
    y0 - (p[1] - lower) * unit,
  ]
  const docs = new Map(run.docs.map((d) => [d.id, d]))
  const hit = new Set(frame.best.map((x) => x.id))
  const showEdges = frame.phase === 'graph' || frame.phase === 'compare'
  const showQuery = frame.phase !== 'encode' || !!frame.mean
  const q = xy(frame.mean ?? run.queryPoint)
  const grid = (unit * (upper - lower)) / 5
  const bounds: Box[] = run.docs.map((d) => {
    const [x, y] = xy(d.point)
    return { x: x - 5, y: y - 5, w: 10, h: 10 }
  })
  if (showQuery) bounds.push({ x: q[0] - 9, y: q[1] - 9, w: 18, h: 18 })
  // Reserve tick labels before searching for a free spot for a point name.
  for (const tick of [0, 2, 4, 6, 8, 10]) {
    const [x, y] = xy([tick, tick])
    if (tick) bounds.push({ x: x0 - 23, y: y - 10, w: 20, h: 18 })
    bounds.push({ x: x - 9, y: y0 + 5, w: 18, h: 16 })
  }
  const labels: {
    x: number
    y: number
    w: number
    text: string
    kind: string
    anchor: Point
  }[] = []
  function label(anchor: Point, text: string, kind: string) {
    const [x, y] = anchor
    const w =
      [...text].reduce(
        (sum, c) => sum + (c.charCodeAt(0) > 255 ? 11.5 : 6.7),
        0,
      ) + 14
    const h = 20
    for (const [dx, dy] of [
      [12, -24],
      [12, 6],
      [-w - 12, -24],
      [-w - 12, 6],
      [12, -10],
      [-w - 12, -10],
      [-w / 2, -39],
      [-w / 2, 15],
      [20, -40],
      [-w - 20, 22],
      [-w / 2, -57],
      [-w / 2, 40],
      [16, -60],
      [-w - 15, 40],
      [32, -75],
      [-w - 32, -75],
    ]) {
      const box = { x: x + dx, y: y + dy, w, h }
      if (
        box.x < 5 ||
        box.x + w > width - 5 ||
        box.y < 7 ||
        box.y + h > height - 25 ||
        bounds.some((b) => touches(box, b))
      )
        continue
      bounds.push(box)
      labels.push({ ...box, text, kind, anchor })
      break
    }
  }
  if (showQuery)
    label(
      q,
      frame.phase === 'encode'
        ? t('Query mean', '查询均值')
        : t('Query Q', '查询 Q'),
      'query',
    )
  const missedIds = frame.missed ?? []
  for (const id of missedIds) {
    const d = docs.get(id)!
    label(xy(d.point), d.name, 'miss')
  }
  const nextSource = docs.get(frame.nextEdge?.[0] ?? '')
  if (nextSource) label(xy(nextSource.point), nextSource.name, 'source')
  const activeDoc = sample ?? docs.get(frame.active ?? '')
  if (activeDoc) label(xy(activeDoc.point), activeDoc.name, 'active')
  if (frame.phase === 'encode')
    for (const term of terms)
      label(
        xy(term.point),
        term.word + (term.count > 1 ? ' ×' + term.count : ''),
        'term',
      )
  const labelDocs = frame.best.length
    ? frame.best.flatMap((r) => docs.get(r.id) ?? [])
    : run.docs
  for (const d of labelDocs) {
    if (labels.length >= (width < 430 ? 4 : 6)) break
    if (
      d.id !== activeDoc?.id &&
      d.id !== nextSource?.id &&
      !missedIds.includes(d.id)
    )
      label(xy(d.point), d.name, 'doc')
  }
  const ticks = Array.from(
    { length: 6 },
    (_, i) => lower + ((upper - lower) * i) / 5,
  )
  const a = activeDoc ? xy(activeDoc.point) : undefined
  const fromDoc = docs.get(frame.from ?? '')
  const origin = fromDoc ? xy(fromDoc.point) : q
  return (
    <div className="space" ref={container}>
      <svg
        className="plot"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${t('2D flavor space. ', '二维风味空间。')}${frame.title} — ${frame.detail}`}
      >
        <defs>
          <pattern
            id="mesh"
            patternUnits="userSpaceOnUse"
            width={grid}
            height={grid}
            x={x0}
            y={y0}
          >
            <path
              d={`M ${grid} 0 H0 V${grid}`}
              fill="none"
              stroke="#789984"
              strokeOpacity=".18"
            />
          </pattern>
          <pattern
            id="dots"
            patternUnits="userSpaceOnUse"
            width={grid / 4}
            height={grid / 4}
            x={x0}
            y={y0}
          >
            <circle cx=".7" cy=".7" r=".7" fill="#9bb5a0" opacity=".24" />
          </pattern>
          <radialGradient id="plane">
            <stop stopColor="#263d31" />
            <stop offset="1" stopColor="#172720" />
          </radialGradient>
        </defs>
        <rect width={width} height={height} fill="url(#plane)" />
        <rect width={width} height={height} fill="url(#dots)" />
        <rect width={width} height={height} fill="url(#mesh)" />
        <g className="plot-axes">
          <path
            d={`M${Math.max(13, x0 - 24)} ${y0}H${width - 14} M${x0} ${y0 + 12}V20`}
            fill="none"
            stroke="#829d89"
            strokeWidth="1"
          />
          {ticks.map((t, i) => {
            const [x, y] = xy([t, t])
            return (
              <g key={i}>
                <text x={x} y={y0 + 17} textAnchor="middle">
                  {fmt(t)}
                </text>
                {i > 0 && (
                  <text x={x0 - 7} y={y + 3} textAnchor="end">
                    {fmt(t)}
                  </text>
                )}
              </g>
            )
          })}
          <text x={x0 + 7} y={17} className="axis-name">
            Y · {run.axes[1]}
          </text>
          <text
            x={width - 14}
            y={height - 8}
            textAnchor="end"
            className="axis-name"
          >
            X · {run.axes[0]}
          </text>
        </g>
        {showEdges &&
          run.edges.map(([u, v]) => {
            const s = docs.get(u),
              t = docs.get(v)
            if (!s || !t) return null
            const [x1, y1] = xy(s.point),
              [x2, y2] = xy(t.point)
            const next =
              frame.nextEdge?.includes(u) && frame.nextEdge?.includes(v)
            const explored = frame.traversed?.some(
              ([a, b]) => (a === u && b === v) || (a === v && b === u),
            )
            return (
              <line
                key={u + ':' + v}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                className={next ? 'next-hop' : undefined}
                stroke={next ? '#ffaa91' : explored ? '#b1d3b2' : '#718a79'}
                strokeWidth={next ? 3.2 : explored ? 2 : 1.2}
                strokeDasharray={next ? '3 2' : explored ? undefined : '4 4'}
              />
            )
          })}
        {frame.phase === 'encode' &&
          !frame.mean &&
          terms.map((t, i) => {
            const [x, y] = xy(t.point)
            return (
              <path
                key={t.word + i}
                className="trace"
                pathLength="1"
                d={`M${x0} ${y0} H${x} V${y}`}
                fill="none"
                stroke="#edbc7b"
                opacity={t.word === frame.terms?.at(-1)?.word ? 0.95 : 0.4}
                strokeWidth="1.8"
              />
            )
          })}
        {frame.phase === 'encode' &&
          frame.mean &&
          terms.map((t, i) => {
            const [x, y] = xy(t.point)
            return (
              <line
                key={i}
                className="trace"
                pathLength="1"
                x1={x}
                y1={y}
                x2={q[0]}
                y2={q[1]}
                stroke="#ecbe78"
                strokeWidth="1.7"
              />
            )
          })}
        {a && frame.phase === 'distance' && (
          <g key={frame.active + leg} fill="none" stroke="#ffd38d">
            <path d={`M${q[0]} ${q[1]} H${a[0]} V${a[1]}`} strokeDasharray="4 4" />
            {leg !== 'line' && <path className="trace" pathLength="1" strokeWidth="3"
              d={leg === 'fruit' ? `M${q[0]} ${q[1]} H${a[0]}` : `M${a[0]} ${q[1]} V${a[1]}`} />}
          </g>
        )}
        {a && frame.phase === 'graph' && frame.from && (
          <path d={`M${q[0]} ${q[1]} L${a[0]} ${a[1]}`}
            fill="none" stroke="#ffd38d" strokeWidth="2" strokeDasharray="5 4" />
        )}
        {a && !sample && leg === 'line' && (frame.phase !== 'graph' || frame.from || (frame.visited.length === 1 && frame.frontier?.length === 1)) && (
          <line
            key={frame.title + frame.active + frame.from}
            className="trace"
            pathLength="1"
            x1={origin[0]}
            y1={origin[1]}
            x2={a[0]}
            y2={a[1]}
            stroke="#c4f584"
            strokeWidth="2.2"
          />
        )}
        {sample && a && (
          <path key={sample.id} className="trace cup-guide" pathLength="1"
            d={`M${x0} ${y0} H${a[0]} V${a[1]}`}
            fill="none" stroke="#c4f584" strokeWidth="2.4" />
        )}
        {run.docs.map((d) => {
          const [x, y] = xy(d.point)
          const active = d.id === activeDoc?.id,
            top = hit.has(d.id),
            miss = frame.missed?.includes(d.id),
            seen = frame.visited.includes(d.id)
          return (
            <g key={d.id}>
              <title>
                {d.name} · {d.point.map(fmt).join(', ')}
              </title>
              {frame.frontier?.includes(d.id) && (
                <circle
                  className="queued-node"
                  cx={x}
                  cy={y}
                  r={14}
                  fill="none"
                  stroke="#c1b6ff"
                  strokeWidth="1.6"
                  strokeDasharray="2.5 3.5"
                />
              )}
              {(top || active || miss) && (
                <circle
                  cx={x}
                  cy={y}
                  r={active ? 12 : 9}
                  fill={miss ? 'none' : '#c4f58414'}
                  stroke={miss ? '#ffab9a' : '#c4f584'}
                  strokeWidth="1.6"
                  strokeDasharray={miss ? '3 2' : undefined}
                />
              )}
              <circle
                cx={x}
                cy={y}
                r={active ? 5.7 : 4.5}
                fill={top || active ? '#c4f584' : seen ? '#f2f2df' : '#98bef5'}
                stroke="#192b23"
                strokeWidth="1.3"
              />
            </g>
          )
        })}
        {frame.phase === 'encode' &&
          terms.map((t, i) => {
            const [x, y] = xy(t.point)
            return (
              <rect
                key={i}
                className="appear"
                x={x - 4.5}
                y={y - 4.5}
                width="9"
                height="9"
                fill="#edbc7b"
                stroke="#1a2a22"
              />
            )
          })}
        {showQuery && (
          <g
            className="query-point"
            style={{ transform: `translate(${q[0]}px,${q[1]}px)` }}
          >
            <circle
              r="16"
              fill="#edbc7b18"
              stroke="#edbc7b"
              strokeOpacity=".55"
              strokeDasharray="3 4"
            />
            <path d="M0-8 8 0 0 8-8 0z" fill="#edbc7b" stroke="#342d21" />
            <circle r="2" fill="#382f20" />
          </g>
        )}
        {labels.map((l, i) => (
          <g key={i} className={'point-label ' + l.kind}>
            <line
              x1={l.anchor[0]}
              y1={l.anchor[1]}
              x2={Math.max(l.x, Math.min(l.x + l.w, l.anchor[0]))}
              y2={l.y + 10}
            />
            <rect x={l.x} y={l.y} width={l.w} height="20" rx="4" />
            <text x={l.x + 7} y={l.y + 14}>
              {l.text}
            </text>
          </g>
        ))}
      </svg>
      {width >= 600 && (
        <div className="plot-readout">
          <span>
            {frame.phase === 'encode'
              ? t('Input', '输入信号')
              : t('Current query', '当前查询')}
          </span>
          <strong>
            {frame.phase === 'encode' && !frame.mean
              ? t('Text → vector', '文本 → 向量')
              : 'Q ' + pair(run.queryPoint)}
          </strong>
          <small>
            {frame.phase === 'encode'
              ? t(
                  `${frame.terms?.length ?? 0} terms mapped`,
                  `${frame.terms?.length ?? 0} 个词已映射`,
                )
              : frame.phase === 'distance'
                ? t('Euclidean distance · L2', '欧氏距离 · L2')
                : frame.visited.length +
                  ' / ' +
                  run.docs.length +
                  t(' records scored', ' 个距离已计算')}
          </small>
        </div>
      )}
      <div className="plot-caption">
        <span className="caption-light" />
        <strong>{frame.title}</strong>
        <span>
          {frame.phase === 'encode'
            ? t('Text encoding', '文本向量化')
            : frame.phase === 'graph'
              ? t('Graph search', '图索引')
              : frame.phase === 'exact'
                ? t('Exact search', '精确检索')
                : frame.phase === 'distance'
                  ? t('Distance', '距离计算')
                  : t('Comparison', '结果对照')}
        </span>
      </div>
    </div>
  )
}
