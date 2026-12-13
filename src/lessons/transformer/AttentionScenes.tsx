import { n, times } from '../foundations/Operations'
import { ValueFlow } from './ValueFlow'
import { useLanguage } from '../../i18n/Language'
import { Caption, Formula, pct, Vector, type SceneProps } from './Figures'

export function AttentionScene({
  run,
  tokens,
  step,
  row,
  head,
  keyIndex,
  inspected,
  selectRow,
}: SceneProps & { selectRow: (row: number) => void }) {
  const { t } = useLanguage()
  const h = run.heads[head],
    weights = h.weights[row]
  return (
    <>
      <div className="tf-map">
        <table>
          <caption>
            {t('Rows read · columns supply keys', '行发出查询 · 列提供键')}
          </caption>
          <thead>
            <tr>
              <th scope="col">Q ↓ K →</th>
              {tokens.map((word, i) => (
                <th key={i} scope="col">
                  {word}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tokens.map((word, i) => (
              <tr className={i === row ? 'selected' : ''} key={i}>
                <th scope="row">
                  <button
                    aria-label={t('Read from ', '从此位置读取：') + word}
                    aria-pressed={i === row}
                    onClick={() => selectRow(i)}
                  >
                    {word}
                  </button>
                </th>
                {tokens.map((_, j) => {
                  const masked = step > 0 && j > i
                  return (
                    <td
                      key={j}
                      aria-current={i === row && j === keyIndex ? 'true' : undefined}
                      className={masked ? 'masked' : step >= 2 ? 'heat' : ''}
                      data-share={
                        h.weights[i][j] >= 0.75
                          ? 'high'
                          : h.weights[i][j] >= 0.5
                            ? 'medium'
                            : h.weights[i][j] >= 0.25
                              ? 'low'
                              : 'small'
                      }
                    >
                      {masked
                        ? step === 1
                          ? '−∞'
                          : '0%'
                        : step < 2
                          ? n(h.scores[i][j])
                          : pct(h.weights[i][j])}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {step === 0 && (
        <Caption>
          {t(
            'Scaled scores before the mask. A higher score indicates a closer query–key match.',
            '掩码之前的缩放分数。得分越高，表示这对查询和键越匹配。',
          )}
        </Caption>
      )}
      {step === 1 && (
        <Caption>
          {t(
            'Hatching marks a future position. Read the selected row from left to right.',
            '斜纹表示尚未发生的位置。从左往右读高亮的这一行。',
          )}
        </Caption>
      )}
      {step === 2 && (
        <>
          <Formula>
            p({tokens[keyIndex]}) ≈ exp({n(h.scores[row][keyIndex])}) / (
            {h.scores[row]
              .slice(0, row + 1)
              .map((v) => 'exp(' + n(v) + ')')
              .join(' + ')}
            ) ≈ {pct(weights[keyIndex])}
          </Formula>
          <Caption>
            {t(
              'Each exp(x) means e raised to the score x. The selected shares add up to one.',
              'exp(x) 表示 e 的 x 次方，这一行的份额加起来是 1。',
            )}{' '}
            {weights.map(pct).join(' + ')} ≈ 100%
          </Caption>
        </>
      )}
      {step === 3 && (
        <>
          <ValueFlow tokens={tokens} weights={weights} values={h.v} row={row} active={keyIndex} axis={inspected} />
          <Formula>
            {t('Output coordinate', '输出坐标')} {inspected} ≈{' '}
            {weights.map((w, i) => (
              <span key={i}>
                {i > 0 && ' + '}
                <span aria-current={i === keyIndex ? 'true' : undefined}>{times(w, h.v[i][inspected])}</span>
              </span>
            ))} ≈ {n(h.output[row][inspected])}
          </Formula>
          <Vector
            label={t('Mixed value', '混合结果') + ' · ' + tokens[row]}
            values={h.output[row]} digits={4} activeCoordinate={inspected}
          />
        </>
      )}
    </>
  )
}
export function BlockScene({ run, tokens, step, row, inspected }: SceneProps) {
  const { t } = useLanguage()
  return (
    <>
      <div className="tf-flow">
        {[
          t('Heads', '多头'),
          t('Join', '拼接'),
          t('Add & norm', '加和、归一化'),
          t('FFN', '前馈'),
          t('Output', '输出'),
        ].map((name, i) => (
          <span key={i} className={step === i ? 'on' : ''}>
            {name}
          </span>
        ))}
      </div>
      <Caption>
        {t('Following one position', '追踪位置')} · {row} / {tokens[row]}
      </Caption>
      {step === 0 && (
        <div className="tf-role-grid pair">
          {run.heads.map((h, i) => (
            <Vector
              key={i}
              label={t('Head ', '头 ') + (i + 1)}
              values={h.output[row]}
              digits={4}
              activeCoordinate={inspected - i * h.output[row].length}
            />
          ))}
        </div>
      )}
      {step === 1 && (
        <>
          <Vector
            label={t('Head 1 joined with head 2', '头 1 拼接头 2')}
            values={run.concat[row]} digits={4}
          />
          <Vector
            label={t('Output projection', '输出投影')}
            values={run.projected[row]} digits={4} activeCoordinate={inspected}
          />
        </>
      )}
      {step === 2 && (
        <>
          <Vector
            label={t('Original input', '原输入')}
            values={run.input[row]} digits={4}
          />
          <Vector
            label={t('Input + projection', '输入 + 投影')}
            values={run.residual[row]} digits={4} activeCoordinate={inspected - 4}
          />
          <Vector
            label={t('Normalized row', '归一化后的行')}
            values={run.norm1[row]} digits={4} activeCoordinate={inspected - 4}
          />
        </>
      )}
      {step === 3 && (
        <>
          <Vector
            label={t('Hidden units after ReLU', 'ReLU 后的隐藏单元')}
            values={run.hidden[row]} digits={4} activeCoordinate={inspected}
          />
          <Vector
            label={t('Feed-forward update', '前馈更新量')}
            values={run.ff[row]} digits={4} activeCoordinate={inspected - run.hidden[row].length}
          />
        </>
      )}
      {step === 4 && (
        <>
          <Vector
            label={t('Previous normalized row', '上一次归一化的行')}
            values={run.norm1[row]} digits={4}
          />
          <Vector
            label={t('Row + feed-forward update', '原行 + 前馈更新量')}
            values={run.residual2[row]} digits={4} activeCoordinate={inspected - 4}
          />
          <Vector
            label={t('Block output after normalization', '归一化后的整层输出')}
            values={run.output[row]} digits={4} activeCoordinate={inspected - 4}
          />
        </>
      )}
    </>
  )
}
