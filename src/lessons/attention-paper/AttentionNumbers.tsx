import { useLanguage } from '../../i18n/Language'
import { computeSelfAttention, SELF_TOKENS, SELF_K, SELF_V, computeCausalAttention, CAUSAL_TOKENS,
  CAUSAL_Q_ALL, CAUSAL_K, CAUSAL_V, computeCrossAttention, CROSS_SOURCE_TOKENS, CROSS_K, CROSS_V,
  computeMultiHead, HEAD_WO_COLS, computeScalingRun, TIED_VOCAB, TIED_E, TIED_CONTEXT_H, computeWeightTying,
  computeFfnPostNorm, FFN_W1, FFN_B1, FFN_W2, FFN_B2, computePositionalEncoding } from './architecture'
import { Blend, Line, Pick, Products, Shares, Working, n, term, list, plus, type State } from './Workings'
import { Normalize } from './Normalize'

type Kind = 'self' | 'causal' | 'cross'
function source(kind: Kind, choice: number) {
  if (kind === 'self') {
    const x = computeSelfAttention(choice)
    return { words: SELF_TOKENS, query: x.queryToken, q: x.q, scores: x.scaled, weights: x.weights, mixed: x.mixed,
      keys: SELF_TOKENS.map(k => SELF_K[k]), values: SELF_TOKENS.map(k => SELF_V[k]), visible: 3 }
  }
  if (kind === 'causal') {
    const x = computeCausalAttention(choice === 0)
    return { words: CAUSAL_TOKENS, query: CAUSAL_TOKENS[1], q: CAUSAL_Q_ALL[1], scores: x.rawScores,
      weights: x.weights, mixed: x.mixed, keys: CAUSAL_K, values: CAUSAL_V, visible: x.useMask ? 2 : 3 }
  }
  const x = computeCrossAttention(choice)
  return { words: CROSS_SOURCE_TOKENS, query: x.targetToken, q: x.q, scores: x.scores, weights: x.weights,
    mixed: x.mixed, keys: CROSS_K, values: CROSS_V, visible: 3 }
}

function Attention({ kind, choice, step }: State & { kind: Kind }) {
  const {t} = useLanguage()
  const {words, q, query, keys, scores, weights, visible, values, mixed} = source(kind, choice)
  const match = (i: number) => <>
    <Line>{query} {list(q)} × {words[i]} {list(keys[i])}</Line>
    <Products input={q} factors={keys[i]} total={scores[i]*Math.SQRT2}/>
    <Line>{n(scores[i]*Math.SQRT2)} ÷ √2 ≈ <b>{n(scores[i])}</b></Line>
  </>
  if (step === 0) return <Working title={t('Follow one match · sample numbers', '跟一对词算一次 · 数值为教学设定')}>
    <Pick key={choice} labels={words} title={t('Match', '匹配')} start={scores.indexOf(Math.max(...scores))}>{match}</Pick>
  </Working>
  if (step === 2 && kind !== 'cross') return <Working title={t('Read one box of each value row', '逐行读出值 V 的同一格')}>
    <Line>V　{words.map((word,i) => word+' '+list(values[i])).join(' · ')}</Line>
    <Blend labels={words} weights={weights} values={values} result={mixed}/>
    <small>{t('Weights multiply the values stored in the example. Only displayed numbers are rounded.',
      '右侧乘数取自教学表里的值 V。只在显示时取近似数。')}</small>
  </Working>
  return <Working title={query + t(' · Where does the share come from?', ' · 这份比例从哪来？')}>
    <Shares labels={words} scores={scores} weights={weights} visible={visible} key={kind+choice+step}
      initial={kind === 'causal' ? 2 : undefined}>
      {i => step === 1 ? <Line>{words[i]}　{t('score', '得分')} {n(scores[i])}</Line> : match(i)}
    </Shares>
    {(kind === 'cross' || step === 3) && <Line>V　{words.map((word,i) => word+' '+list(values[i])).join(' · ')}</Line>}
    {(kind === 'cross' || step === 3) && <details><summary>{t('Mix the value rows', '按份额混合值 V')}</summary>
      <Blend labels={words} weights={weights} values={values} result={mixed}/></details>}
  </Working>
}

export function Self(state: State) { return <Attention kind="self" {...state}/> }
export function Causal(state: State) { return <Attention kind="causal" {...state}/> }
export function Cross(state: State) {
  const { t } = useLanguage()
  if (state.step !== 2) return <Attention kind="cross" {...state}/>
  return <Working title={t('Compare rows in the map', '分开核算图里的两行')}>
    <Pick key={state.choice} labels={['black', 'cat']} title={t('Map row','图中行')} start={state.choice}>
      {choice => <Attention kind="cross" choice={choice} step={3}/>}
    </Pick>
  </Working>
}

export function Scaling({ choice, step }: State) {
  const { t } = useLanguage()
  const x = computeScalingRun(choice)
  if (step === 0) return <Working title={t('The same three starting scores', '从同样三个示例数出发')}>
    {[1, .4, -.3].map((v,i) => <Line key={v}>{v} × {x.sqrtDk} = {n(x.rawDots[i])}　→　{n(x.rawDots[i])} ÷ {x.divisor} = <b>{n(x.logits[i])}</b></Line>)}
    <details><summary>{t('Why a square root?','为什么按平方根放大？')}</summary>
      {t('Assume independent contributions, each centered at zero with an average squared distance of 1. The squared distances add on average. The typical distance is the square root.',
        '设每项互不影响，平均为零，离零的距离平方后平均为 1。这样，加总结果的平均平方距离等于各项相加。开平方，就回到距离的尺度。')}
      <Line>√({x.dk} × 1) = {x.sqrtDk}</Line>
    </details>
  </Working>
  return <Working title={t('From score to sensitivity', '从分数追到变化幅度')}>
    <Shares key={choice} labels={x.logits.map(v => n(v))} scores={x.logits} weights={x.weights}/>
    <Line>{t('Top share', '首位份额')}　{n(x.weights[0])} × (1 − {n(x.weights[0])}) ≈ <b>{n(x.gradScale)}</b></Line>
    <small>{t('Almost all tickets already go to the leader when this product is near zero here.',
      '这里算出的乘积接近 0 时，第一名已经几乎拿走了全部票。')}</small>
  </Working>
}

export function Heads({ choice, step }: State) {
  const { t } = useLanguage()
  const x = computeMultiHead(choice)
  if (!step) return <Working title={t('Keep the two reports side by side', '保留两个头各自的格子')}>
    <Line>{list(x.concat.slice(0,2))}　|　<b>{list(x.concat.slice(2))}</b></Line>
    <small>{x.useTwoHeads ? t('The last two slots come from the extra head.', '末两格来自第二个头。')
      : t('With the second head off, its two slots add nothing.', '关掉第二个头后，末两格对结果的贡献都是零。')}</small>
  </Working>
  return <Working title={t('Where do the four products go?', '四笔乘积加到哪一格？')}>
    <Pick labels={['1','2']} title={t('Output box','输出格')}>{i =>
      <Products input={x.concat} factors={HEAD_WO_COLS[i]} total={x.projected[i]}/>}</Pick>
  </Working>
}

export function Position({ choice, step }: State) {
  const { t } = useLanguage()
  const x = computePositionalEncoding(choice)
  if (!step) return null
  return <Working title={t('Read one coordinate of a clock hand', '读一格表针坐标，加到对应格')}>
    <Pick title={t('Box','格子')} labels={['1','2','3','4']}>{i => <>
      <Line>{i % 2 === 0 ? t('Height', '高度') : t('Horizontal', '水平位置')}　{i % 2 === 0 ? 'sin' : 'cos'}({choice} ÷ {i < 2 ? 1 : 100}) ≈ {n(x.pe[i])}</Line>
      <Line>{n(x.base[i])} + {term(x.pe[i])} ≈ <b>{n(x.combined[i])}</b></Line>
    </>}</Pick>
  </Working>
}

export function FeedForward({ choice, step }: State) {
  const {t} = useLanguage()
  const x = computeFfnPostNorm(choice === 0)
  if (step === 0) return <Working title={t('Inspect a recipe · weights and offsets are supplied', '拆一份配方 · 权重、偏置由示例给出')}>
    <Pick title={t('Hidden box', '临时格')} labels={['1','2','3','4','5','6']}>{i => <>
      <Products input={x.input} factors={FFN_W1[i]} bias={FFN_B1[i]} total={x.hiddenPre[i]}/>
      <Line>max(0, {n(x.hiddenPre[i])}) = <b>{n(x.hiddenRelu[i])}</b></Line>
    </>}</Pick>
    <strong>{t('Use the six results to make four edits', '用这六格结果算四个修改量')}</strong>
      <Pick labels={['1','2','3','4']} title={t('Edit', '修改量')}>{j =>
        <Products input={x.hiddenRelu} factors={FFN_W2[j]} bias={FFN_B2[j]} total={x.ffnOut[j]}/>}</Pick>
  </Working>
  return <Working title={t('How did the row change?', '一行数怎样变化？')}>
    <Line>{x.useResidual ? list(x.input) + ' + ' : ''}{list(x.ffnOut)} → <b>{list(x.added)}</b></Line>
    <Normalize row={x.added} initial={0}/>
  </Working>
}

export function Tied({ choice, step }: State) {
  const { t } = useLanguage()
  const x = computeWeightTying(choice === 0)
  if (!step) return <Working title={t('Compare the two lengths','两行的长度怎么比？')}>
    <Line>cat　√({plus(x.scaledInput.map(v=>v*v))}) ≈ {n(x.embNorm)}</Line>
    <Line>{t('Position','位置')}　√(1 + 1) ≈ {n(x.peNorm)}</Line>
    <small>{t('Each clock hand has length one. Its two readings squared add to one.',
      '每根表针的长度都是 1，针尖横纵坐标的平方和也就是 1。')}</small>
  </Working>
  return <Working title={t('Match the unscaled word rows','拿原表里的词向量打分')}>
    <Line>{TIED_VOCAB.map(w => w+' '+list(TIED_E[w])).join(' · ')}</Line>
    <Shares labels={TIED_VOCAB} scores={x.logits} weights={x.probs}>{i =>
      <Products input={TIED_CONTEXT_H} factors={TIED_E[TIED_VOCAB[i]]} total={x.logits[i]}/>}</Shares>
  </Working>
}

export function Route({ choice, step }: State) {
  const {t} = useLanguage()
  if (step === 2) return <Working title={t('Inspect the sample row', '复算这行示例数')}>
    <Pick title={t('Follow the edits','追踪修改')} labels={[t('Six clues → four edits','六条线索 → 四个修改量'), t('Add and normalize','加回并调整')]}>
      {i => <FeedForward choice={0} step={i}/>}
    </Pick>
  </Working>
  if (step === 3) return <Tied choice={0} step={1}/>
  if (!step && !choice) {
    const x = computeWeightTying(true)
    const pe = computePositionalEncoding(2).pe
    return <Working title={t('Start with the supplied row for cat', '从示例表中的 cat 出发')}>
      <Line>{list(x.catRow)} × 2 → {list(x.scaledInput)}</Line>
      <Line>{t('Add the position row', '逐格加位置')}　→ <b>{list(pe.map((p,i) => p+x.scaledInput[i]))}</b></Line>
      <details><summary>{t('Check the length ratio','核对长度比')}</summary><Tied choice={0} step={0}/></details>
    </Working>
  }
  if (choice === 1 && !step) return <Causal choice={0} step={3}/>
  if ((choice === 1 || choice === 2) && step === 1) return <>
    {choice === 2 && <details className="workings"><summary>{t('Check why sat gets zero', '查看 sat 为什么分到零')}</summary>
      <Causal choice={0} step={3}/></details>}
    <Cross choice={0} step={3}/>
  </>
  return <Self choice={0} step={3}/>
}
