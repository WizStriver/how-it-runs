import { useLanguage } from '../../i18n/Language'
import { settings } from './blueprint'
import { Line, Working, n, type State } from './Workings'

export function NetworkShape({choice,step}: State) {
  const {t} = useLanguage()
  const {width,hidden,heads,decoder}=settings[choice]
  const bars = step===2 ? [width,hidden,width] : Array<number>(decoder?2:3).fill(width)
  return <Working title={t('Each square holds 64 numbers', '每个方格代表 64 个数')}>
    {bars.map((size,i) => <div className="workings-width" key={i}>
      <div style={{width:(100*size/Math.max(...bars))+'%'}}>
        {Array.from({length:size/64},(_,k)=><i data-alternate={step===1 && k%2===1} key={k}/>)}
      </div>{size}
    </div>)}
    <small>{step===1
      ? t('Each row joins '+heads+' heads. Alternate colors mark their boundaries.','每排拼接 '+heads+' 个头。深浅两色区分相邻的头。')
      : step===2 ? t('Follow one row as it expands fourfold and shrinks back.','看同一行先扩成四倍，再收回原宽。')
      : t('A new token gets a new row.', '每个词元占一行。')}</small>
  </Working>
}

export function Links({choice,step}: State) {
  const {t} = useLanguage()
  const size=choice?16:4
  if (step===2) return null
  return <Working title={t('One row for each word that asks', '每个提问词占一行')}>
    <div className="workings-links">
      {[size,2].map(width=><div key={width}>
        <div style={{gridTemplateColumns:'repeat('+size+', 1fr)'}} aria-hidden="true">
          {Array.from({length:size*size},(_,i)=><i key={i} data-on={i%size<width}
            style={{animationDelay:Math.floor(i/size)*.03+'s'}}/>)}
        </div>
        <Line>{size} × {width}{step ? ' × 8' : ''} = <b>{size*width*(step?8:1)}</b></Line>
      </div>)}
    </div>
    <small>{step ? t('Each lit square costs eight multiplications.', '每个亮格算 8 次乘法。') :
      t('The second grid counts only two comparisons per row. Columns here count comparisons in order, not word positions.',
        '右图每行只比较两次。这里按比较次数排格子，列号不代表词的位置。')}</small>
  </Working>
}

export function Gradient({choice,step}: State) {
  const {t} = useLanguage()
  const start=choice*2
  const trials=step?[start,start-.2*(start-1)]:[start-.1,start,start+.1]
  const x=(w:number)=>10+(w+.1)*100
  const y=(w:number)=>78-54*(w-1)**2
  return <Working title={t('Lower on the curve means less loss','曲线上越低，损失越小')}>
    <svg viewBox="0 0 240 96" className="workings-slope" aria-hidden="true">
      <path d="M10 78 H230" stroke="#758d7b"/>
      <polyline fill="none" stroke="#97c0ae" strokeWidth={2} points={Array.from({length:23},(_,i)=>i/10-.1).map(w=>x(w)+','+y(w)).join(' ')}/>
      <circle cx={x(1)} cy={y(1)} r="3" fill="#fff"/>
      <text x={x(1)} y={94} fill="#fff" fontSize="11" textAnchor="middle">w = 1</text>
      {trials.map((w,i)=><circle key={i} cx={x(w)} cy={y(w)} r={i===1?4:3}
        fill={i===1?'#d4fc72':'#ffc380'}/>)}
    </svg>
    <Line>{trials.map(w=>n(w)+' → '+n((w-1)**2)).join('　')}</Line>
    <small>{t('Each pair shows the dial and its loss. The green dot marks the current setting.',
      '每对数表示旋钮读数和对应损失。绿色圆点是当前读数。')}</small>
  </Working>
}

export function DropPath({choice,step}: State) {
  const {t} = useLanguage()
  const passed = choice===1
  return <Working title={t('Follow the two paths to the same sum', '沿两条路看哪些数能传过去')}>
    <div className="workings-gate"><span>2</span><i/><span>2</span></div>
    <div className="workings-gate" data-block={!passed}>
      <span>0.9</span><i/><span>{passed?'÷ 0.9 → 1':t('closed → 0','关闭 → 0')}</span>
    </div>
    {step===1 && <Line>2 + {choice} = <b>{2+choice}</b></Line>}
  </Working>
}
