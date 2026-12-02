import { useLanguage } from '../../i18n/Language'
import { compareNormOrder } from './normalization-model'
import './norm-figure.css'

export function NormOrderFigure({ choice, step }: { choice: number; step: number }) {
  const { t } = useLanguage()
  const run = compareNormOrder(choice)
  const add = '+ x₂'
  const paths = [
    {
      label: t('Paper · post-norm', '原论文 · 后归一化'),
      cells: [['F', run.postUpdate[1]], [add, run.postSum[1]], ['LN', run.post.result[1]]],
    },
    {
      label: t('Annotated code · pre-norm', '注释版代码 · 前归一化'),
      cells: [['LN', run.pre.result[1]], ['F', run.preUpdate[1]], [add, run.preSum[1]]],
    },
  ] as const
  return <figure className="exp-figure norm-figure">
    <figcaption>
      <strong>{t('Follow the middle feature', '追踪中间一格')}</strong>
      <span>{t('Original input', '原始输入')} x₂ = {run.input[1]}</span>
    </figcaption>
    {paths.map((path, i) => <div className="norm-lane" key={path.label} data-active={step === i + 1}>
      <strong>{path.label}</strong>
      <ol aria-label={path.label}>{path.cells.map(([op, value]) =>
        <li key={op}>
          <code>{op}</code>
          <output aria-label={step <= i ? t('Pending', '待计算') : undefined}>{step <= i ? '…' : Number(value.toFixed(3))}</output>
        </li>
      )}</ol>
    </div>)}
  </figure>
}

