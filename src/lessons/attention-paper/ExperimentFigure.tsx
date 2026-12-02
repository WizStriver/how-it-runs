import { useLanguage } from '../../i18n/Language'
import { beamTrace, learningRate, pathFrontier, scheduleSteps } from './experimental-math'
import { NormOrderFigure } from './NormOrderFigure'
import './experiment-figure.css'

type FigureState = { choice: number; step: number }

const warmup = 4000
const lastStep = scheduleSteps[scheduleSteps.length - 1]
const peak = learningRate(warmup)
const plotX = (s: number) => s / lastStep * 100
const plotY = (s: number) => 96 - 90 * learningRate(s) / peak
function scheduleLine(start: number, end: number, samples: number) {
  return Array.from({ length: samples + 1 }, (_, i) => {
    const s = start + i * (end - start) / samples
    return [plotX(s), plotY(s)].join(',')
  }).join(' ')
}
const rising = scheduleLine(0, warmup, 1)
const falling = scheduleLine(warmup, lastStep, 80)

function RatePlot({ choice, step }: FigureState) {
  const { t } = useLanguage()
  const selected = scheduleSteps[choice]
  const rate = learningRate(selected)
  const displayStep = selected.toLocaleString('en-US')
  const x = plotX(selected), y = plotY(selected)
  return <figure className="exp-figure exp-schedule">
    <figcaption><strong>{t('Learning rate across training', '学习率怎样随训练变化')}</strong>
      <span>{t('Step ', '步数 ')}{displayStep} · {rate.toFixed(7)}</span></figcaption>
    <div className="exp-graph">
      <div className="exp-y-axis" aria-hidden="true"><span>{peak.toFixed(5)}</span><span>0</span></div>
      <div className="exp-rate-area" role="img" aria-label={t(
        `The learning rate rises to ${peak.toFixed(7)} at step 4,000. At step ${displayStep} it is ${rate.toFixed(7)}.`,
        `学习率在第 4000 步达到 ${peak.toFixed(7)}。第 ${selected} 步的学习率为 ${rate.toFixed(7)}。`,
      )}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {[6, 51, 96].map(h => <path className="exp-gridline" key={h} d={`M0 ${h} H100`} />)}
          <polygon className="exp-rate-fill" points={rising + ' ' + falling + ' 100,96 0,96'} />
          <path className="exp-gridline exp-warmup-limit" d={`M${plotX(warmup)} 0 V96`} />
          <polyline className="exp-warmup" points={rising} />
          <polyline className="exp-decay" points={falling} />
          <path className="exp-cursor" d={`M${x} ${y} V96`} />
        </svg>
        <i className={'exp-rate-dot' + (step === 1 ? ' is-selected' : '')} style={{ left: x + '%', top: y + '%' }} />
      </div>
      <div className="exp-x-axis" aria-hidden="true"><span>0</span><span>4,000</span><span>16,000</span></div>
    </div>
    <div className="exp-plot-key"><span>{t('Linear warmup', '线性预热')}</span><span>{t('Inverse-square-root decay', '平方根倒数衰减')}</span>
      <em>{t('Training steps →', '训练步数 →')}</em></div>
  </figure>
}

type Fork = { from: number; to: number; state: 'open' | 'cut' | 'winner' | 'other' }
function ForkLines({ forks }: { forks: Fork[] }) {
  return <svg className="exp-fork-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    {forks.map(({from, to, state}) => <path key={from + '-' + to} className={'exp-fork-' + state}
      d={`M0 ${from} C45 ${from}, 55 ${to}, 100 ${to}`} />)}
  </svg>
}

function BeamTree({ choice, step }: FigureState) {
  const { t } = useLanguage()
  const width = choice + 1
  const { kept, expanded, winner } = beamTrace(width)
  const roots = beamTrace(2).kept
  const leaves: { text: string; amount: string; state: Fork['state'] }[] = []
  roots.forEach(root => {
    for (const [word] of root.next) {
      const text = root.prefix + ' ' + word
      const candidate = expanded.find(b => b.text === text)
      const state = !candidate ? 'cut' : step < 2 ? 'open' : text === winner.text ? 'winner' : 'other'
      leaves.push({ text, amount: candidate?.chance.toFixed(3) ?? '', state })
    }
  })
  return <figure className="exp-figure">
    <figcaption><strong>{t('Candidate translation tree', '候选译文树')}</strong>
      <span>{t('Beam width', '束宽')} {width}</span></figcaption>
    <div className={'exp-tree' + (step === 0 ? ' first-fork' : '')}>
      <div className="exp-tree-level"><div className="exp-tree-node"><b>{t('Start', '起点')}</b></div></div>
      <ForkLines forks={roots.map((root,i) => ({ from:50, to:25 + 50 * i, state: kept.includes(root) ? 'open' : 'cut' }))}/>
      <div className="exp-tree-level">{roots.map(root => {
        const keptHere = kept.includes(root)
        return <div className={'exp-tree-node ' + (keptHere ? 'open' : 'cut')} key={root.prefix}>
          <b>{root.prefix}</b><small>{root.chance.toFixed(2)}</small>
          <span>{keptHere ? t('✓ kept', '✓ 保留') : t('× pruned', '× 剪掉')}</span>
        </div>
      })}</div>
      {step > 0 && <>
        <ForkLines forks={leaves.map((leaf,i) => ({ from: i < 2 ? 25 : 75, to: 12.5 + 25*i, state: leaf.state }))} />
        <div className="exp-tree-level">{leaves.map(leaf => <div key={leaf.text} className={'exp-tree-node leaf ' + leaf.state}>
          <b>{leaf.text}</b><small>{leaf.state === 'cut' ? t('× unscored', '× 未评分') :
            (leaf.state === 'winner' ? '★ ' : '') + leaf.amount}</small>
        </div>)}</div>
      </>}
    </div>
    <div className="exp-diagram-note">{step === 0 ? t('A pruned prefix cannot produce a candidate in the next round.', '第一轮剪掉的前缀，下一轮无法再生成候选。') :
      step === 1 ? t('Each new path has a joint probability. Compare children across all surviving prefixes.', '每条展开的路径都有联合概率。把不同前缀的后继放在一起比较。') :
      t('★ Highest joint probability among the equal-length candidates', '★ 等长候选中联合概率最高的译文')}</div>
  </figure>
}

function SeatPath({ choice, step }: FigureState) {
  const { t } = useLanguage()
  const { hops, reachable } = pathFrontier(choice, step)
  const seats = [1,2,3,4,5,6,7,8]
  const x = (seat: number) => (seat - .5) * 12.5
  return <figure className="exp-figure exp-path">
    <figcaption><strong>{t('Who has received the message?', '消息已经传到谁那里？')}</strong>
      <span>{t('Hops', '传递次数')} {hops} · {reachable}/8</span></figcaption>
    <div className="exp-seat-flow">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {seats.slice(1).map(to => {
          const from = choice === 0 ? to - 1 : 1
          const height = 96 - (choice === 0 ? 62 : 20 + 22 * (to - from))
          return <path key={to} className={to <= reachable ? 'arrived' : ''}
            d={`M${x(from)} 99 Q${(x(from)+x(to))/2} ${height}, ${x(to)} 99`} />
        })}
      </svg>
      <ol>{seats.map(seat => <li key={seat} className={seat <= reachable ? 'arrived' : ''} aria-label={
        t(`Seat ${seat}, ${seat <= reachable ? 'received' : 'waiting'}`, `座位 ${seat}，${seat <= reachable ? '已收到' : '等待中'}`)
      }><b>{seat}</b><span aria-hidden="true">{seat <= reachable ? '✓' : '·'}</span></li>)}</ol>
    </div>
    <div className="exp-diagram-note">{t('✓ Received', '✓ 已收到')}<span aria-hidden="true">　·　</span>
      {choice === 0 ? t('Only the next seat can hear each send.', '每次只有下一个座位能听到。') :
        t('Every seat can hear the first sender.', '所有座位都能直接听到第一个人。')}</div>
  </figure>
}

export function ExperimentFigure({ id, choice, step }: FigureState & { id: string }) {
  if (id === 'norm-order') return <NormOrderFigure choice={choice} step={step}/>
  if (id === 'schedule') return <RatePlot choice={choice} step={step}/>
  if (id === 'beam') return <BeamTree choice={choice} step={step}/>
  if (id === 'path-count') return <SeatPath choice={choice} step={step}/>
  return null
}
