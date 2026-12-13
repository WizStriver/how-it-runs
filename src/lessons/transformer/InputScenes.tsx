import { useLanguage } from '../../i18n/Language'
import { queryColumn, vocab } from './model'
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
export function EmbeddingScene({ run, tokens, step, row }: SceneProps) {
  const { t } = useLanguage()
  const e = run.embeddings[row],
    p = run.positions[row],
    x = run.input[row]
  return (
    <>
      <Ribbon tokens={tokens} active={row} />
      <Vector
        label={t('Embedding · ID ', '词嵌入 · ID ') + run.ids[row]}
        values={e}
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
          values={p}
        />
      )}
      {step === 2 && (
        <>
          <Vector
            accent
            label={t('Input · E + P', '输入 · E + P')}
            values={x}
          />
          <Formula>
            {t('First coordinate', '第一个坐标')} · {num(e[0])} + ({num(p[0])})
            ≈ {num(x[0])}
          </Formula>
        </>
      )}
    </>
  )
}
export function QueryScene({
  run,
  tokens,
  step,
  row,
  head,
  keyIndex,
}: SceneProps) {
  const { t } = useLanguage()
  const h = run.heads[head],
    q = h.q[row],
    k = h.k[keyIndex],
    v = h.v[keyIndex]
  const qLabel = 'Q · ' + tokens[row],
    kLabel = 'K · ' + tokens[keyIndex]
  if (step === 0)
    return (
      <>
        <Vector
          label={t('Input', '输入') + ' · ' + tokens[row]}
          values={run.input[row]}
        />
        <div className="tf-role-grid">
          {(['q', 'k', 'v'] as const).map((role, i) => (
            <Vector
              key={role}
              label={
                [t('Query', '查询'), t('Key', '键'), t('Value', '值')][i] +
                ' · ' +
                role.toUpperCase()
              }
              values={h[role][row]}
              accent={i === 0}
            />
          ))}
        </div>
        <Formula>
          Q[0] ≈{' '}
          {run.input[row]
            .map(
              (v, i) => '(' + num(v) + ' × ' + num(queryColumn(head)[i]) + ')',
            )
            .join(' + ')}{' '}
          ≈ {num(q[0])}
        </Formula>
      </>
    )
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
        <Vector accent label={qLabel} values={q} />
        <Vector label={kLabel} values={k} />
      </div>
      {step === 1 ? (
        <>
          <Vector label={'V · ' + tokens[keyIndex]} values={v} />
          <Caption>
            {t(
              'Compare Q with K now. Hold V for the mixing step.',
              '现在让 Q 与 K 配对。V 留到混合信息时使用。',
            )}
          </Caption>
        </>
      ) : (
        <>
          <Formula>
            Q · K ≈ ({num(q[0])} × {num(k[0])}) + ({num(q[1])} × {num(k[1])}) ≈{' '}
            {num(q[0] * k[0] + q[1] * k[1])}
          </Formula>
          <Formula>
            {t('Scaled score', '缩放得分')} ≈ {num(q[0] * k[0] + q[1] * k[1])} /
            √2 ≈ {num(h.scores[row][keyIndex])}
          </Formula>
        </>
      )}
    </>
  )
}
