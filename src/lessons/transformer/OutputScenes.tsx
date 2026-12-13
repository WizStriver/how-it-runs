import { outcomeAt } from '../../knowledge/language-sampling'
import { useLanguage } from '../../i18n/Language'
import { forward, probabilities, trainBias, vocab, workedColumns } from './model'
import {
  Bars,
  Caption,
  Formula,
  num,
  pct,
  Ribbon,
  Vector,
  type SceneProps,
} from './Figures'

export function GenerationScene({
  run,
  tokens,
  step,
  temperature,
  sampling,
  draw,
}: SceneProps & { temperature: number; sampling: boolean; draw: number }) {
  const { t } = useLanguage()
  const chances = probabilities(run.logits, temperature)
  const best = chances.indexOf(Math.max(...chances))
  let total = 0
  const ends = chances.map((p) => (total += p))
  const sampled = outcomeAt(chances, draw)
  const chosen = sampling ? sampled : best
  const next = [...tokens, vocab[chosen]]
  const shown =
    step === 3 ? probabilities(forward(next).logits, temperature) : chances
  return (
    <>
      {step === 0 && (
        <Vector
          accent
          label={
            t('Last hidden row', '最后位置的隐藏表示') + ' · ' + tokens.at(-1)
          }
          values={run.output[tokens.length - 1]}
        />
      )}
      {step === 0 && (
        <Formula>
          {t('Score for home', 'home 的得分')} ≈{' '}
          {run.output[tokens.length - 1].map((x, i) => `(${num(x)} × ${workedColumns.home[i]})`).join(' + ')}
          {' ≈ '}{num(run.logits[vocab.indexOf('home')])}
        </Formula>
      )}
      {step === 3 && <Ribbon tokens={next} active={next.length - 1} />}
      <Bars
        labels={vocab}
        values={step === 0 ? run.logits : shown}
        probabilities={step > 0}
        highlight={step === 2 ? chosen : undefined}
      />
      {step === 1 && (
        <Formula>p = softmax(logits / {num(temperature)})</Formula>
      )}
      {step === 2 && (
        <Formula>
          {sampling
            ? t('Draw', '抽样数') +
              ' ' +
              num(draw) +
              ' ∈ [' +
              num(ends[chosen - 1] ?? 0, 3) +
              ', ' +
              num(ends[chosen], 3) +
              ')'
            : t('Highest probability', '最大概率') +
              ' ' +
              pct(chances[best])}{' '}
          → {vocab[chosen]}
        </Formula>
      )}
      {step === 3 && (
        <Caption>
          {t(
            `Round 2 · predict the token after “${vocab[chosen]}”`,
            `第二轮 · 预测「${vocab[chosen]}」后面的词元`,
          )}
        </Caption>
      )}
    </>
  )
}
export function LearningScene({
  run,
  tokens,
  step,
  target,
  rate,
}: SceneProps & { target: number; rate: number }) {
  const { t } = useLanguage()
  const lesson = trainBias(run.logits, target, rate)
  if (step === 0)
    return (
      <>
        <Caption>{t('Known training text', '已知的训练文本')}</Caption>
        <Ribbon tokens={[...tokens, vocab[target]]} active={tokens.length} />
        <div className="tf-shift">
          <table>
            <thead>
              <tr>
                <th>{t('Visible prefix', '可见前缀')}</th>
                <th>{t('Observed next token', '实际下一项')}</th>
              </tr>
            </thead>
            <tbody>
              {tokens.map((_, i) => (
                <tr
                  key={i}
                  className={i === tokens.length - 1 ? 'selected' : ''}
                >
                  <td>{tokens.slice(0, i + 1).join(' ')}</td>
                  <td>{tokens[i + 1] ?? vocab[target]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    )
  if (step === 1)
    return (
      <>
        <Bars
          labels={vocab}
          values={lesson.before}
          probabilities
          highlight={target}
        />
        <Formula>
          {t('Target loss', '目标损失')} = −ln({num(lesson.before[target], 4)})
          ≈ {num(lesson.lossBefore, 3)}
        </Formula>
      </>
    )
  if (step === 2)
    return (
      <>
        <div className="tf-shift">
          <table>
            <thead>
              <tr>
                <th>{t('Token', '词元')}</th>
                <th>p − y</th>
                <th>{t('New bias', '新偏置')}</th>
              </tr>
            </thead>
            <tbody>
              {vocab.map((w, i) => (
                <tr className={i === target ? 'selected' : ''} key={w}>
                  <td>{w}</td>
                  <td>{num(lesson.gradient[i], 3)}</td>
                  <td>{num(lesson.bias[i], 3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Formula>
          {vocab[target]} · p − y ≈ {num(lesson.before[target], 3)} − 1 ≈ {num(lesson.gradient[target], 3)}
          <br />
          b′[{vocab[target]}] = 0 − {num(rate)} × (
          {num(lesson.gradient[target], 3)}) ≈ {num(lesson.bias[target], 3)}
        </Formula>
      </>
    )
  return (
    <>
      <Caption>
        {t('One update on the same example', '同一个样本，更新一次')} ·{' '}
        {vocab[target]}
      </Caption>
      <div className="tf-outcomes">
        <div>
          <small>{t('Target probability', '目标概率')}</small>
          <b>
            {pct(lesson.before[target])} → {pct(lesson.after[target])}
          </b>
        </div>
        <div>
          <small>{t('Loss', '损失')}</small>
          <b>
            {num(lesson.lossBefore, 3)} → {num(lesson.lossAfter, 3)}
          </b>
        </div>
      </div>
      <Bars
        labels={vocab}
        values={lesson.after}
        probabilities
        highlight={target}
      />
    </>
  )
}
