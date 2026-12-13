import { useLanguage } from '../../i18n/Language'
import { fmt, type Panel } from './working'
import './numbers.css'

export function NumberStrip({ panels }: { panels: readonly Panel[] }) {
  return (
    <div className="nn-strip">
      {panels.map(({name,cells,active},i) => (
        <div key={i} style={{animationDelay: i*100+'ms'}}>
          {i > 0 && <span aria-hidden="true">→</span>}
          <table>
            <caption>{name}</caption>
            <tbody>{cells.map((row,r) => <tr key={r}>
              {row.map((value,c) => {
                const idx = r * row.length + c
                const chosen = active?.includes(idx) ?? false
                return (
                  <td key={c} data-sign={Math.sign(value)} data-picked={chosen} title={fmt(value)}>
                    <span key={String(value)+String(chosen)}>{fmt(value)}</span>
                  </td>
                )
              })}
            </tr>)}</tbody>
          </table>
        </div>
      ))}
    </div>
  )
}

export function XorCircuit({ a, b, values }: { a:number; b:number; values:number[] }) {
  const {t} = useLanguage()
  const labels = ['A','B','g','L','R','XOR']
  const bits = [a,b,...values]
  const xy = [[21,30],[21,112],[95,71],[169,30],[169,112],[254,71]]
  const links = [[0,2],[1,2],[0,3],[1,4],[2,3],[2,4],[3,5],[4,5]]
  return (
    <svg viewBox="0 0 281 143" className="nn-xor" role="img"
      aria-label={t('Four gates combine the switches', '四道与非门连接两个开关')}>
      {links.map(([a,b],i) => (
        <line key={i} x1={xy[a][0]} x2={xy[b][0]} y1={xy[a][1]} y2={xy[b][1]}
          className={bits[a] ? 'powered' : undefined} style={{animationDelay:b*70+'ms'}} />
      ))}
      {xy.map(([x,y],i) => <g key={i} transform={`translate(${x},${y})`}>
        <circle r={16} className={bits[i] ? 'powered' : undefined}/>
        <text y={4}>{bits[i]}</text>
        <text y={i===1||i===4 ? 29 : -20}>{labels[i]}</text>
      </g>)}
    </svg>
  )
}
