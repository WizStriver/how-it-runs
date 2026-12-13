import { useState } from 'react'
import { useLanguage } from '../i18n/Language'
import { encoderVocabulary, type traceEncoder } from './encoder'
import './encoder-work.css'

type Trace = ReturnType<typeof traceEncoder>
const n = (x: number) => Number(x.toFixed(7))
const factor = (x: number) => x < 0 ? `(${n(x)})` : String(n(x))

export function ScoreWork({ trace }: { trace: Trace }) {
  const { t } = useLanguage()
  const { q, p, n: berry, positive, negative, loss } = trace.before
  const [x, y] = q.vector
  return <div className="encoder-work">
    <b>{t('How far behind is cocoa?', '可可离目标还差多少？')}</b>
    {[p, berry].map(({ tokens, vector: [a, b] }, i) => <code key={i}>
      {tokens[0]} · {n(x)} × {factor(a)} + {factor(y)} × {factor(b)} = {n(i ? negative : positive)}
    </code>)}
    <span>{t('We ask cocoa to lead by half a point. That half is our rule. Add it to berry’s score to get the target.',
      '这次规定可可至少领先半分。这半分由我们定。给莓果的分数加上半分，就是可可要达到的分数。')}</span>
    <code>{t('Target', '目标')} · {n(negative)} + {trace.margin} = {n(negative + trace.margin)}</code>
    <code>{t('Still needed', '还差')} · {n(negative + trace.margin)} − {factor(positive)} = {n(negative + trace.margin - positive)}</code>
    <strong>{loss === 0 ? t('At or above target. Nothing to fix, so the loss is 0.', '已经够了，多出来的分不算欠分，损失为 0。') :
      t(`Only the missing points count as loss. Here we need ${n(loss)}.`, `只把欠的分算作损失。这里还欠 ${n(loss)} 分。`)}</strong>
  </div>
}

export function UpdateWork({ trace }: { trace: Trace }) {
  const { t } = useLanguage()
  const [row, choose] = useState(0)
  const { q, p, n: berry, loss, gradient } = trace.before
  const old = [q, p, berry][row].vector
  return <div className="encoder-work">
    <b>{t('Which numbers tell this card how to move?', '这张卡该往哪边走？')}</b>
    <div className="encoder-choice">
      {encoderVocabulary.map((word, j) => <button type="button" key={word}
        aria-pressed={j === row} onClick={() => choose(j)}>{word}</button>)}
    </div>
    {loss === 0 ? t('The lead already meets our rule. All six changes are zero.',
      '已经达到要求，六个数都不用改。') :
      <div key={row} aria-live="polite">
        <span>{t('While points are missing, the gap grows with berry’s score and shrinks with cocoa’s. In a product, nudging one number changes the result at a rate set by its partner.',
          '还欠分时，莓果得分越高就欠得越多，可可得分越高就欠得越少。两个数相乘，只动其中一个，另一个就决定乘积变化多快。')}</span>
        <strong>{[
          t('rich appears in both scores. Take berry’s number minus cocoa’s in each slot.',
            'rich 参与两次打分。每格乘过莓果的数，也乘过可可的数，所以用莓果减可可。'),
          t('cocoa multiplies rich. Its score reduces the gap, so take the opposite of rich.',
            '可可和 rich 相乘。可可分数要从缺口里减掉，所以取 rich 的相反数。'),
          t('berry multiplies rich. Its score adds to the gap, so keep rich’s sign.',
            '莓果和 rich 相乘。莓果分数加进缺口，所以直接取 rich 的数。'),
        ][row]}</strong>
        {old.map((value, i) => {
          const coefficient = row === 0 ? `${n(berry.vector[i])} − ${factor(p.vector[i])}` :
            `${row === 1 ? '−1' : '1'} × ${factor(q.vector[i])}`
          return <div key={i}>
            <code>{i === 0 ? 'x' : 'y'} · {t('rate of change', '变化率')}　{coefficient} = {n(gradient[row][i])}</code>
            <code>{t('New value', '新数')}　{n(value)} − {trace.rate} × {factor(gradient[row][i])} = {n(trace.trained[row][i])}</code>
          </div>
        })}
        <small>{t('These two rates form the gradient. Subtract half of each to reduce the gap. The half-step is a choice separate from the half-point lead.',
          '这两个变化率放在一起就是梯度。往相反方向走，缺口就会变小。这里选的步长是 0.5，和要求领先的 0.5 分是两个独立的设定。')}</small>
      </div>}
  </div>
}
