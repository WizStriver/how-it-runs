import { useLanguage } from '../../i18n/Language'
import { num, pct } from './Figures'

export function ValueFlow({
  tokens,
  weights,
  values,
  row,
}: {
  tokens: string[]
  weights: number[]
  values: number[][]
  row: number
}) {
  const { t } = useLanguage()
  return (
    <svg
      className="tf-value-flow"
      viewBox="0 0 360 110"
      role="img"
      aria-label={
        t('Weighted values flowing into ', '各位置的值按权重汇入 ') +
        tokens[row] +
        ': ' +
        weights.map(pct).join(', ')
      }
    >
      {tokens.map((token, i) => {
        const x = 58 + i * 122,
          w = weights[i]
        const path = `M${x} 39 C${x} 71 180 54 180 82`
        return (
          <g key={i} className={w === 0 ? 'inactive' : ''}>
            {w > 0 && (
              <>
                <path d={path} strokeWidth={2 + w * 7} />
                <path className="tf-transfer" d={path} />
              </>
            )}
            <text x={x} y="14">
              V · {token}
            </text>
            <text className="coordinate" x={x} y="32">
              [{values[i].map((v) => num(v, 1)).join(', ')}]
            </text>
          </g>
        )
      })}
      <rect x="116" y="81" width="128" height="26" rx="5" />
      <text x="180" y="99">
        {t('Mix', '混合')} · {tokens[row]}
      </text>
    </svg>
  )
}
