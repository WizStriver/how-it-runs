import { useId, useState } from 'react'
import { useLanguage } from '../i18n/Language'
import type { FirstLook } from '../knowledge/firstLook'
import { Icon } from './Icon'
import './first-guess.css'

export function FirstGuess({ item }: { item: FirstLook }) {
  const { t } = useLanguage()
  const [pick, setPick] = useState<number | null>(null)
  const question = useId()
  const result = useId()
  return (
    <section className="first-guess" aria-labelledby={question}>
      <div className="guess-line">
        <div>
          <strong>{t('Take a guess', '先猜一猜')}</strong>
          <p id={question}>{t(...item.prompt)}</p>
        </div>
        <div className="guess-choices">
          {item.choices.map((choice, index) => (
            <button type="button" key={index}
              aria-pressed={pick === index} aria-controls={result}
              data-answer={pick !== null && item.correct === index || undefined}
              onClick={() => setPick(pick === index ? null : index)}>
              {pick !== null && item.correct === index && <Icon name="check" size={15} />}
              {t(...choice)}
            </button>
          ))}
        </div>
      </div>
      <div aria-live="polite" id={result}>
        {pick !== null && <p className="guess-reason" key={pick}>
          <b>{pick === item.correct
            ? t('You got it.', '猜对了。')
            : t('The answer is “' + item.choices[item.correct][0] + '”.', '答案是「' + item.choices[item.correct][1] + '」。')}</b>
          {' '}{t(...item.why)}
        </p>}
      </div>
    </section>
  )
}
