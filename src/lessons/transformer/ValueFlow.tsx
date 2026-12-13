import { useLanguage } from '../../i18n/Language'
import { num, pct } from './Figures'

export function ValueFlow({
  tokens,
  weights,
  values,
  row,
  active,
  axis,
}: {
  tokens: string[]
  weights: number[]
  values: number[][]
  row: number
  active: number
  axis: number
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
          <g key={i} aria-current={i === active ? 'true' : undefined} className={w === 0 ? 'inactive' : ''}>
            {i === active && <rect x={x - 56} width="112" y="1" height="37" rx="4" />}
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
              [{values[i].map((v, j) => <tspan key={j}>
                {j > 0 && ', '}<tspan textDecoration={j === axis ? 'underline' : undefined}>{num(v, 4)}</tspan>
              </tspan>)}]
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
