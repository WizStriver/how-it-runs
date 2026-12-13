import { useLanguage } from '../../i18n/Language'
import {
  computeBahdanauCredit, computeLuongGlobal, LUONG_HS, TARGET_READOUT_W, LUONG_WA,
  LUONG_CONCAT_W, LUONG_CONCAT_V, LUONG_ATTN_WC,
} from '../../knowledge/alignment-papers'
import { traceSeq2seq, traceLstm } from '../../knowledge/seq2seq-papers'
import { traceAnnotation, inputs } from '../../knowledge/bidirectional'
import { ALIGNMENT_SOURCE_TOKENS, ALIGNMENT_ANNOTATIONS, ALIGNMENT_WA, ALIGNMENT_UA, ALIGNMENT_BA, alignmentTerms } from '../foundations/history'
import { n, vec, times, op, Operations, sum } from '../foundations/Operations'
import '../foundations/probes.css'

type Probe = { choice: number; step: number }

export function Branch({ choice, step }: Probe) {
  const { t } = useLanguage()
  const run = traceSeq2seq(choice)
  const i = Math.min(step, run.steps.length)
  const before = run.steps[i - 1]?.previous ?? 1
  const now = run.steps[i - 1]?.score ?? 1
  return <figure className="word-probe">
    <div className="word-probe-strip">
      <span>1000</span>
      {run.steps.slice(0, i).map((s, j) => <span key={j} data-on={j === i - 1 || undefined}>
        {s.token} → {Math.round(1000 * s.score)}
      </span>)}
    </div>
    <div className="word-probe-track" aria-hidden="true">
      <b style={{ width: 100 * now + '%' }} /><b data-add style={{ width: 100 * (before - now) + '%' }} />
    </div>
    <figcaption>{t('Expected matches', '预计符合的次数')} · {Math.round(1000 * before)} → {Math.round(1000 * now)}</figcaption>
  </figure>
}

export function TwoReaders({ choice, step }: Probe) {
  const { words, middle } = traceAnnotation(choice)
  const original = traceAnnotation(0)
  return <figure className="word-probe">
    <div className="word-probe-strip">
      <span data-on={step !== 1 || undefined}>{words[0]} · {inputs[words[0]]}</span>
      {step !== 1 ? '→' : ''} <span>{words[1]} · {inputs[words[1]]}</span> {step !== 0 ? '←' : ''}
      <span data-on={step !== 0 || undefined}>{words[2]} · {inputs[words[2]]}</span>
    </div>
    <figcaption>{step === 3 && vec(original.middle) + ' → '}
      [{step === 1 ? '…' : n(middle[0])}, {step === 0 ? '…' : n(middle[1])}]</figcaption>
  </figure>
}

export function Memory({ choice, step }: Probe) {
  const { t } = useLanguage()
  const { first, second, third } = traceLstm(choice)
  const state = step === 0 ? first : step === 5 ? third : second
  const marks = [
    ['c₁', first.c], ['h₁', first.h],
    ...(step >= 2 ? [[t('Kept', '保留'), second.kept]] : []),
    ...(step >= 3 ? [['c₂', second.c]] : []),
    ...(step >= 4 ? [['h₂', second.h]] : []),
    ...(step === 5 ? [['c₃', third.c], ['h₃', third.h]] : []),
  ] as [string, number][]
  return <figure className="word-probe">
    <div className="word-probe-strip">
      {marks.map(([name, value], i) => <span key={name} data-on={i === marks.length - 1 || undefined}>{name} {n(value)}</span>)}
    </div>
    {step === 0 && <figcaption>ln 3 ≈ {n(Math.log(3))} · tanh(ln 3) = (9−1)/(9+1) = 0.8</figcaption>}
    <figcaption>{t('Keep · write · show', '保留 · 写入 · 读出')} {vec([state.forget, state.write, state.read])}</figcaption>
  </figure>
}

export function Correction({ choice, step }: Probe) {
  const run = computeBahdanauCredit(choice)
  const { t } = useLanguage()
  const model = step === 3 ? run.after : run.before
  const shares = step === 1 ? model.probs : model.weights
  const errors = run.before.probs.map((p, i) => p - Number(run.cond.targetIdx === i))
  const labels = step === 1 ? ['the', 'cat', 'black'] : ALIGNMENT_SOURCE_TOKENS
  return <figure className="word-probe">
    {step !== 2 && <><div className="word-probe-strip">
      {shares.map((value, i) => <span key={i}
        data-on={(step === 1 ? i === run.cond.targetIdx : step === 3 && i === run.topAfterIdx) || undefined}>
        {labels[i]} {n(100 * value, 1)}%
      </span>)}
    </div>
      <div className="word-probe-track" aria-hidden="true">
        {shares.map((value, i) => <b key={i} style={{ width: value * 100 + '%', backgroundColor: ['#8ed2ed', '#c5f281', '#ffb477'][i] }} />)}
      </div></>}
    {step === 2 && <Operations key={choice} label={t('Start at the word error. Work back one column at a time.', '从译词误差开始，一列列往回算。')}
      steps={[
        op('p − y', vec(run.before.probs) + ' − ' + vec(errors.map((_, i) => Number(run.cond.targetIdx === i))), vec(errors)),
        ...run.dLdc.map((d, j) => op('c' + j,
          errors.map((e, k) => times(e, TARGET_READOUT_W[k][j])).join(' + '), n(d))),
        ...ALIGNMENT_SOURCE_TOKENS.map((word, i) => op(word,
          vec(run.dLdc) + ' · ' + vec(ALIGNMENT_ANNOTATIONS[i]), n(run.sourceCredit[i]))),
        op(t('Mean', '均值'), `Σ ${vec(run.sourceCredit)} ÷ 3`, n(run.expectedG)),
        ...run.sourceCredit.map((v, i) => op('e' + i, `(${n(v)} − (${n(run.expectedG)})) ÷ 3`, n(run.dLde[i]))),
      ]} />}
    {step === 0 && <Operations key={'score' + choice}
      label={t('Each fixed row uses the previous state and one note', '每行固定乘数，依次乘上一步记忆和当前笔记')}
      steps={ALIGNMENT_ANNOTATIONS.flatMap((h, i) => {
        const terms = alignmentTerms(run.sPrev, h)
        const x = [...run.sPrev, ...h]
        return [...terms.map((v, k) => {
          const weights = [...ALIGNMENT_WA[k], ...ALIGNMENT_UA[k]]
          return op(ALIGNMENT_SOURCE_TOKENS[i] + (k + 1), vec(weights) + ' · ' + vec(x) + ' + (' + ALIGNMENT_BA[k] + ')',
            `tanh(${n(v)}) ≈ ${n(Math.tanh(v))}`)
        }), op('u' + i, 'Σ ' + vec(terms.map(Math.tanh)), n(run.features[i]))]
      })} />}
    <figcaption>{step === 2 ? `g′ = 0 − ${times(run.lr, run.gradVa)} ≈ ${n(run.va1)}` :
      step === 1 ? t('Chances of English words', '译词的概率') : t('Shares of French notes', '原词的份额')}</figcaption>
  </figure>
}

export function Contrast({ choice, step }: Probe) {
  const { t } = useLanguage()
  const r = computeLuongGlobal(choice)
  const total = r.scores.reduce((s, v) => s + Math.exp(v), 0)
  const text = [
    r.mode + ' · ' + vec(r.scores),
    `exp(${n(r.scores[r.topSourceIdx])}) ÷ ${n(total)} ≈ ${n(r.weights[r.topSourceIdx])}`,
    `${r.topSource} · ${n(r.weights[r.topSourceIdx])} × ${vec(LUONG_HS[r.topSourceIdx])}`,
    t('Query → label → contents', '提问 → 标签 → 内容'),
  ]
  return <figure className="word-probe">
    <div className="word-probe-strip">
      {ALIGNMENT_SOURCE_TOKENS.map((word, i) => <span key={word} data-on={i === r.topSourceIdx || undefined}>
        {word} {step === 0 ? n(r.scores[i], 2) : n(100 * r.weights[i], 1) + '%'}
      </span>)}
    </div>
    {step === 0 && r.idx === 1 && <Operations label={t('Turn the query using the two fixed columns of W', '用 W 的两个固定列改写查询')}
      steps={r.qGeneral.map((v, i) => op('Q' + i, r.ht.map((x, j) => times(x, LUONG_WA[j][i])).join(' + '), n(v)))} />}
    {step === 0 && r.idx === 2 && <Operations label={t('Join both notes, compress, then score', '拼接两份笔记，压缩后打分')}
      steps={LUONG_HS.flatMap((h, i) => {
        const numbers = [...r.ht, ...h]
        const hidden = LUONG_CONCAT_W.map(row => Math.tanh(sum(row.map((w, j) => w * numbers[j]))))
        return [...LUONG_CONCAT_W.map((row, k) => op(ALIGNMENT_SOURCE_TOKENS[i] + (k + 1),
          `tanh(${vec(row)} · ${vec(numbers)})`, n(hidden[k]))),
        op('Σ' + i, vec(hidden) + ' · ' + vec(LUONG_CONCAT_V), n(r.scores[i]))]
      })} />}
    {step === 2 && <Operations label={t('Join the context and the current state, then apply the fixed mixing rows', '拼接上下文和当前记忆，再乘固定的融合权重')}
      steps={LUONG_ATTN_WC.map((row, i) => op('h' + i, `tanh(${vec(row)} · ${vec([...r.context, ...r.ht])})`, n(r.attentional[i])))} />}
    <figcaption>{text[step]}</figcaption>
  </figure>
}
