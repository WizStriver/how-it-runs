import { examples } from './primitives'
import { useLanguage } from '../../i18n/Language'
import { compareNormOrder, gains, offsets } from './normalization-model'
import { Line, Pick, Working, n, term, list, plus, add, type State } from './Workings'

export function Normalize({ row, initial = 1, affine = false, epsilon = 1e-6 }: {
  row: readonly number[]; initial?: number; affine?: boolean; epsilon?: number
}) {
  const {t} = useLanguage()
  const mean = add(row) / row.length
  const squared = row.map(v => (v - mean) ** 2)
  const variance = add(squared) / row.length
  const scale = Math.sqrt(variance + epsilon)
  return <>
    <Line>{t('Center','中心')}　({plus(row)}) ÷ {row.length} ≈ <b>{n(mean)}</b></Line>
    <Line>{t('Squared gaps','偏差的平方')}　({plus(squared)}) ÷ {row.length} ≈ {n(variance)}</Line>
    <Line>{t('Size','尺度')}　√({n(variance)} + {epsilon}) ≈ <b>{n(scale,5)}</b></Line>
    <Pick title={t('Normalize box', '归一化格子')} labels={row.map((_,i) => String(i+1))} start={initial}>
      {i => {
        const z = (row[i] - mean) / scale
        return <>
          <Line>({n(row[i])} − {term(mean)}) ÷ {n(scale,5)} ≈ <b>{n(z)}</b></Line>
          {affine && <Line>{gains[i]} × {term(z)} + {term(offsets[i])} ≈ <b>{n(gains[i]*z+offsets[i])}</b></Line>}
        </>
      }}
    </Pick>
    <details><summary>{t('Find the average squared gap', '偏差的平方怎样求平均？')}</summary>
      {row.map((v,i) => <Line key={i}>({n(v)} − {term(mean)})² ≈ {n(squared[i])}</Line>)}
      <Line>({plus(squared)}) ÷ {row.length} ≈ <b>{n(variance)}</b></Line>
      <small>{t('Add a tiny amount to avoid dividing by zero. Round only at display.',
        '多加一点点以免除以零。只在显示时取近似数。')}</small>
    </details>
  </>
}

export function NormRow({ choice, step }: State) {
  const { t } = useLanguage()
  const x = compareNormOrder(choice === 3 ? 0 : choice)
  if (step !== 0) return null
  return <Working title={t('Reproduce the row before the two dials', '调旋钮前，先算出这一行')}>
    <Line>{list(x.input)} + {list(x.postUpdate)} = {list(x.postSum)}</Line>
    <Normalize row={x.postSum}/>
  </Working>
}

export function Shortcut({ choice, step }: State) {
  const { t } = useLanguage()
  const { input, enabled, postUpdate, postSum } = compareNormOrder(choice)
  const rules = ['max(0, ' + input[1] + ' + 1)', 'max(0, ' + input[0] + ' − 1)', '−(' + input[2] + ') ÷ 2']
  return <Working title={step === 0 ? t('Supplied rules for these three edits','三格改动的示例规则') : t('Add to the original boxes','逐格加回原数')}>
    {input.map((v,i) => <Line key={i}>{step === 0
      ? <>{enabled ? rules[i] : t('Switched off', '关闭')} → <b>{n(postUpdate[i])}</b></>
      : <>{v} + {term(postUpdate[i])} = <b>{n(postSum[i])}</b></>}</Line>)}
  </Working>
}

export function Spread({ choice, step }: State) {
  const { t } = useLanguage()
  if (step !== 2) return null
  return <Working title={t('Check the divisor for this pair', '用这两个数核对除数')}>
    <Normalize row={examples.featureRows[choice]} epsilon={1e-5} initial={0}/>
  </Working>
}
