import { useLanguage } from '../../i18n/Language'
import { probabilities } from '../transformer/model'
import { examples } from './primitives'
import { gates, returnedCards, winningSpaces } from './experimentSamples'
import { Line, Working, n, list, pct, type State } from './Workings'

function Squares({ count, marked, unit }: {count:number; marked:number; unit:string}) {
  return <div className="workings-squares" aria-hidden="true" key={unit+count+marked}>
    {Array.from({length:count},(_,i)=><span key={i} data-on={i<marked} style={{ animationDelay: i*.045+'s' }}>
      {i<marked ? unit : '·'}
    </span>)}
  </div>
}

export function Blocks({choice,step}: State) {
  const {t}=useLanguage()
  const [a,b] = examples.inputs[choice]
  return <Working title={t('Follow each color to its box','看颜色进到哪一格')}>
    <Line>{t('Red','红')}　<span className="workings-red">{'■ '.repeat(a)}</span>→ {step ? <b>[{a},　]</b> : a}</Line>
    <Line>{t('Blue','蓝')}　<span className="workings-blue">{'■ '.repeat(b)}</span>→ {step ? <b>[　, {b}]</b> : b}</Line>
  </Working>
}

export function Drawers({choice,step}: State) {
  const {t}=useLanguage()
  const {id,table} = examples.lookupFor(choice)
  return <Working title={t('Keep the address while opening the drawer','打开抽屉，编号不变')}>
    {examples.tokens.map((word,j)=><div key={word} className="workings-drawer" data-on={id===j}>
      <span>{word} → {j}</span>
      <span key={step}>{step===0?'▧':list(table[j])}</span>
      {step===2 && id===j && <b>→ {list(table[j])}</b>}
    </div>)}
  </Working>
}

export function Stars({choice,step}: State) {
  const {t} = useLanguage()
  const query = examples.inputs[choice]
  const totals = examples.scoresFor(query)
  return <Working title={t('Score red and blue separately', '分颜色给每颗星计分')}>
    {examples.keys.map(([a,b],i)=><Line key={i}>
      {i?'B':'A'}
      <span className="workings-red">{'★'.repeat(a)}{step ? ' '+a*query[0] : ''}</span>
      {' + '}
      <span className="workings-blue">{'★'.repeat(b)}{step ? ' '+b*query[1] : ''}</span>
      {step===2 && <b> = {totals[i]}</b>}
    </Line>)}
  </Working>
}

export function SharesOfFour({choice,step}: State) {
  const {t}=useLanguage()
  const a=examples.pileA[choice]
  return <Working title={t('A and B share the same four spots','A 和 B 分同样的四个位置')}>
    <div className="workings-squares">
      {Array.from({length:4},(_,i)=><span key={i} data-on={i<a}>{i<a?'A':'B'}</span>)}
    </div>
    {step===1 && <Line>{pct(a/4)} + {pct(1-a/4)} = 100%</Line>}
  </Working>
}

export function Paint({choice,step}: State) {
  const {t}=useLanguage()
  const scores = examples.scoresFor(examples.inputs[choice])
  const shares = probabilities(scores,1)
  return <Working title={step ? t('Watch how much each color contributes','分别看每种颜色各取多少') : t('From points to shares','得分怎样换成份额')}>
    {!step ? <>
      <Line>{list(scores)} − {Math.max(...scores)} → {list(scores.map(v=>v-Math.max(...scores)))}</Line>
      <Line>exp → {list(scores.map(v=>Math.exp(v-Math.max(...scores))))} → {list(shares)}</Line>
    </> : [0,1].map(i=>{
      const parts=examples.values.map((row,j)=>row[i]*shares[j])
      return <div key={i} className={i?'workings-blue':'workings-red'}>
        <Line>{i?t('Blue','蓝'):t('Red','红')}　{n(parts[0])} + {n(parts[1])} {step===2 && '≈ '+n(parts[0]+parts[1])}</Line>
        <div className="workings-strip" key={step} aria-hidden="true">
          {parts.map((v,j)=><i key={j} style={{width:v/8*100+'%',backgroundColor:'currentColor', opacity:j ? .6 : 1}}/>)}
        </div>
      </div>
    })}
    {step>0 && <small>{t('Brighter = A, darker = B. A full bar is 8 units.', '亮色来自 A，暗色来自 B。整条表示 8 份。')}</small>}
  </Working>
}

export function TwoGates({choice,step}: State) {
  const {t}=useLanguage()
  const first = 16*gates[choice][0]
  const both = first*gates[choice][1]
  const equal = Math.sqrt(both/16)
  return <Working title={step ? t('Check the equal chances','核验两关同难度时的结果') : t('Start with 16 players','从 16 人出发')}>
    {!step && <><Line>{t('After gate one','第一关后')}　{first}/16</Line><Squares count={16} marked={first} unit="✓"/></>}
    {step ? <Line>{n(equal)} × {n(equal)} ≈ {both/16}</Line> : <Line>{t('After both','两关后')}　{both}/16</Line>}
    <Squares count={16} marked={both} unit="✓"/>
  </Working>
}

export function Spinner({choice,step}: State) {
  const {t}=useLanguage()
  const wins=winningSpaces[choice]
  return <Working title={t('Ten equally likely spaces','十格机会一样大')}>
    <Squares count={10} marked={wins} unit="1"/>
    <Line>{step ? wins+' ÷ 10 = '+wins/10 : t('Dots pay zero','圆点表示没有奖金')}</Line>
  </Working>
}

export function Cards({choice,step}: State) {
  const {t}=useLanguage()
  const wanted='ABC', found=returnedCards[choice]
  return <Working title={t('A check belongs to both lists','两边都出现才打勾')}>
    {[wanted,found].map((letters,i)=><div className="workings-squares" key={i}>
      {i?t('Brought back','交回'):t('Wanted','需要')}
      {letters.split('').map(c=><span key={c} data-on={wanted.includes(c)&&found.includes(c)}>{c}</span>)}
      {step===1 && <>÷ {letters.length}</>}
    </div>)}
  </Working>
}

export function Affine({choice,step}: State) {
  const {t}=useLanguage()
  const input=examples.inputs[choice]
  return <Working title={t('Two recipes use the same ingredients','两份配方用的是同一组输入')}>
    {examples.columns.map((column,i)=>{
      const [a,b]=column.map((v,j)=>v*input[j])
      return <Line key={i}>
        {list(input)} · {list(column)} → {step ? a+' + '+b+' = '+(a+b) : i?t('Double first','第一格翻倍'):t('Add both','两格相加')}
        {step===2 && <b>　→ {a+b}{i?' + 1':' − 1'} = {a+b+(i?1:-1)}</b>}
      </Line>
    })}
  </Working>
}

export function Tickets({choice,step}: State) {
  const {t}=useLanguage()
  const scores=examples.scoresFor(examples.inputs[choice])
  const top=Math.max(...scores)
  const ticket = scores.map(v=>Math.exp(v-top))
  const total=ticket[0]+ticket[1]
  return <Working title={t('Keep the same two teams','一直跟着 A、B 两队')}>
    {scores.map((v,i)=><Line key={i}>
      {i?'B':'A'}　{v} − {top} = {v-top}
      {step>=1 && <> → e<sup>{v-top}</sup> ≈ {n(ticket[i])}</>}
      {step===2 && <b>　÷ {n(total)} ≈ {pct(ticket[i]/total)}</b>}
    </Line>)}
    {step===2 && <Line>{n(ticket[0])} + {n(ticket[1])} ≈ {n(total)}</Line>}
  </Working>
}
