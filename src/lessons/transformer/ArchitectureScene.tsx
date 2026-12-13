import { useState } from 'react'
import { useLanguage } from '../../i18n/Language'
import { Caption, type SceneProps } from './Figures'

function Paths({
  tokens,
  reader,
  limit,
  label,
}: {
  tokens: readonly string[]
  reader: string
  limit: number
  label: string
}) {
  const { t } = useLanguage()
  const [inspect, setInspect] = useState<number | null>(null)
  const x = (i: number) => 50 + i * 130
  return (
    <figure className="tf-paths">
      <figcaption>{label}</figcaption>
      <svg
        viewBox="0 0 360 104"
        role="img"
        aria-label={reader + ' ← ' + tokens.slice(0, limit + 1).join(', ')}
      >
        {tokens.map((token, i) => (
          <g key={i} opacity={inspect === null || i === inspect ? 1 : .42} className={i <= limit ? 'allowed' : 'blocked'}>
            {i <= limit && <path d={`M${x(i)} 34 C${x(i)} 60 180 50 180 76`} />}
            <rect x={x(i) - 43} y="4" width="86" height="28" rx="5" />
            <text x={x(i)} y="23">
              {token}
            </text>
          </g>
        ))}
        <rect
          className="reader"
          x="114"
          y="74"
          width="132"
          height="27"
          rx="5"
        />
        <text x="180" y="93">
          {reader}
        </text>
      </svg>
      <div className="tf-test-path">
        {tokens.map((word, i) => (
          <button type="button" key={i} onClick={() => setInspect(inspect === i ? null : i)}
            aria-pressed={inspect === i} aria-label={label + ' · ' + word}>
            {word}
          </button>
        ))}
      </div>
      {inspect !== null && <div className="tf-check-access" aria-live="polite">
        {tokens[inspect]} {inspect <= limit ? '→' : '↛'} {reader} · {inspect <= limit
          ? t('This path is open', '这条路径可通行')
          : t('This word comes later', '这个词还没出现')}
      </div>}
      <small>
        {t('Available', '可读取')} · {tokens.slice(0, limit + 1).join(' · ')}
        {' · '}{limit + 1}/{tokens.length}
        {inspect !== null && ' · ' + inspect + (inspect<=limit ? ' ≤ ':' > ') + limit}
      </small>
    </figure>
  )
}
export function ArchitectureScene({ tokens, step, row }: SceneProps) {
  const { t } = useLanguage()
  const target = ['⟨start⟩', 'le', tokens.includes('dog') ? 'chien' : 'chat']
  if (step === 0 || step === 1)
    return (
      <>
        <Paths
          tokens={tokens}
          reader={tokens[row]}
          limit={step === 0 ? tokens.length - 1 : row}
          label={
            step === 0
              ? t('Encoder self-attention', '编码器自注意力')
              : t('Causal decoder self-attention', '解码器因果自注意力')
          }
        />
        <Caption>
          {step === 0
            ? t(
                'All source tokens are present before encoding begins.',
                '编码开始前，全部源词元已经给定。',
              )
            : t(
                'Future input positions have no path to this reader.',
                '未来位置没有通往当前读取位置的路径。',
              )}
        </Caption>
      </>
    )
  return (
    <>
      {step === 3 && (
        <Paths
          tokens={target}
          reader={target[row]}
          limit={row}
          label={t('Target prefix → decoder', '译文前缀 → 解码器')}
        />
      )}
      <Paths
        tokens={tokens}
        reader={target[row]}
        limit={tokens.length - 1}
        label={t('Encoded source → target query', '源句编码结果 → 译文查询')}
      />
      <Caption>
        {step === 2
          ? t(
              'Cross-attention reads keys and values from the source memory. The target query comes from the decoder.',
              '交叉注意力读取原文编码结果里的键和值。译文的查询来自解码器。',
            )
          : t(
              'Both paths inform the next French token. Lines show access, with no claim about the strength of any alignment.',
              '两路信息共同影响下一个法语词元。连线表示可读取，具体对齐强度要由权重决定。',
            )}
      </Caption>
    </>
  )
}
