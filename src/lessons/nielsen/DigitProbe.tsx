// @Author: XieBaoBin

import { useEffect, useRef, useState } from 'react'
import { useLanguage } from '../../i18n/Language'
import { classes, type trainDigits } from './digits'
import { n } from './types'

export type DigitRun = ReturnType<typeof trainDigits>

function formatDelta(delta: number): string {
  if (Math.abs(delta) < 5e-4) return '0'
  return (delta > 0 ? '+' : '−') + Math.abs(delta).toFixed(3)
}

function winnerOf(values: readonly number[]): number {
  let best = 0
  for (let i = 1; i < values.length; i++) {
    if (values[i] > values[best]) best = i
  }
  return best
}

export function DigitOutputCompare({
  label,
  epochs,
  flip,
  cleanPixels,
  pixels,
  cleanOutput,
  output,
}: {
  label: number
  epochs: number
  flip: number
  cleanPixels: readonly number[]
  pixels: readonly number[]
  cleanOutput: readonly number[]
  output: readonly number[]
}) {
  const { t } = useLanguage()
  const cleanWinner = winnerOf(cleanOutput)
  const probeWinner = winnerOf(output)
  const flipBefore = flip > 0 ? cleanPixels[flip - 1] : 0
  const flipAfter = flip > 0 ? pixels[flip - 1] : 0

  return (
    <div className="nn-digit-compare">
      <p className="nn-digit-status" aria-live="polite">
        {flip === 0
          ? t(
              `Clean glyph ${classes[label]} · predicts ${classes[cleanWinner]}`,
              `原图 ${classes[label]} · 预测 ${classes[cleanWinner]}`,
            )
          : t(
              `Pixel #${flip} (${flipBefore} → ${flipAfter}) · predicts ${classes[probeWinner]}${
                probeWinner !== cleanWinner
                  ? ` (was ${classes[cleanWinner]})`
                  : ' (unchanged)'
              }`,
              `翻转第 ${flip} 格（${flipBefore} → ${flipAfter}）· 预测 ${classes[probeWinner]}${
                probeWinner !== cleanWinner
                  ? `（原为 ${classes[cleanWinner]}）`
                  : '（未变）'
              }`,
            )}
      </p>
      <table
        className="nn-table nn-digit-table"
        aria-label={t('Clean vs current output activations', '原图与改后输出对照')}
      >
        <thead>
          <tr>
            <th scope="col">{t('Digit', '数字')}</th>
            <th scope="col">{t('Clean', '原图')}</th>
            <th scope="col">{t('Now', '改后')}</th>
            <th scope="col">Δ</th>
          </tr>
        </thead>
        <tbody>
          {classes.map((digit, i) => {
            const isWinner = i === probeWinner
            const delta = output[i] - cleanOutput[i]
            return (
              <tr key={digit} className={isWinner ? 'chosen' : undefined}>
                <td>
                  {digit}
                  {isWinner ? ' ★' : ''}
                </td>
                <td className="nn-number">{n(cleanOutput[i], 3)}</td>
                <td className="nn-number">{n(output[i], 3)}</td>
                <td className="nn-number">{formatDelta(delta)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="nn-digit-caption">
        {t(
          `Same trained weights (epoch ${epochs})`,
          `使用同一组已训练权重（第 ${epochs} 轮）`,
        )}
      </p>
    </div>
  )
}

export function DigitProbe({
  label,
  epochs,
  flip,
  result,
  onFlip,
}: {
  label: number
  epochs: number
  flip: number
  result: DigitRun
  onFlip: (next: number) => void
}) {
  const { t } = useLanguage()
  const [focusIndex, setFocusIndex] = useState(() => (flip > 0 ? flip : 1))
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)
  const cellRefs = useRef<(HTMLButtonElement | null)[]>([])

  useEffect(() => {
    if (flip > 0) setFocusIndex(flip)
  }, [flip])

  const pointedIndex = hoveredIndex ?? focusIndex

  function moveFocus(next: number) {
    setHoveredIndex(null)
    setFocusIndex(next)
    cellRefs.current[next - 1]?.focus()
  }

  function handleCellKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    idx: number,
  ) {
    const row = Math.floor((idx - 1) / 3)
    const col = (idx - 1) % 3
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      if (col < 2) moveFocus(idx + 1)
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      if (col > 0) moveFocus(idx - 1)
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (row < 4) moveFocus(idx + 3)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (row > 0) moveFocus(idx - 3)
    } else if (event.key === 'Home') {
      event.preventDefault()
      moveFocus(1)
    } else if (event.key === 'End') {
      event.preventDefault()
      moveFocus(15)
    } else if (event.key === 'Escape' && flip !== 0) {
      event.preventDefault()
      onFlip(0)
    }
  }

  return (
    <div className="nn-digit-probe">
      <div className="nn-digit-head">
        <h3>{t('3 × 5 input grid', '3 × 5 输入网格')}</h3>
        <button
          type="button"
          className="nn-digit-reset"
          disabled={flip === 0}
          onClick={() => onFlip(0)}
        >
          {t('Reset to clean', '还原原图')}
        </button>
      </div>
      <div className="nn-digit-split">
        <div className="nn-digit-grid-wrap">
          <div
            className="nn-pixel-grid"
            role="group"
            aria-label={t(
              'Interactive 3 by 5 pixel grid',
              '可点击 3 × 5 像素网格',
            )}
          >
            {result.pixels.map((val, i) => {
              const idx = i + 1
              const row = Math.floor(i / 3)
              const col = i % 3
              const isFlipped = flip === idx
              const isPointed = pointedIndex === idx
              return (
                <button
                  key={idx}
                  ref={(el) => {
                    cellRefs.current[i] = el
                  }}
                  type="button"
                  className="nn-pixel"
                  tabIndex={idx === focusIndex ? 0 : -1}
                  data-pixel={idx}
                  data-value={val}
                  data-flipped={isFlipped ? 'true' : undefined}
                  data-pointed={isPointed ? 'true' : undefined}
                  aria-pressed={isFlipped}
                  aria-label={t(
                    `Pixel ${idx} (row ${row + 1}, col ${col + 1}): ${val}${isFlipped ? ', flipped' : ''}`,
                    `第 ${idx} 格（第 ${row + 1} 行第 ${col + 1} 列）：${val}${isFlipped ? '，已翻转' : ''}`,
                  )}
                  onClick={() => {
                    setFocusIndex(idx)
                    onFlip(isFlipped ? 0 : idx)
                  }}
                  onFocus={() => setFocusIndex(idx)}
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  onKeyDown={(e) => handleCellKeyDown(e, idx)}
                >
                  <small className="nn-pixel-idx">{idx}</small>
                  <strong>{val}</strong>
                </button>
              )
            })}
          </div>
          <p className="nn-digit-hint">
            {t(
              'Click or use Arrow keys + Space to flip 1 pixel.',
              '点击或用方向键 + 空格翻转单个像素。',
            )}
          </p>
        </div>
        <DigitOutputCompare
          label={label}
          epochs={epochs}
          flip={flip}
          cleanPixels={result.cleanPixels}
          pixels={result.pixels}
          cleanOutput={result.cleanOutput}
          output={result.output}
        />
      </div>
      <div className="nn-vector-wrap">
        <span className="nn-vector-label">
          {t(
            'Row-major 1D input x (index 1–15)',
            '按行展平的一维向量 x（下标 1–15）',
          )}
        </span>
        <div
          className="nn-vector-strip"
          role="group"
          aria-label={t(
            'Row-major 1D input indices',
            '一维展平输入下标 1 到 15',
          )}
        >
          {result.pixels.map((val, i) => {
            const idx = i + 1
            const isFlipped = flip === idx
            const isPointed = pointedIndex === idx
            return (
              <button
                key={idx}
                type="button"
                tabIndex={-1}
                className="nn-vec-cell"
                data-index={idx}
                data-value={val}
                data-flipped={isFlipped ? 'true' : undefined}
                data-pointed={isPointed ? 'true' : undefined}
                aria-pressed={isFlipped}
                onClick={() => {
                  setFocusIndex(idx)
                  onFlip(isFlipped ? 0 : idx)
                }}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
              >
                <small>{idx}</small>
                <b>{val}</b>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
