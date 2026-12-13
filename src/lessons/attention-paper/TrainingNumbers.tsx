import { useLanguage } from '../../i18n/Language'
import { adamSteps } from './experimental-math'
import { batchRows, targetShares, trainingRound } from './experimentSamples'
import { Line, Working, n, term, plus, pct, type State } from './Workings'

export function Training({choice, step}: State) {
  const { t } = useLanguage()
  const { target, slope, delta, cat, targetP } = trainingRound(choice)
  if (step === 0) return <Working title={t('Give cat the dial score and dog a fixed zero','给 cat 旋钮读数，dog 固定为 0')}>
    <Line>cat → e⁰ = 1　 dog → e⁰ = 1</Line>
    <Line>1 ÷ (1 + 1) = <b>50%</b></Line>
  </Working>
  if (step === 1) {
    const loss = (w:number) => Math.log1p(Math.exp(choice ? w : -w))
    const left = loss(-.01), right = loss(.01)
    return <Working title={t('Check the slope by nudging the dial','往两边试一小步，核对斜率')}>
      <small>{t('Divide the change in loss by the distance between trials. The smaller loss is downhill.',
        '用两次损失之差除以旋钮读数的间隔。损失小的一边是下坡。')}</small>
      <Line>w = −0.01 → {n(left,6)}　 w = 0.01 → {n(right,6)}</Line>
      <Line>({n(right,6)} − {n(left,6)}) ÷ 0.02 ≈ <b>{slope}</b></Line>
      <details><summary>{t('Check the two losses', '这两笔损失从哪来？')}</summary>
        {[-.01,.01].map(w => <Line key={w}>P({target}) = {choice ? 1 : n(Math.exp(w))} ÷ ({n(Math.exp(w))} + 1) ≈ {n(Math.exp(-loss(w)),6)} → −ln P ≈ {n(loss(w),6)}</Line>)}
        <small>{t('ln reverses raising e to a power. A smaller chance means a bigger penalty.',
          'ln 是算 e 的次方的逆运算。猜中的机会越小，记的代价就越大。')}</small>
      </details>
    </Working>
  }
  return <Working title={t('Update the dial, then recount the tickets','调完旋钮，重新数票')}>
    <Line>w ≈ −0.2 × {term(slope)} ÷ √{n(slope**2)} = <b>{n(delta)}</b></Line>
    <small>{t('On the first Adam step the corrected values are the slope and its square. We omit the tiny safety term here.',
      'Adam 第一步校正后的两笔记录就是斜率和斜率平方。这里略去了防止除零的极小数。')}</small>
    <Line>P(cat) ≈ {n(Math.exp(delta))} ÷ ({n(Math.exp(delta))} + 1) ≈ {pct(cat)}</Line>
    <Line>P(dog) ≈ 1 − {n(cat)} ≈ {pct(1-cat)}</Line>
    <Line>{target}　−ln({n(targetP)}) ≈ <b>{n(-Math.log(targetP),3)}</b></Line>
  </Working>
}

export function Adam({ choice, step }: State) {
  const { t } = useLanguage()
  const slope = choice ? -1 : 1
  const [first,last] = adamSteps([1,slope],.1)
  if (step === 0) return <Working title={t('A slope of +1 starts both records', '两份记录都从第一次斜率 +1 算起')}>
    <Line>m₁　0.9 × 0 + 0.1 × 1 = <b>{n(first.first)}</b></Line>
    <Line>v₁　0.98 × 0 + 0.02 × 1² = <b>{n(first.second)}</b></Line>
  </Working>
  if (step === 1) return <Working title={t('Remove the weight of the starting zero','去掉起始零值占的份额')}>
    <Line>v₂　0.98 × 0.02 + 0.02 × {term(slope)}² ≈ {n(last.second)}</Line>
    <Line>m̂₂　{n(last.first)} ÷ (1 − 0.81) ≈ <b>{n(last.mean)}</b></Line>
    <Line>v̂₂　{n(last.second)} ÷ (1 − 0.9604) ≈ <b>{n(last.square)}</b></Line>
    <small>{t('The original zero kept 0.9 × 0.9 of the first record and 0.98 × 0.98 of the second.',
      '两轮之后，原来的零在第一份里还占 0.9 × 0.9，在第二份里还占 0.98 × 0.98。')}</small>
  </Working>
  return <Working title={t('Add the two moves, starting from zero','从零开始，把两次移动加起来')}>
    {[first,last].map((x,i)=><Line key={i}>−0.1 × {term(x.mean)} ÷ (√{n(x.square)} + 10⁻⁹) ≈ {n(x.delta)}</Line>)}
    <Line>0 + {term(first.delta)} + {term(last.delta)} ≈ <b>{n(last.weight)}</b></Line>
  </Working>
}

export function Padding({ choice, step }: State) {
  const {t} = useLanguage()
  if (step === 2) return null
  const {groups, padding} = batchRows(choice)
  return <Working title={t('One square per source token','一格放一个原文词元')}>
    {groups.map(([a,b],i)=><div className="workings-batch" key={a+'-'+b}>
      <div>{[a,b].map(size=><div key={size}>
        {Array.from({length:step ? b : size},(_,j)=><i key={j} aria-hidden="true" data-pad={j>=size}/>)}
      </div>)}</div>
      {step ? <Line>{b} − {a} = <b>{padding[i]}</b></Line> : <Line>{a} + {b} = {a+b}</Line>}
    </div>)}
    <Line>{step ? t('Dotted spaces', '虚线空格') : t('Real tokens', '实际词元')}　{plus(step ? padding : groups.flat())} = <b>{step ? padding[0]+padding[1] : 18}</b></Line>
  </Working>
}

export function Smoothing({ choice, step }: State) {
  const { t } = useLanguage()
  const { target, prediction, loss } = targetShares(choice)
  if (!step) return null
  const costs = target.map((value,i)=>-value*Math.log(prediction[i]))
  return <Working title={t('Target share × cost of each guess','目标份额乘以各自的代价')}>
    {costs.map((cost,i)=><Line key={i}>{target[i]} × {n(-Math.log(prediction[i]))} ≈ {n(cost)}</Line>)}
    <Line>{plus(costs)} ≈ <b>{n(loss)}</b></Line>
    <small>{t('Each alternative costs more per share because the model gave it just 1%.',
      '模型只留给每个备选词 1% 的机会，因此每一份目标分给它都要付更高代价。')}</small>
  </Working>
}
