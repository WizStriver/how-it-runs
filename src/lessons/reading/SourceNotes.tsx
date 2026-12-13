import { useState } from 'react'
import { useLanguage } from '../../i18n/Language'
import { n, vec, times, Operations, op } from '../foundations/Operations'
import { noteTrace } from './notesModel'
import type { readingFrame } from './route'

export function SourceNotes({ stop, frame, pause }: {
  stop: number
  frame: ReturnType<typeof readingFrame>
  pause: () => void
}) {
  const { t } = useLanguage()
  const { source, decoderInputs } = frame
  const { words, inputs, forward, backward, encoded, notes, turn, visible } = noteTrace(stop, source, decoderInputs)
  const [i, select] = useState(0)
  const { old, previous, query, target, mix, scores, state } = turn
  const last = decoderInputs.at(-1)!
  const name = stop === 0 ? 'v' : (stop === 1 ? 'h' : 'H') + '[' + (i + 1) + ']'
  const fromLeft = words.slice(0, i + 1).join(' → ')
  const fromRight = words.slice(i).reverse().join(' → ')
  const queryLine = stop === 2
    ? `${last} · ${previous} × ${vec(visible)} → softmax → ${vec(target.weights)}`
    : `${last} = ${previous} · ${t('old', '上一步')} = ${n(old)}`
  const work = stop === 0 ? [
    op(t('Read', '读入'), `${words[i]} → tanh(${inputs[i]} + (${n(forward[i - 1] ?? 0)}) ÷ 2)`, n(forward[i])),
    op(t('Pass', '交接'), `${words.join(' → ')} → EOS`, `v = ${n(notes.at(-1)!)}`),
    op(t('Write', '更新'), `tanh(${n(old)} ÷ 2 + (${previous}))`, n(state)),
  ] : [
    ...(stop === 1 ? [
      op('→', `${fromLeft} · tanh(${inputs[i]} + (${n(forward[i - 1] ?? 0)}) ÷ 2)`, n(forward[i])),
      op('←', `${fromRight} · tanh(${inputs[i]} + (${n(backward[i + 1] ?? 0)}) ÷ 2)`, n(backward[i])),
      op(name, `(${n(forward[i])} + (${n(backward[i])})) ÷ 2`, n(notes[i])),
    ] : [
      op(name, `${inputs[i]} × ${vec(inputs)} → softmax → ${vec(encoded[i].weights)}`, `· ${vec(inputs)} ≈ ${n(notes[i])}`),
      op('Q', `${vec(target.weights)} · ${vec(visible)}`, n(query)),
    ]),
    op(t('Score', '打分'), stop === 1 ? `tanh(${n(query)} + (${n(notes[i])}))` : times(query, notes[i]), n(scores[i])),
    op(t('Share', '份额'), `exp(${n(scores[i])}) ÷ (${mix.votes.map(v => n(v)).join(' + ')})`, n(mix.weights[i] * 100, 2) + '%'),
    op(t('Mix', '合并'), mix.weights.map((w, j) => times(w, notes[j])).join(' + '), n(mix.result)),
    ...(stop === 1 ? [op(t('Write', '更新'), `tanh(${n(old)} ÷ 2 + (${previous}) + (${n(mix.result)}))`, n(state))] : []),
  ]
  return <>
    <div className="reading-track">
      <div className="reading-operation">{[
        t('Read backwards. The last note starts the writer.', '倒着读，最后一份笔记交给写译文的人。'),
        t('Read both ways. Here we average the two readings per word.', '从两端读到这个词，演示中取两个读数的平均。'),
        t('Each source word reads all source words. Each target word sees only its prefix.', '原词之间互相看。译文只能看到已出现的一段。'),
      ][stop]}</div>
      <div className="reading-votes">
        {words.map((word, j) => <button key={word} type="button" aria-pressed={j === i}
          onClick={() => { pause(); select(j) }}>
          {word} · {inputs[j]}
          <span>{stop === 0 ? 'v' + (j + 1) + ' ≈ ' + n(forward[j], 3) : n(100 * mix.weights[j], 1) + '%'}</span>
          {stop !== 0 && <i style={{ width: 100 * mix.weights[j] + '%' }} />}
        </button>)}
      </div>
      <small>{t('Word numbers are hand-set. Tap a word to trace its note. All three paths use the same reference prefix at each step. The next reference word is shown for comparison, never used in that step’s calculation.',
        '词旁的数是手填的，点词看笔记怎么算。三条路线在同一步都读相同的参考译文前缀。右侧的下一个参考词仅供对照，不参与这一步计算。')}</small>
    </div>
    <div className="reading-track">
      <div className="reading-operation">{queryLine}</div>
      {stop === 1 && <small className="reading-directions">
        {t('Start each direction at 0. Read forward ', '两边都从 0 开始。正向读 ')}
        {fromLeft} ≈ {n(forward[i])}
        <br />
        {t('Read backward ', '反向读 ')}{fromRight} ≈ {n(backward[i])}
        {t(`. Average these two numbers for ${name}.`, `。两数取平均得到 ${name}。`)}
      </small>}
      <Operations label={t('Check the arithmetic for ', '核对这个词的计算 ') + words[i]} steps={work} onInspect={pause} />
      <div className="reading-state" key={frame.step}>
        {stop === 2 ? t('Query → source mix', '查询 → 原文加权结果') : t('Previous → new memory', '旧记忆 → 新记忆')}
        {' '}{n(stop === 2 ? query : old)} → {n(state)}
      </div>
    </div>
  </>
}
