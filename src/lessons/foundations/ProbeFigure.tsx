import { useLanguage } from '../../i18n/Language'
import { cards, gateOffsets, carryInputs, guesses, chances, draws, sentence, squashStarts } from '../../knowledge/language-data'
import { outcomeAt } from '../../knowledge/language-sampling'
import { n } from './Operations'
import './probes.css'

type Probe = { choice: number; step: number }

export function Deck({ choice, step }: Probe) {
  const { t } = useLanguage()
  const colors = [t('Red', '红'), t('Blue', '蓝'), t('Green', '绿')]
  const visible = step === 2 ? [...cards, { color: choice, symbol: '★' }, { color: choice, symbol: '○' }] : cards
  const keep = visible.filter(card => card.color === choice)
  const stars = keep.filter(card => card.symbol === '★').length
  return <figure className="word-probe">
    <div className="word-probe-strip">
      {visible.map(({ color, symbol }, i) => <span key={i}
        data-on={color === choice && symbol === '★' || undefined}
        data-off={color !== choice || undefined} data-new={i >= cards.length || undefined}>
        {i >= cards.length ? '+' : colors[color]} {symbol}
      </span>)}
    </div>
    <figcaption>{colors[choice]} · ★ {stars} + ○ {keep.length - stars} → {keep.length}</figcaption>
  </figure>
}

export function Gate({ choice, step }: Probe) {
  const { t } = useLanguage()
  const x = 1 + gateOffsets[choice] + (step === 2 ? .1 : 0)
  const y = step ? Math.max(0, x) : x
  return <figure className="word-probe">
    <div className="word-probe-strip">
      <span>{n(x)}</span> → <span>{!step ? t('Score', '得分') : 'max(0, x)'}</span> →
      <span data-on>{n(y)}</span>
    </div>
    <div className="word-probe-track" aria-hidden="true">
      <i style={{ left: '40%' }} /><i data-pin style={{ left: (y + 2) * 20 + '%' }} />
    </div>
    <figcaption>−2　 ·　 −1　 ·　 0　 ·　 1　 ·　 2　 ·　 3</figcaption>
  </figure>
}

export function Carry({ choice, step }: Probe) {
  const { t } = useLanguage()
  const [a, b] = carryInputs[choice]
  const old = step === 2 ? a : 0
  const word = step === 1 ? a : step === 2 ? b : 0
  return <figure className="word-probe">
    <div className="word-probe-strip">
      <span>{t('Old', '旧')} {old}</span> ÷ 2 → <span data-on>{old / 2}</span>
      + <span>{t('New', '新')} {word}</span> = <span data-on>{old / 2 + word}</span>
    </div>
    <div className="word-probe-track" aria-hidden="true">
      <b style={{ width: old / 12 * 100 + '%' }} /><b data-add style={{ width: word / 6 * 100 + '%' }} />
    </div>
    <figcaption>{t('Full track = six points', '整条长 6 分')} · {old / 2} + {word} = {old / 2 + word}</figcaption>
  </figure>
}

export function Feedback({ choice, step }: Probe) {
  const { t } = useLanguage()
  return <figure className="word-probe">
    <div className="word-probe-strip">
      {guesses.map((word, i) => <span key={word} data-on={step === 1 && i === choice || undefined}
        data-off={step === 1 && i !== choice || undefined}>
        {i ? t('Guess', '猜测') : t('Record', '记录')} · {word}
      </span>)}
    </div>
    <figcaption>〈start〉 → {step ? guesses[choice] : '?'} → ?</figcaption>
  </figure>
}

export function Sample({ choice, step }: Probe) {
  const draw = draws[choice], hit = outcomeAt(chances, draw)
  const left = chances.slice(0, hit).reduce((s, v) => s + v, 0)
  return <figure className="word-probe">
    <div className="word-probe-track word-probe-interval">
      {chances.map((p, i) => <b key={i} data-active={step && i === hit || undefined}
        style={{ width: p * 100 + '%' }}>{'ABC'[i]}</b>)}
      {step === 1 && <i data-pin style={{ left: draw * 100 + '%' }} />}
    </div>
    <figcaption>{step ? `${n(left)} ≤ ${draw} < ${n(left + chances[hit])} → ${'ABC'[hit]}` : '0 → 0.2 → 0.7 → 1'}</figcaption>
  </figure>
}

export function Loss({ choice, step }: Probe) {
  return <figure className="word-probe">
    <div className="word-probe-strip">
      {[1, .5, .25].map((p, i) => <span key={i} data-on={i === choice || undefined} data-off={i > choice || undefined}>
        {p}{!!step && ' → ' + n(-Math.log(p), 3)}
      </span>)}
    </div>
    <figcaption>{step ? `${choice} × ln(2) ≈ ${n(choice * Math.LN2)}` : '1' + ' ÷ 2'.repeat(choice) + ' = ' + 2 ** -choice}</figcaption>
  </figure>
}

export function Window({ choice, step }: Probe) {
  const { t } = useLanguage()
  return <figure className="word-probe">
    <div className="word-probe-strip">
      <span>〈start〉</span>
      {sentence.map((word, i) => <span key={i} data-on={!!step && i === choice || undefined}>
        {i < choice + step ? word : '•••'}
      </span>)}
    </div>
    <figcaption>{t('Visible clues', '可见正文')} {choice} → {step ? sentence[choice] : '?'}</figcaption>
  </figure>
}

export function Squash({ choice, step }: Probe) {
  const input = squashStarts[choice] + step * .1
  const curve = Array.from({ length: 81 }, (_, i) => i / 16 - 2.5)
  const x = (z: number) => 115 + z * 43, y = (z: number) => 50 - Math.tanh(z) * 42
  return <figure className="word-probe">
    <svg viewBox="0 0 230 100" width="100%" height="110" aria-hidden="true">
      <path d="M0 50H230 M115 0V100" stroke="currentColor" opacity=".45" />
      <polyline points={curve.map(z => x(z) + ',' + y(z)).join(' ')} fill="none" stroke="var(--mint)" strokeWidth="2" />
      <path d={`M${x(input)} 50 V${y(input)} H115`} fill="none" stroke="currentColor" strokeDasharray="3 3" />
      <circle cx={x(input)} cy={y(input)} r="4" fill="white" />
    </svg>
    <figcaption>tanh({n(input)}) ≈ {n(Math.tanh(input))}</figcaption>
  </figure>
}
