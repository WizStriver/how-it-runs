// @Author: XieBaoBin

import { ScoreWork, UpdateWork } from './EncoderWork'
import { useId } from 'react'
import { useLanguage } from '../i18n/Language'
import { encoderVocabulary, type Point } from './encoder'
import { formatInitializationNumber, traceInitialization } from './encoderInitialization'
import './encoderInitialization.css'

const vec = (v: Point) => '[' + v.map(formatInitializationNumber).join(', ') + ']'

// Map [-1, 1] x [-1, 1] centered coordinates cleanly into SVG viewBox 256 x 196.
const px = (x: number) => 128 + x * 92
const py = (y: number) => 98 - y * 74

function movement(start: Point, end: Point) {
  const x1 = px(start[0]),
    y1 = py(start[1])
  const x2 = px(end[0]),
    y2 = py(end[1])
  const len = Math.hypot(x2 - x1, y2 - y1)
  if (len < 12) return ''
  const ux = (x2 - x1) / len,
    uy = (y2 - y1) / len
  return `M${x1 + 5 * ux} ${y1 + 5 * uy} L${x2 - 8 * ux} ${y2 - 8 * uy}`
}

export function EncoderInitializationFigure({
  choice,
  step,
}: {
  choice: number
  step: number
}) {
  const { t } = useLanguage()
  const arrowId = useId()
  const { preset, startTable, lookup, trace } = traceInitialization(choice)
  const showingUpdated = step >= 2
  const pins =
    step === 3
      ? [
          { mark: 'Q', point: trace.query.vector, old: undefined },
          ...trace.stored.map((doc) => ({
            mark: doc.id,
            point: doc.vector,
            old: undefined,
          })),
        ]
      : encoderVocabulary.map((word, i) => ({
          mark: word,
          point: showingUpdated ? trace.trained[i] : startTable[i],
          old: showingUpdated ? startTable[i] : undefined,
        }))

  const caption = [
    t(
      'The 1 selects the rich row in each table',
      '换一张表，计数里的 1 仍选中 rich 这一行',
    ),
    t(
      'Initial positions on the unlabelled (x, y) plane',
      '未绑定风味名的新起点在 (x, y) 平面上的位置',
    ),
    t(
      'Same training rule applied to the chosen starting table',
      '用同一条正负例梯度规则更新当前起始表',
    ),
    t(
      'Updated query Q and stored documents D1–D3',
      '更新后的查询 Q 与入库文档 D1–D3',
    ),
  ][step]

  return (
    <figure className="enc-init-figure">
      <div className="enc-init-head">
        <figcaption>{caption}</figcaption>
        <span className="enc-init-axis-pill">
          {t('Axes x, y carry no preset flavor names', 'x、y 轴无预设风味名')}
        </span>
      </div>

      <div className="enc-init-grid">
        <div className="enc-init-table-wrap">
          <table
            className="enc-init-table"
            aria-label={t(
              'Starting and updated 3 by 2 parameter table',
              '起始与更新后的 3×2 参数表',
            )}
          >
            <thead>
              <tr>
                <th scope="col">{t('Word', '词')}</th>
                {!showingUpdated && <th scope="col">{t('Count', '计数')}</th>}
                <th scope="col">{t('Start v0', '初值 v0')}</th>
                {showingUpdated && <th scope="col">{t('After v1', '更新后 v1')}</th>}
              </tr>
            </thead>
            <tbody>
              {encoderVocabulary.map((word, i) => (
                <tr key={word} data-hit={i === 0}>
                  <th scope="row">{word}</th>
                  {!showingUpdated && (
                    <td className={i === 0 ? 'enc-init-count' : undefined}>
                      {lookup.counts[i]}
                    </td>
                  )}
                  <td>{vec(startTable[i])}</td>
                  {showingUpdated && <td>{vec(trace.trained[i])}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <svg
          className="enc-init-plane"
          viewBox="0 0 256 196"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <marker
              id={arrowId}
              viewBox="0 0 6 6"
              refX="5.8"
              refY="3"
              markerWidth="5"
              markerHeight="5"
              orient="auto"
            >
              <path d="M0 0 L6 3 L0 6 Z" fill="#e6b87c" />
            </marker>
          </defs>
          {[-1, -0.5, 0.5, 1].map((v) => (
            <g key={v}>
              <path
                className="enc-init-grid-line"
                d={`M${px(v)} ${py(-1)} V ${py(1)} M${px(-1)} ${py(v)} H ${px(1)}`}
              />
              <text
                className="enc-init-tick"
                x={px(v)}
                y={py(-1) + 12}
                textAnchor="middle"
              >
                {v}
              </text>
              <text
                className="enc-init-tick"
                x={px(-1) - 6}
                y={py(v) + 3.2}
                textAnchor="end"
              >
                {v}
              </text>
            </g>
          ))}
          <path
            className="enc-init-axis"
            d={`M${px(-1)} ${py(0)} H${px(1) + 6} M${px(0)} ${py(-1)} V${py(1) - 10}`}
          />
          <text className="enc-init-axis-label" x={px(1) + 10} y={py(0) + 3}>
            x
          </text>
          <text
            className="enc-init-axis-label"
            x={px(0) - 8}
            y={py(1) - 8}
            textAnchor="end"
          >
            y
          </text>
          {pins.map((pin) => {
            // Put the lower label below its point when two starting words are close.
            const crowded = pins.some(other =>
              other.point[1] > pin.point[1] &&
              py(pin.point[1]) - py(other.point[1]) < 14 &&
              Math.abs(px(other.point[0]) - px(pin.point[0])) < 40)
            const arrow = pin.old ? movement(pin.old, pin.point) : ''
            return (
              <g key={pin.mark}>
                {pin.old && arrow && (
                  <>
                    <circle
                      className="enc-init-old"
                      cx={px(pin.old[0])}
                      cy={py(pin.old[1])}
                      r="4.2"
                    />
                    <path
                      className="enc-init-arrow"
                      d={arrow}
                      markerEnd={`url(#${arrowId})`}
                    />
                  </>
                )}
                <g
                  className={
                    'enc-init-pin ' +
                    ((pin.mark === 'Q' || pin.mark === 'rich') ? 'enc-init-query' : 'enc-init-doc')
                  }
                  transform={`translate(${px(pin.point[0])},${py(pin.point[1])})`}
                >
                  {(pin.mark === 'Q' || pin.mark === 'rich') ? (
                    <path d="M0 -5.2 L5.2 0 L0 5.2 L-5.2 0 Z" />
                  ) : (
                    <circle r="4.3" />
                  )}
                  <text
                    x={pin.point[0] > 0.65 ? -8 : 8}
                    y={crowded || (pin.old && pin.mark === 'rich') ? 14 : -5}
                    textAnchor={pin.point[0] > 0.65 ? 'end' : 'start'}
                  >
                    {pin.mark}
                  </text>
                </g>
              </g>
            )
          })}
        </svg>
      </div>

      <div className="enc-init-foot">
        <span>
          {t('Table source', '初值来源')}: <b>{t(...preset.short)}</b>
        </span>
        <span>
          {t('Hinge loss', '铰链损失')}:{' '}
          <b>
            {formatInitializationNumber(trace.before.loss)}
            {showingUpdated ? ` → ${formatInitializationNumber(trace.after.loss)}` : ''}
          </b>
        </span>
      </div>
      {step === 1 && <ScoreWork trace={trace} />}
      {step === 2 && <UpdateWork trace={trace} />}
    </figure>
  )
}
