import { useLanguage } from '../../i18n/Language'
import { testScores, variation, bleuRound, lengthScore, letterPairs } from './experimentSamples'
import { Line, Pick, Working, n, plus, type State } from './Workings'

function windows(words:string[], width:number) {
  return Array.from({length:words.length-width+1},(_,i)=>words.slice(i,i+width).join(' '))
}

export function ClippedPhrases({choice, step}: State) {
  const { t } = useLanguage()
  const { reference, candidate, matches, totals, precisions, bp, score } = bleuRound(choice)
  if (!step) return <Working title={t('Slide a window along the translation','沿着译文逐段核对')}>
    <small>{t('Reference','参考句')}　{reference.join(' ')}</small>
    <Pick title={t('Window length','连续词数')} labels={['1','2','3','4']}>
      {k => {
        const unused = windows(reference,k+1)
        return <>
          {windows(candidate,k+1).map((phrase,i) => {
            const index = unused.indexOf(phrase)
            if (index >= 0) unused.splice(index,1)
            return <Line key={i}><span className="workings-match" data-hit={index >= 0}>
              {index >= 0 ? '✓' : '×'} {phrase}</span></Line>
          })}
          <Line>{matches[k]} ÷ {totals[k]} ≈ <b>{n(precisions[k])}</b></Line>
          <small>{t('A tick uses up one copy from the reference. A cross means there is no unused copy.',
            '每个勾都用掉参考句里的一份相同片段。打叉表示已经没有可用的了。')}</small>
        </>
      }}
    </Pick>
  </Working>
  const product = precisions.reduce((a,b)=>a*b,1)
  return <Working title={t('Combine the four match fractions','把四组命中比例合起来')}>
    <Line>{matches.map((m,i)=>m+'/'+totals[i]).join(' × ')} = {n(product)}</Line>
    <Line>√(√{n(product)}) ≈ <b>{n(product**.25)}</b></Line>
    <Line>BP　{candidate.length < reference.length
      ? <>e<sup>1 − {reference.length} / {candidate.length}</sup> ≈ {n(bp)}</>
      : t('No missing length → 1','长度足够 → 1')}</Line>
    <Line>100 × {n(product**.25)} × {n(bp)} ≈ <b>{n(score,1)}</b></Line>
    <small>{t('Two square roots give one fourth root. Keep the unrounded values for the final multiplication.',
      '开两次平方根就是开四次方。最后的乘法使用未舍入的数。')}</small>
  </Working>
}

export function Symbols({choice, step}: State) {
  const {t}=useLanguage()
  const {ranked, words, winner, example, pieces} = letterPairs(choice)
  if (step === 1) return <Working title={t('One shortcut replaces two letters', '用一个符号替换两个字母')}>
    <Line><b>{winner.split('').join(' | ')}</b> | {example.slice(2).split('').join(' | ')}</Line>
    <Line>→ <b>{pieces[0]}</b> | {pieces.slice(1).join(' | ')}</Line>
    <small>{example.length} → {pieces.length} {t('pieces','段')}</small>
  </Working>
  return <Working title={t('Which words contribute to the count?', '哪些词给这一对投了票？')}>
    <Pick key={choice} title={t('Follow pair','追踪相邻字母')} labels={ranked.map(([key])=>key)}>
      {i => {
        const [key,count] = ranked[i]
        const contributions = words.map(({word,count})=>windows(word.split(''),2).filter(pair=>pair.replace(' ','')===key).length*count)
        return <>
          {words.map(({word,count},j)=>{
            const at=word.indexOf(key)
            return <Line key={word}>{at < 0 ? word : <>{word.slice(0,at)}<b>{key}</b>{word.slice(at+2)}</>} × {count} → {contributions[j]}</Line>
          })}
          <Line>{plus(contributions)} = <b>{count}</b></Line>
        </>
      }}
    </Pick>
  </Working>
}

export function LengthNumbers({choice, step}: State) {
  const { t } = useLanguage()
  const { candidates, alpha, factors, scores } = lengthScore(choice)
  return <Working title={step ? t('Divide each score by its own factor', '每个分数用自己的除数') : t('A log tells us the exponent', '对数告诉我们指数是多少')}>
    {candidates.map(({len,p},i)=><Line key={len}>{step
      ? <>{n(Math.log(p))} ÷ ((5 + {len}) / 6)<sup>{alpha}</sup> ≈ {n(Math.log(p))} ÷ {n(factors[i])} ≈ <b>{n(scores[i])}</b></>
      : <>e<sup>{n(Math.log(p))}</sup> ≈ {p}　→　ln({p}) ≈ <b>{n(Math.log(p))}</b></>}
    </Line>)}
    <small>{step ? t('The rule adds 5 to the length. Dividing by 6 makes the factor one for a single word.',
      '规则规定给长度加 5。再除以 6，单词答案的除数就总是 1。')
      : t('Use ln on a calculator. Both probabilities were supplied as examples.',
        '两句的概率都是示例给定的。用计算器的 ln 键可以查到对应指数。')}</small>
  </Working>
}

export function Groups({ choice, step }: State) {
  const {t}=useLanguage()
  const label = choice ? 'VP' : 'NP'
  if (step === 2) return null
  return <Working title={t('Check the same pair of words','逐组比对相同的词')}>
    <Line><span className="workings-match" data-hit="true">✓ the birds</span>　NP → NP</Line>
    <Line><span className="workings-match" data-hit={!!choice}>{choice ? '✓' : '×'} eat seeds</span>　VP → {label}</Line>
    {step === 0 ? <small>{t('NP names the doer here. VP tells what it does.', '这里 NP 是谁，VP 是做什么。')}</small>
      : <Line>F1　2 × {1+choice} ÷ (2 + 2) × 100 = <b>{(1+choice)*50}</b></Line>}
  </Working>
}

function Compare({title,base,changed,step}: { title:string; base:number; changed:number; step:number }) {
  const {t}=useLanguage()
  const maximum = Math.max(base,changed)
  return <Working title={title}>
    {[base,changed].map((v,i)=><div key={i}>
      <Line>{i?t('Comparison','对比组'):t('Base','基础组')}　{v}</Line>
      <div className="workings-strip" aria-hidden="true">
        <i data-on={i===1} style={{width:(100*v/maximum)+'%'}}/>
      </div>
    </div>)}
    {step===1 && <Line>{changed} − {base} = <b>{n(changed-base)}</b></Line>}
  </Working>
}

export function Published({choice,step}: State) {
  const {t}=useLanguage()
  if (step===2) return null
  const {base,big} = testScores(choice)
  return <Compare title={t('Table 2 · reported BLEU','表 2 · 论文实测 BLEU')} base={base} changed={big} step={step}/>
}
export function Settings({choice,step}: State) {
  const {t}=useLanguage()
  const {bleu,ppl} = variation(choice)
  return <>
    <Compare title={t('Table 3 · lower PPL is better','表 3 · PPL 越低越好')} base={4.92} changed={ppl} step={step}/>
    <Compare title={t('Table 3 · higher BLEU is better','表 3 · BLEU 越高越好')} base={25.8} changed={bleu} step={step}/>
  </>
}
