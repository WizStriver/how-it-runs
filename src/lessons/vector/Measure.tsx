import { useLanguage } from '../../i18n/Language'
import { fmt, pair, type Experiment, type Sample, type Scene } from './scene'

export type Leg = 'fruit' | 'roast' | 'line'

export function Measure({ run, cup, leg, select }: {
  run: Experiment
  cup: Sample
  leg: Leg
  select: (next: Leg) => void
}) {
  const { t } = useLanguage()
  const [x, y] = run.queryPoint
  const [a, b] = cup.point
  const dx = Math.abs(x - a), dy = Math.abs(y - b)
  const side = leg === 'fruit' ? dx : dy
  const total = dx * dx + dy * dy
  const legs = [
    ['fruit', t('Across', '横着量'), x, a, dx],
    ['roast', t('Up or down', '竖着量'), y, b, dy],
  ] as const
  return <div className="measure">
    <p>{t('Trace the two sides, then the shortcut. A gap is always positive or zero.',
      '依次看两条边和直线。相差几格，用大数减小数。')}</p>
    {legs.map(([id, label, u, v, gap]) =>
      <button type="button" key={id} aria-pressed={leg === id} onClick={() => select(id)}>
        <b>{label}</b>
        <code>{fmt(Math.max(u, v))} − {fmt(Math.min(u, v))} ≈ {fmt(gap)}</code>
      </button>)}
    <button type="button" aria-pressed={leg === 'line'} onClick={() => select('line')}>
      <b>{t('Straight', '量直线')}</b>
      <code>√{fmt(total)} ≈ {fmt(Math.sqrt(total))}</code>
    </button>
    <div className="formula" aria-live="polite">
      {leg === 'line' ? <>
        <span>{t('The square on the shortcut has the area of both smaller squares together. Find its side by taking the square root.',
          '直角三角形有条规律。沿两条短边各画一个正方形，面积加起来，正好等于斜边上正方形的面积。开平方就能找回边长。')}</span>
        <code>{fmt(dx)}² + {fmt(dy)}² ≈ {fmt(dx * dx)} + {fmt(dy * dy)} ≈ {fmt(total)}</code>
      </> : <>
        <span>{leg === 'fruit' ? t('Hold roast still. Square the fruit gap.', '烘焙不动。把果香差乘自己。') :
          t('Hold fruit still. Square the roast gap.', '果香不动。把烘焙差乘自己。')}</span>
        <code>{fmt(side)} × {fmt(side)} ≈ {fmt(side * side)}</code>
      </>}
      <small>{t('Only the display rounds to two decimals.', '只在显示时四舍五入到两位小数。')}</small>
    </div>
  </div>
}

/** Each discovery changes the shortlist. Opening an already scored cup does not. */
export function Shortlist({ run, frame }: { run: Experiment; frame: Scene }) {
  const { t } = useLanguage()
  const previous = run.frames[run.frames.indexOf(frame) - 1]
  const prior = previous?.phase === frame.phase ? previous.best : []
  const cup = run.docs.find(d => d.id === frame.active)
  if (!cup) return null
  const name = (id: string) => run.docs.find(d => d.id === id)!.name
  if (previous?.phase === frame.phase && previous.visited.includes(cup.id)) {
    const unvisited = run.edges.flatMap(([a, b]) => a === cup.id ? [b] : b === cup.id ? [a] : [])
      .filter(id => !frame.visited.includes(id))
    return <p className="frontier">{t('Already measured. Unseen neighbors', '已量过，不重复计数。还没量过的邻居')} · {unvisited.map(name).join(t(', ', '、'))}</p>
  }
  const dx = run.queryPoint[0] - cup.point[0], dy = run.queryPoint[1] - cup.point[1]
  const rank = frame.best.findIndex(r => r.id === cup.id)
  const removed = prior.find(old => !frame.best.some(r => r.id === old.id))
  return <div className="formula rank-change">
    {frame.from && <span>{t('Follow the link', '沿线发现')} · {name(frame.from)} → {cup.name}</span>}
    <span>{t('Measure from Q', '从 Q 量直线')} → {cup.name}</span>
    <code>{pair(run.queryPoint)} → {pair(cup.point)}</code>
    <code>√({fmt(Math.abs(dx))}² + {fmt(Math.abs(dy))}²) ≈ {fmt(Math.hypot(dx, dy))}</code>
    <strong>{rank === -1 ? t('Outside the first three', '没挤进前三名') :
      t(`In at #${rank + 1}`, `排到第 ${rank + 1} 名`)}
      {removed && t(` · ${name(removed.id)} drops out`, ` · ${name(removed.id)} 退出`)}</strong>
  </div>
}

export function MissedCups({ run }: { run: Experiment }) {
  const { t } = useLanguage()
  const third = run.approx[2]
  const missed = run.exact.filter(c => !run.approx.some(r => r.id === c.id))
  if (!missed.length || !third) return null
  const doc = (id: string) => run.docs.find(d => d.id === id)!
  return <div className="formula">
    <span>{t('Never measured on the shortcut', '图搜索没量到的杯子')}</span>
    {missed.map(r => {
      const cup = doc(r.id)
      const [dx, dy] = cup.point.map((v, i) => Math.abs(run.queryPoint[i] - v))
      return <div key={r.id}>
        <strong>{cup.name} {pair(cup.point)}</strong>
        <code>√({fmt(dx)}² + {fmt(dy)}²) ≈ {fmt(r.distance)}</code>
        {third.distance === r.distance
          ? t('Tied with third. The smaller ID wins.', '与第三名一样近，按编号先后选。')
          : <>{t('Closer than', '比图中第三名更近')} · {doc(third.id).name}
            <code>{fmt(third.distance)} − {fmt(r.distance)} ≈ {fmt(third.distance - r.distance)}</code></>}
      </div>
    })}
  </div>
}
