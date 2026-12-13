import { useLanguage } from '../../i18n/Language'
import { Operations, op, n, times, sum, vec, runningDot, shareSteps } from '../foundations/Operations'
import { outcomeAt } from '../../knowledge/language-sampling'
import { matrices, projection, LAYER_NORM_EPS, probabilities, vocab, forward, trainBias } from './model'
import type { SceneProps } from './Figures'
import type { Topic } from './outline'

interface Props extends SceneProps {
  topic: Topic
  positions: boolean
  draw: number
  temperature: number
  sampling: boolean
  target: number
  rate: number
  pause: () => void
  setRow: (row: number) => void
}

export function Derivation(props: Props) {
  const { t } = useLanguage()
  const { run, tokens, row, head, keyIndex, step, topic, pause } = props
  const h = run.heads[head]
  const readFrom = (i: number) => { pause(); props.setRow(i) }
  if (topic === 'queries' && step <= 1) {
    const labels = ['Q', 'K', 'V']
    const all = (['q', 'k', 'v'] as const).flatMap((kind, i) => {
      const r = step && kind !== 'q' ? keyIndex : row
      return h[kind][r].map((result, j) => {
        const weights = projection(head, kind, j)
        const name = labels[i] + j
        return op(name, tokens[r] + ' · W = ' + vec(weights) + ' · ' + run.input[r].map((x, p) => times(x, weights[p])).join(' + '),
          name + ' ≈ ' + n(result))
      })
    })
    return <Operations label={t('Choose a coordinate. Each input number gets its own fixed multiplier.', '选一个坐标，每个输入数都有一个预先设好的乘数。')}
      steps={all} onInspect={pause} />
  }

  if (topic === 'tokens' && step >= 1) {
    const walk = tokens.map((word, i) => {
      const id = run.ids[i]
      if (step === 1) return op(word, tokens.slice(0, i).join(' · ') + (i ? ' | ' : '') + word, t('Position ', '位置 ') + i)
      if (step === 2) return op(word, `${i} → ${word}`, 'ID ' + id)
      return op('ID ' + id, `${vocab[id]}`, tokens.slice(0, i + 1).join(' '))
    })
    return <Operations label={['', t('Count spaces to the left', '数数左边有几个空格'),
      t('Sentence position → word → ID', '句中位置 → 词 → 词表编号'), t('Read out one more word', '按顺序多读一个词')][step]}
      active={row} steps={walk} onInspect={readFrom} />
  }
  if (topic === 'embeddings') {
    if (step === 0) return <Operations label={t('Look up the row by ID. These are the preset starting values.', '按编号查表，先看预设的起始值。')}
      steps={tokens.map((w, i) => op(w, 'ID ' + run.ids[i], vec(run.embeddings[i])))}
      active={row} onInspect={readFrom} />
    const pos = run.positions[row]
    if (step === 1) return <Operations label={props.positions
      ? t('Each hand has length ½. Read across, then up.', '两根针都长半格，先读横坐标，再读纵坐标。')
      : t('Position is off. Every extra number is zero.', '位置开关关闭，额外四个数都记 0。')}
      steps={[90, 45].map((angle, i) => op(angle + '°', props.positions ?
        `${row} × ${angle}° = ${row * angle}° · ½ × [sin(${row * angle}°), cos(${row * angle}°)]` : '0 × [sin, cos]', vec(pos.slice(2 * i, 2 * i + 2))))}
      onInspect={pause}
      render={i => <svg viewBox="0 0 180 80" width="100%" height="80" aria-hidden="true">
        {[90, 45].map((angle, j) => <g key={angle} transform={`translate(${45 + 90 * j} 40)`}
          opacity={i === j ? 1 : 0.48} stroke="currentColor" fill="none">
          <circle r="33" /><path d="M-35 0H35 M0 -35V35" opacity=".4" />
          {props.positions && <path d={`M${66 * pos[2 * j]} 0 V${-66 * pos[2 * j + 1]} H0`} strokeDasharray="3 3" />}
          <line className="tf-hand" x1="0" y1="0" x2="0" y2={props.positions ? -33 : 0}
            style={{ transform: `rotate(${row * angle}deg)` }} stroke="var(--mint)" strokeWidth="3" />
          <circle cx={66 * pos[2 * j]} cy={-66 * pos[2 * j + 1]} r="3.4" fill="var(--mint)" />
        </g>)}
      </svg>} />
    return <Operations label={tokens[row] + ' · E + P'} onInspect={pause}
      steps={pos.map((x, j) => op('x' + j, `${n(run.embeddings[row][j])} + (${n(x)})`, n(run.input[row][j])))} />
  }
  function score(i: number) {
    const q = h.q[row], k = h.k[i]
    return op(tokens[i], `Q = ${vec(q)} · K = ${vec(k)} · (${times(q[0], k[0])} + ${times(q[1], k[1])}) / √2`, n(h.scores[row][i]))
  }
  if (topic === 'queries') {
    if (step === 2) {
      const k = h.k[keyIndex], q = h.q[row]
      const subtotal = runningDot(['Q0 · K0', 'Q1 · K1'], q, k)
      return <Operations label={tokens[row] + ' × ' + tokens[keyIndex] + t(' · add products, divide by √2', ' · 先累加，再除以 √2')}
        steps={[...subtotal, op('÷ √2', subtotal[1].result + ' / √2', n(h.scores[row][keyIndex]))]} onInspect={pause} />
    }
    return <Operations label={'Q · ' + tokens[row] + ' → K'} steps={tokens.map((_, i) => score(i))}
      key={keyIndex} initial={keyIndex} onInspect={pause} />
  }
  if (topic === 'attention') {
    const weights = h.weights[row]
    if (step === 3) return <Operations label={t('Add one contribution to the first coordinate', '逐一累加对第一个坐标的贡献')}
      steps={runningDot(tokens, weights, h.v.map(v => v[0]))} onInspect={pause} />
    if (step === 2) {
      const votes = h.scores[row].slice(0, row + 1).map(Math.exp)
      return <Operations label={t('Votes from visible scores only', '只计算可见的票数') + ' · ' + vec(votes)}
        steps={votes.map((v, i) => op(tokens[i], `exp(${n(h.scores[row][i])}) ≈ ${n(v)}`,
          `${n(v)} ÷ ${n(sum(votes))} ≈ ${n(100 * weights[i], 2)}%`))} onInspect={pause} />
    }
    return <Operations label={step ? t('Compare each column with the reader’s position', '把每一列的位置与读取位置比较') : 'Q · ' + tokens[row] + ' → K'}
      steps={tokens.map((word, i) => step ? op(word, `${i} ${i > row ? '>' : '≤'} ${row}`, i > row ? '−∞ → 0%' : n(h.scores[row][i])) : score(i))}
      onInspect={pause} />
  }
  if (topic === 'block') {
    if (step === 0) return <Operations label={t('Each head uses its own shares and values', '各头分别使用自己的份额和值')}
      steps={run.heads.flatMap((a, i) => a.output[row].map((v, j) => op('H' + (i + 1) + '[' + j + ']',
        a.weights[row].map((w, p) => times(w, a.v[p][j])).join(' + '), n(v))))} onInspect={pause} />
    if (step === 1) return <Operations label={t('Use one column of the fixed table for each output', '每个输出都用固定权重表中的一列')}
      steps={run.projected[row].map((v, i) => op('x' + i, product(run.concat[row], matrices.projection, i), n(v)))} onInspect={pause} />
    if (step === 3) return <Operations label={t('Choose a hidden unit h, then a returned coordinate y', '先查隐藏单元 h，再查返回的坐标 y')}
      steps={[...run.hidden[row].map((v, i) => op('h' + i, `max(0, ${product(run.norm1[row], matrices.expand, i)} + (${matrices.shift[i]}))`, n(v))),
      ...run.ff[row].map((v, i) => op('y' + i, product(run.hidden[row], matrices.reduce, i), n(v)))]} onInspect={pause} />
    const res = step === 2 ? run.residual[row] : run.residual2[row]
    const source = step === 2 ? run.input[row] : run.norm1[row]
    const delta = step === 2 ? run.projected[row] : run.ff[row]
    const normal = step === 2 ? run.norm1[row] : run.output[row]
    const mean = sum(res) / res.length
    const variance = sum(res.map(x => (x - mean) ** 2)) / res.length
    const divisor = Math.sqrt(variance + LAYER_NORM_EPS)
    return <Operations label={t('Find the center, measure the spread, then scale each difference', '先找中心，再量分散程度，最后缩放每个差值')}
      steps={[
        op('+', `${vec(source)} + ${vec(delta)}`, vec(res)),
        op(t('Center', '均值'), `${n(sum(res))} ÷ ${res.length}`, n(mean)),
        op(t('Spread', '方差'), `Σ(${vec(res)} − (${n(mean)}))² ÷ ${res.length}`, n(variance)),
        op('√', `√(${n(variance)} + ${LAYER_NORM_EPS})`, n(divisor)),
        ...normal.map((v, i) => op('x' + i, `(${n(res[i])} − (${n(mean)})) ÷ ${n(divisor)}`, n(v))),
      ]} onInspect={pause} />
  }
  if (topic === 'generation') {
    const { temperature, sampling, draw } = props
    const chances = probabilities(run.logits, temperature)
    const best = chances.indexOf(Math.max(...chances))
    const chosen = sampling ? outcomeAt(chances, draw) : best
    if (step === 0) return <Operations label={t('Apply each word’s fixed scoring column', '选词，查看它的固定打分权重')}
      steps={vocab.map((w, i) => op(w, product(run.output.at(-1)!, matrices.output, i), n(run.logits[i])))} onInspect={pause} />
    if (step === 1) return <Operations label={t('Subtract the highest score, divide by temperature and exponentiate. Divide by all six votes.', '减最高分，除以温度，再取指数。用六项票数之和作分母。')}
      steps={[op(t('Scores', '分数'), vec(run.logits), t('max ', '最高分 ') + n(Math.max(...run.logits))),
      op('Σ', vec(run.logits.map(x => Math.exp((x - Math.max(...run.logits)) / temperature))),
        n(sum(run.logits.map(x => Math.exp((x - Math.max(...run.logits)) / temperature))))),
      ...shareSteps(vocab, run.logits, temperature)]} onInspect={pause} />
    if (step === 2) return <Operations key={String(sampling) + chosen} label={sampling ? t('Inspect the strip containing the draw', '检查抽样点落在哪一段') : t('Compare each share with the highest', '把每份与最大的一份比较')}
      initial={chosen} onInspect={pause} steps={chances.map((chance, i) => {
        const low = sum(chances.slice(0, i))
        return op(vocab[i], sampling ? `[${n(low)}, ${n(low + chance)}) · ${draw}` :
          `${n(chance)} ${chance === chances[best] ? '=' : '<'} ${n(chances[best])}`,
          i === chosen ? t('Selected', '选中') : t('Skipped', '跳过'))
      })} render={i => <div className="lang-op-scale" aria-hidden="true">
        {chances.map((w, j) => <i key={j} style={{ flex: w }} data-active={i === j || undefined} />)}
        {sampling && <b style={{ position: 'absolute', left: draw * 100 + '%', top: -5, bottom: -5, borderLeft: '2px solid currentColor' }} />}
      </div>} />
    const next = forward([...tokens, vocab[chosen]])
    const later = probabilities(next.logits, temperature)
    return <Operations label={t('Append ', '接上 ') + vocab[chosen] + t(' and compare both predictions', '，对照两次预测')}
      steps={vocab.map((w, i) => op(w, `${n(run.logits[i])} → ${n(next.logits[i])}`, `${n(chances[i] * 100, 2)}% → ${n(later[i] * 100, 2)}%`))} onInspect={pause} />
  }
  if (topic === 'learning') {
    const { target, rate } = props
    const learn = trainBias(run.logits, target, rate)
    if (step === 0) return <Operations key={target} label={t('Only the observed answer receives a 1', '只给实际答案标上 1')}
      initial={target} steps={vocab.map((word, i) => op(word, `${word} ${i === target ? '=' : '≠'} ${vocab[target]}`, 'y = ' + Number(i === target)))} onInspect={pause} />
    if (step === 1) return <Operations label={t('Convert the observed score to a probability, then measure surprise', '先求正确词的概率，再算意外程度')}
      steps={[shareSteps(vocab, run.logits)[target], op('−ln', `−ln(${n(learn.before[target], 6)})`, n(learn.lossBefore))]} onInspect={pause} />
    if (step === 2) return <Operations key={target} label={t('Subtract the label and move against the error', '减去标签，沿误差反方向修正')} initial={target}
      steps={vocab.map((w, i) => op(w, `${n(learn.before[i])} − ${Number(i === target)} ≈ ${n(learn.gradient[i])}`, `${times(-rate, learn.gradient[i])} ≈ ${n(learn.bias[i])}`))}
      onInspect={pause} />
    const next = run.logits.map((v, i) => v + learn.bias[i])
    const after = shareSteps(vocab, next)
    return <Operations label={t('Add each new bias and divide the new votes', '各词原分加上新偏置，重新分票')} key={target} initial={target}
      steps={[...vocab.map((word, i) => op(word,
        `${n(run.logits[i])} + (${n(learn.bias[i])}) ≈ ${n(next[i])} · ${after[i].work}`, after[i].result)),
      op('Σ', vec(next.map(x => Math.exp(x - Math.max(...next)))), n(sum(next.map(x => Math.exp(x - Math.max(...next)))))),
      op('−ln', `−ln(${n(learn.after[target], 6)})`, n(learn.lossAfter))]} onInspect={pause} />
  }
  return null
}

function product(input: readonly number[], weights: readonly (readonly number[])[], output: number) {
  return input.map((x, i) => times(x, weights[i][output])).join(' + ')
}
