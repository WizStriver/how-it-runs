import { useLanguage } from '../../i18n/Language'
import { embedding, traceAttentionProbe, nounReadout } from '../../knowledge/attention-probe'
import { Line, Pick, Shares, Working, n, list, plus, term, type State } from './Workings'

function Gap({a, b}: { a: number[]; b: number[] }) {
  const {t} = useLanguage()
  const differences = a.map((v,i) => Math.abs(v-b[i]))
  return <>
    {a.map((v,i) => <Line key={i}>|{n(v)} − {term(b[i])}| ≈ {n(differences[i])}</Line>)}
    <Line>{t('Larger distance', '取较大的距离')}　<b>{n(Math.max(...differences))}</b></Line>
  </>
}

export function ProbeNumbers({choice,step}: State) {
  const {t} = useLanguage()
  const run = traceAttentionProbe(choice)
  const {tokens, full, masked, swapped, prefixes} = run
  const row = full[1]
  if (!step) return <Working title={t('Each row predicts the next token', '一行对应下一个词')}>
    {tokens.map((word,i) => <Line key={word}>{word} {list(embedding[word])}　→　<b>{tokens[i+1] ?? 'EOS'}</b></Line>)}
  </Working>
  if (step === 1 || step === 2) {
    const axis = step-1
    const h = row.heads[axis]
    const values = tokens.map(token => embedding[token][axis])
    const products = h.weights.map((w,i) => w*values[i])
    return <Working title={t('Which words can send a value to “the”?','哪些词能给 the 传数？')}>
      <Shares key={choice + '-' + step} labels={tokens} scores={h.scores} weights={h.weights}
        visible={masked ? 2 : 3} initial={masked ? 1 : 2}>
        {i => <Line>the × {tokens[i]}　{values[1]} × {values[i]} = <b>{h.scores[i]}</b></Line>}
      </Shares>
      <Line>{h.weights.map((w,i) => n(w)+' × '+values[i]).join(' + ')}</Line>
      <Line>≈ {plus(products)} ≈ <b>{n(h.output)}</b></Line>
    </Working>
  }
  if (step === 3) {
    const [a,b] = row.joined
    const [sum, diff] = row.projected
    const p = nounReadout(row.projected)
    return <Working title={t('Two readings become two competing scores', '两笔读数怎样给两个候选词打分')}>
      <Line>{n(a)} + {n(b)} ≈ {n(sum)}</Line>
      <Line>{n(a)} − {n(b)} ≈ <b>{n(diff)}</b></Line>
      <Shares key={choice} labels={['cat','dog']} scores={[diff,-diff]} weights={[p.cat,p.dog]}>
        {i=><Line>{i ? 'dog' : 'cat'}　{t('score', '得分')} {n(i ? -diff : diff)}</Line>}
      </Shares>
    </Working>
  }
  if (step === 4) return <Working title={t('Compare both boxes at “the”','比较 the 的两格分别改了多少')}>
    <Gap a={row.projected} b={swapped[1].projected}/>
  </Working>
  const [a,b] = run.afterAppend.joined
  return <Working title={t('Compare the same position with a shorter input','把同一个位置和截短后的结果对齐')}>
    <Pick title={t('End the prefix at', '前缀截到')} labels={tokens} start={1} key={choice}>{i => <>
      <Line>{tokens.join(' ')} → {list(full[i].projected)}</Line>
      <Line>{tokens.slice(0,i+1).join(' ')} → {list(prefixes[i].projected)}</Line>
      <Gap a={full[i].projected} b={prefixes[i].projected}/>
      <details><summary>{t('Rebuild this projected row','复算这行投影')}</summary>
        <Pick title={t('Read from','读取范围')} labels={[t('Whole sentence','整句'),t('Prefix only','前缀')]}>
          {part=>{
            const input=part===0 ? full[i] : prefixes[i]
            const [left,right]=input.joined
            const limit=part===1 || masked ? i+1 : tokens.length
            return <>
              {input.heads.map((head,axis)=>{
                const votes=head.scores.slice(0,limit).map(v=>Math.exp(v))
                return <div key={axis}>
                  <Line>{axis?'B':'A'}　{t('Visible scores','可见分数')} {list(head.scores.slice(0,limit))}</Line>
                  <Line>exp → {list(votes)} → {t('total','总票')} {n(votes.reduce((a,b)=>a+b,0))}</Line>
                  <Line>{head.weights.slice(0,limit).map((w,j)=>n(w)+' × '+embedding[tokens[j]][axis]).join(' + ')} ≈ <b>{n(head.output)}</b></Line>
                </div>
              })}
              <Line>[{n(left)} + {n(right)}, {n(left)} − {n(right)}] ≈ <b>{list(input.projected)}</b></Line>
            </>
          }}
        </Pick>
      </details>
    </>}</Pick>
    <strong>{t('Read the word chosen from the prefix','重新读入只看前缀选出的词')}</strong>
      <Line>{tokens[1]} {list(prefixes[1].projected)} → <b>{run.generated.word}</b></Line>
      {run.afterAppend.heads.map((head,axis) => <Line key={axis}>
        {head.weights.map((w,i) => n(w)+' × '+embedding[run.nextPrefix[i]][axis]).join(' + ')} ≈ {n(head.output)}
      </Line>)}
      <Line>[{n(a)} + {n(b)}, {n(a)} − {n(b)}] ≈ <b>{list(run.afterAppend.projected)}</b></Line>
  </Working>
}
