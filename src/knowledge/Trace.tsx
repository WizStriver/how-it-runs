import type { CSSProperties, ReactNode } from 'react'
import { ExperimentFigure } from '../lessons/attention-paper/ExperimentFigure'
import type { Visit } from '../lessons/attention-paper/notebook'
import type { Frame } from '../lessons/attention-paper/types'
export function Trace({
  frame,
  lang,
  visit,
  children,
}: {
  frame: Frame
  lang: 0 | 1
  visit: Visit
  children?: ReactNode
}) {
  const map = frame.heatmap
  return (
    <div className="paper-trace-content">
      <h3>{frame.title[lang]}</h3>
      <p>{frame.detail[lang]}</p>
      {children}
      <ExperimentFigure
        id={visit.id}
        choice={visit.choice}
        step={visit.frame}
      />
      {frame.dials && (
        <div className="paper-dials">
          {frame.dials.map((dial) => (
            <figure key={dial.label[0]}>
              <div className="paper-dial" aria-hidden="true">
                <i style={{ transform: 'rotate(' + -dial.radians + 'rad)' }} />
              </div>
              <figcaption>
                {dial.label[lang]}
                <br />
                {Number(dial.radians.toFixed(3))} rad
              </figcaption>
            </figure>
          ))}
        </div>
      )}
      {map && (
        <table className="paper-heat">
          <caption>{lang ? '各位置的权重' : 'Weights by position'}</caption>
          <thead>
            <tr>
              <td />
              {map.columns.map((col, i) => (
                <th key={i} scope="col">
                  {col[lang]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {map.cells.map((row, i) => (
              <tr key={i}>
                <th scope="row">{map.rows[i][lang]}</th>
                {row.map((v, j) => (
                  <td
                    key={j}
                    className={
                      v === null
                        ? 'masked'
                        : v >= 0.5
                          ? 'paper-strong-weight'
                          : ''
                    }
                    style={
                      v === null
                        ? undefined
                        : {
                            backgroundColor:
                              'rgba(170,238,136,' +
                              (0.08 + Math.min(1, Math.max(0, v)) * 0.68) +
                              ')',
                          }
                    }
                  >
                    {v === null
                      ? lang
                        ? '遮住'
                        : 'Hidden'
                      : Number(v.toFixed(2))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <dl className="paper-readings">
        {frame.rows.map((row, i) => (
          <div
            key={i}
            style={
              row.magnitude === undefined
                ? undefined
                : ({
                    '--share':
                      100 * Math.min(1, Math.max(0, row.magnitude)) + '%',
                  } as CSSProperties)
            }
          >
            <dt>{row.label[lang]}</dt>
            <dd>{lang === 1 ? row.valueZh ?? row.value : row.value}</dd>
            {row.magnitude !== undefined && (
              <span className="paper-meter" aria-hidden="true" />
            )}
          </div>
        ))}
      </dl>
    </div>
  )
}
