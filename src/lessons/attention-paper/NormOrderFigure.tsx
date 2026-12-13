import { useLanguage } from '../../i18n/Language'
import { compareNormOrder } from './normalization-model'
import { Normalize, Shortcut } from './Normalize'
import { Line, Working, n } from './Workings'
import './experiment-figure.css'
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
    {step === 0 ? <Shortcut choice={choice} step={0}/> :
      <Working title={step === 1 ? t('Measure the sum','量相加后的整行') : t('Measure the original','先量原来这一行')}>
        <Normalize row={step === 1 ? run.postSum : run.input} affine/>
        {step === 2 && run.enabled && <Line>{t('Middle edit uses box 1','中间格的改动要看第 1 格')}
          max(0, {n(run.pre.result[0])} − 1) ≈ <b>{n(run.preUpdate[1])}</b></Line>}
      </Working>}
  </figure>
}
