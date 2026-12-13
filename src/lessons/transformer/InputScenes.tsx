import { useLanguage } from '../../i18n/Language'
import { projection, vocab } from './model'
import { Operations, op, times, vec } from '../foundations/Operations'
import {
  Bars,
  Caption,
  Formula,
  num,
  Ribbon,
  Vector,
  type SceneProps,
} from './Figures'

export function TokenScene({ run, tokens, step, row }: SceneProps) {
  const { t } = useLanguage()
  return (
    <>
      <div className="tf-sentence">
        {tokens.join(' ')} {step === 0 && <span className="tf-blank">?</span>}
      </div>
      {step >= 1 && (
        <Ribbon
          tokens={tokens}
          active={row}
          ids={step >= 2 ? run.ids : undefined}
        />
      )}
      {step === 0 && (
        <Caption>
          {t(
            'What could come next? The prefix is the part we have already read.',
            '接下来可能是什么？已经读到的这段文字叫作前缀。',
          )}
        </Caption>
      )}
      {step === 1 && (
        <Caption>
          {t(
            'Each bordered piece will travel through the model as a separate position. Positions start at 0.',
            '每个有边框的小块占据一个位置，位置从 0 开始编号。',
          )}
        </Caption>
      )}
      {step === 2 && (
        <div className="tf-dictionary">
          {vocab.map((word, i) => (
            <div className={i === run.ids[row] ? 'on' : ''} key={word}>
              <small>ID {i}</small>
              <b>{word}</b>
            </div>
          ))}
        </div>
      )}
      {step === 3 && (
        <Formula>
          [{run.ids.join(', ')}] → {run.ids.map((id) => vocab[id]).join(' ')}
        </Formula>
      )}
    </>
  )
}
export function EmbeddingScene({ run, tokens, step, row, inspected }: SceneProps) {
  const { t } = useLanguage()
  const e = run.embeddings[row],
    p = run.positions[row],
    x = run.input[row]
  return (
    <>
      <Ribbon tokens={tokens} active={row} />
      <Vector
        label={t('Embedding · ID ', '词嵌入 · ID ') + run.ids[row]}
        values={e} digits={4} activeCoordinate={step === 2 ? inspected : undefined}
      />
      {step === 0 && (
        <Caption>
          {t(
            `We filled this table before reading the sentence. “${tokens[row]}” has ID ${run.ids[row]}, so read row ${run.ids[row]}, counting from 0.`,
            `读句子前，这张表就填好了。「${tokens[row]}」的编号是 ${run.ids[row]}，所以从 0 开始数，取第 ${run.ids[row]} 号行。`,
          )}
        </Caption>
      )}
      {step === 1 && (
        <Caption>
          {t(
            'Both hands start pointing up. One turns 90° per place and the other 45°. Each hand is half a unit long. Read across, then up, for each hand.',
            '两根指针起初都朝上。每向后移一格，一根顺时针转 90°，另一根转 45°，长度都是半格。每根指针都先读横坐标，再读纵坐标。',
          )}
        </Caption>
      )}
      {step > 0 && (
        <Vector
          label={t('Position signal · ', '位置信号 · ') + row}
          values={p} digits={4} activeCoordinate={step === 1 ? [2 * inspected, 2 * inspected + 1] : inspected}
        />
      )}
      {step === 2 && (
        <>
          <Vector
            accent
            label={t('Input · E + P', '输入 · E + P')}
            values={x} digits={4} activeCoordinate={inspected}
          />
          <Formula>
            x{inspected} · {num(e[inspected], 4)} + ({num(p[inspected], 4)}) ≈ {num(x[inspected], 4)}
          </Formula>
        </>
      )}
    </>
  )
}
// K and V move to the candidate row only after the initial, single-word projection.
export function projectionCells({ run, tokens, step, row, head, keyIndex }: SceneProps) {
  return (['q', 'k', 'v'] as const).flatMap(kind => {
    const source = step > 0 && kind !== 'q' ? keyIndex : row
    return run.heads[head][kind][source].map((value, axis) => ({
      kind,
      axis,
      name: kind.toUpperCase() + axis,
      word: tokens[source],
      source,
      weights: projection(head, kind, axis),
      input: run.input[source],
      value: num(value, 4),
    }))
  })
}

type ProjectionState = {
  cells: ReturnType<typeof projectionCells>
  selected: number
  choose: (index: number) => void
}

export function QueryScene({
  run, tokens, step, row, head, keyIndex, inspected, cells, selected, choose,
}: SceneProps & ProjectionState) {
  const { t } = useLanguage()
  const h = run.heads[head]
  const q = h.q[row], k = h.k[keyIndex]
  const qLabel = 'Q · ' + tokens[row], kLabel = 'K · ' + tokens[keyIndex]
  if (step <= 1) {
    const cell = cells[selected]
    const names = { q: t('Query', '查询'), k: t('Key', '键'), v: t('Value', '值') }
    return (
      <>
        <Operations
          label={t('Pick a coordinate. W is its fixed column of multipliers.', '选一个坐标。W 是它用的那一列固定乘数。')}
          steps={cells.map(c => op(c.name, `${c.word} · W = ${vec(c.weights)}`, `${c.name} ≈ ${c.value}`))}
          active={selected}
          onInspect={choose}
        />
        <Vector label={t('Input', '输入') + ' · ' + cell.source + ' · ' + cell.word}
          values={cell.input} digits={4} />
        <div className="tf-role-grid tf-projections">
          {(['q', 'k', 'v'] as const).map(kind => {
            const source = step === 1 && kind !== 'q' ? keyIndex : row
            return (
              <Vector
                key={kind}
                label={names[kind] + ' · ' + kind.toUpperCase() + (step ? ' · ' + tokens[source] : '')}
                values={h[kind][source]}
                activeCoordinate={kind === cell.kind ? cell.axis : undefined}
                digits={4}
              />
            )
          })}
        </div>
        <Formula>
          {cell.name} ≈ {cell.input.map((x, j) => times(x, cell.weights[j])).join(' + ')}
          {' ≈ '}{cell.value}
        </Formula>
        <Caption>
          {t(
            'Displayed values are rounded to four decimal places. The sum uses the original numbers.',
            '显示值最多保留四位小数。实际求和用未舍入的数。',
          )}
        </Caption>
      </>
    )
  }
  if (step === 3)
    return (
      <>
        <Caption>
          {t('One query against every key', '一个查询，对应所有键')} ·{' '}
          {tokens[row]}
        </Caption>
        <Bars labels={tokens} values={h.scores[row]} highlight={keyIndex} />
      </>
    )
  return (
    <>
      <div className="tf-role-grid pair">
        <Vector activeCoordinate={inspected} digits={4} label={qLabel} values={q} />
        <Vector activeCoordinate={inspected} digits={4} label={kLabel} values={k} />
      </div>
      <Formula>
        Q · K ≈ {q.map((v, i) => <span key={i}>
          {i > 0 && ' + '}<span aria-current={inspected === i ? 'true' : undefined}>{times(v, k[i])}</span>
        </span>)} ≈ {num(q[0] * k[0] + q[1] * k[1], 4)}
      </Formula>
      <Formula>
        <span aria-current={inspected === 2 ? 'true' : undefined}>
          {t('Scaled score', '缩放得分')} ≈ {num(q[0] * k[0] + q[1] * k[1], 4)} / √2 ≈ {num(h.scores[row][keyIndex], 4)}
        </span>
      </Formula>
    </>
  )
}
