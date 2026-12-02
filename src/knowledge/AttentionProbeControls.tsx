import { useLanguage } from '../i18n/Language'
import { probeChoice } from './attention-probe'
import './attention-probe.css'

type Props = {
  choice: number
  change: (choice: number) => void
}

export function AttentionProbeControls({ choice, change }: Props) {
  const { t } = useLanguage()
  const masked = choice < 2
  const noun = choice % 2 === 0 ? 'cat' : 'dog'

  return (
    <div className="attention-interventions">
      <fieldset>
        <legend>{t('Causal mask', '因果遮罩')}</legend>
        {[true, false].map(on => (
          <button
            key={String(on)}
            type="button"
            aria-pressed={masked === on}
            onClick={() => { if (masked !== on) change(probeChoice(on, noun)) }}
          >
            {on ? t('Mask on', '开启遮罩') : t('Mask off', '关闭遮罩')}
          </button>
        ))}
      </fieldset>
      <fieldset>
        <legend>{t('Final input noun', '末尾输入名词')}</legend>
        {(['cat', 'dog'] as const).map(word => (
          <button
            key={word}
            type="button"
            aria-pressed={noun === word}
            onClick={() => { if (noun !== word) change(probeChoice(masked, word)) }}
          >
            {word}
          </button>
        ))}
      </fieldset>
    </div>
  )
}
