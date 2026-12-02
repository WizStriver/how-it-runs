import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { useLanguage } from '../../i18n/Language'
import { Playback, usePlayback } from '../../player/Playback'
import { Icon } from '../../ui/Icon'
import type { LessonInfo } from '../registry'
import { chapters, nodes, paperPdf, proceedings } from './course'
import Journey from './Journey'
import { ExperimentFigure } from './ExperimentFigure'
import { descend, opening, pathFor, takeEvidenceBack, trailFromPath, visit, type Trail, type Visit } from './notebook'
import type { Frame, Pair } from './types'
import './paper.css'

function readTrail(): Trail {
  const fromUrl = trailFromPath(location.hash, nodes)
  const saved = history.state?.paperReader
  if (saved?.version === 1 && saved.hash === location.hash && Array.isArray(saved.trail) &&
    saved.trail.length === fromUrl.length && fromUrl.every((page, i) => page.id === saved.trail[i]?.id)) {
    return saved.trail
  }
  return fromUrl
}

function Trace({ frame, lang, visit }: { frame: Frame; lang: 0 | 1; visit: Visit }) {
  const map = frame.heatmap
  return <div className="paper-trace-content">
    <h3>{frame.title[lang]}</h3>
    <p>{frame.detail[lang]}</p>
    <ExperimentFigure id={visit.id} choice={visit.choice} step={visit.frame}/>
    {frame.dials && <div className="paper-dials">{frame.dials.map(dial =>
      <figure key={dial.label[0]}><div className="paper-dial" aria-hidden="true">
        <i style={{ transform: 'rotate(' + -dial.radians + 'rad)' }} /></div>
        <figcaption>{dial.label[lang]}<br/>{Number(dial.radians.toFixed(3))} rad</figcaption></figure>)}</div>}
    {map && <table className="paper-heat"><caption>{lang ? '各位置的注意力权重' : 'Attention weights by position'}</caption>
      <thead><tr><td />{map.columns.map((col, i) => <th key={i} scope="col">{col[lang]}</th>)}</tr></thead>
      <tbody>{map.cells.map((row, i) => <tr key={i}><th scope="row">{map.rows[i][lang]}</th>{row.map((v, j) =>
        <td key={j} className={v === null ? 'masked' : v >= 0.5 ? 'paper-strong-weight' : ''} style={v === null ? undefined : { backgroundColor: 'rgba(170,238,136,' + (0.08 + Math.min(1,Math.max(0,v)) * 0.68) + ')' }}>
          {v === null ? (lang ? '遮住' : 'Hidden') : Number(v.toFixed(2))}
        </td>)}</tr>)}</tbody>
    </table>}
    <dl className="paper-readings">{frame.rows.map((row,i) => <div key={i} style={row.magnitude === undefined ? undefined : { '--share': (100 * Math.min(1,Math.max(0,row.magnitude))) + '%' } as CSSProperties}>
      <dt>{row.label[lang]}</dt><dd>{row.value}</dd>
      {row.magnitude !== undefined && <span className="paper-meter" aria-hidden="true" />}
    </div>)}</dl>
  </div>
}

export default function PaperLesson({ lesson }: { lesson: LessonInfo }) {
  const {locale, t} = useLanguage()
  const l = locale === 'en' ? 0 : 1
  const [trail, setTrail] = useState(readTrail)
  const live = useRef(trail)
  const stage = useRef<HTMLHeadingElement>(null)
  const check = useRef<HTMLHeadingElement>(null)
  const current = trail.at(-1)!
  const node = nodes.get(current.id)!
  const run = node.run(current.choice)
  const start = current.id === opening
  const rootIndex = chapters.findIndex(ch => ch.id === trail[0].id)
  const solved = current.answer === run.correct
  const next = chapters[rootIndex + 1]
  const position = useCallback((mutate: (old: Visit) => Visit) => {
    const old = live.current
    const updated = mutate(old.at(-1)!)
    if (updated === old.at(-1)) return
    const result = [...old.slice(0, -1), updated]
    history.replaceState({ ...history.state, paperReader: { version: 1, trail: result, hash: location.hash } }, '')
    live.current = result
    setTrail(result)
  }, [])
  const seek = useCallback((frame: number) => position(v => ({...v, frame})), [position])
  const player = usePlayback(run.frames.length, 0, {index: current.frame, seek})
  function go(result: Trail, focusCheck = false) {
    if (player.playing) player.seek(current.frame)
    const hash = pathFor(result)
    history.pushState({ ...history.state, paperReader: { version: 1, trail: result, hash } }, '', hash)
    live.current = result
    setTrail(result)
    requestAnimationFrame(() => {
      const heading = focusCheck ? check.current : stage.current
      heading?.focus({ preventScroll: true })
      heading?.scrollIntoView({ block: 'start' })
    })
  }
  function explore(id: string, ask: Pair, application?: Pair) {
    const edge = node.needs.find(need => need.id === id && need.ask[0] === ask[0])
    if (edge) go(descend(live.current, id, ask, application ?? edge.apply?.(current.choice), edge.choiceFor?.(current.choice)))
  }
  useEffect(() => {
    function restore() {
      if (!/^#transformer-paper(?:\/|$)/.test(location.hash)) return
      const restored = readTrail()
      live.current = restored
      setTrail(restored)
    }
    window.addEventListener('popstate', restore)
    window.addEventListener('hashchange', restore)
    return () => {
      window.removeEventListener('popstate', restore)
      window.removeEventListener('hashchange', restore)
    }
  }, [])
  const setJourney = useCallback(({choice, frame}: {choice: 0 | 1; frame: number}) => {
    position(v => {
      if (v.id !== opening || (v.choice === choice && v.frame === frame)) return v
      return v.choice === choice ? {...v, frame} : {...visit(v.id), choice, frame}
    })
  }, [position])
  return <main className="paper-layout">
    <aside className="paper-side">
      <a href="#transformer-architectures" className="paper-series">← {t('Transformer, step by step','从零理解 Transformer')}</a>
      <nav aria-label={t('Paper reading path','论文学习路线')}>
        {chapters.map((part,i) => <a key={part.id} href={pathFor([visit(part.id)])}
          aria-current={trail[0].id === part.id ? 'step' : undefined}
          onClick={e => {if (e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {e.preventDefault();go([visit(part.id)])}}}>
          <small>{String(i+1).padStart(2,'0')}</small>{part.name[l]}</a>)}
      </nav>
      <a className="paper-source" href={paperPdf} target="_blank" rel="noreferrer"><Icon name="book" size={15}/>{t('Read the paper','阅读原论文')} ↗</a>
    </aside>
    <article className="paper-main">
      <header className="paper-header">
        <p>{t('Transformer, step by step','从零理解 Transformer')} <span>/</span> {t('Paper companion','论文研读')}</p>
        <h1>{lesson.title}</h1>
        {start && <p className="paper-lead">{lesson.summary}</p>}
      </header>
      <section className="paper-work" aria-labelledby="paper-question">
        <div className="paper-location"><span>{node.section}</span>
          {trail.length > 1 && <span>{t('Prerequisite','前置问题')} · {trail.length-1}</span>}</div>
        {current.asked && <div className="paper-carried"><Icon name="route"/><div>
          <strong>{t('Question from','来自')} {nodes.get(trail.at(-2)!.id)!.title[l]}</strong>
          <p>{current.asked[l]}</p></div></div>}
        <h2 id="paper-question" ref={stage} tabIndex={-1}>{node.title[l]}</h2>
        <p className="paper-intro">{node.intro[l]}</p>
        {start ? <Journey progress={{choice: current.choice === 1 ? 1 : 0, frame: current.frame}} onProgress={setJourney} onExplore={explore}/> : <>
          <label className="paper-control">{node.control[l]}
            <select value={current.choice} onChange={e => {
              const choice = Number(e.target.value)
              player.seek(0)
              position(v => ({ ...v, choice, frame: 0, answer: null, evidence: [] }))
            }}>{node.options.map((opt,i) => <option key={i} value={i}>{opt[l]}</option>)}</select>
          </label>
          <div className="paper-trace">
            <div className="paper-film">{run.frames.map((frame,i) => <button key={i} aria-current={current.frame === i ? 'step' : undefined} aria-label={frame.title[l]} title={frame.title[l]} onClick={() => player.seek(i)}>{i+1}</button>)}</div>
            <Trace frame={run.frames[current.frame] ?? run.frames[0]} lang={l} visit={current}/>
            <Playback player={player}/>
          </div>
        </>}
        {!!node.needs.length && !start && <section className="paper-needs">
          <h3>{t('Which part needs unpacking?', '哪一步还想拆开看？')}</h3>
          <ul>{node.needs.map(need => <li key={need.id}><button onClick={() => explore(need.id, need.ask)}>
            <Icon name="route" size={16}/>{need.ask[l]} <span aria-hidden="true">→</span></button></li>)}</ul>
        </section>}
        <section className="paper-check" aria-labelledby="paper-check-title">
          <h3 id="paper-check-title" ref={check} tabIndex={-1}>{current.evidence.length ? t('Back to your question','回到刚才的问题') : t('Test your prediction','检验你的判断')}</h3>
          {current.evidence.map(item => {
            const child = nodes.get(item.id)!
            return <div className="paper-receipt" key={item.id + item.ask[0]}><Icon name="check" size={16}/><div>
              <strong>{item.ask[l]}</strong><p>{child.run(item.choice).reason[l]}</p>
              {item.application && <p>{item.application[l]}</p>}
            </div></div>
          })}
          <p className="paper-prompt">{run.question[l]}</p>
          <div className="paper-answers">{run.answers.map((answer,i) => <button key={i} aria-pressed={current.answer === i} onClick={() => position(v => ({...v,answer:i}))}>{answer[l]}</button>)}</div>
          <div aria-live="polite">{current.answer !== null && <p className={'paper-feedback ' + (solved ? 'right' : '')}>
            {solved ? run.reason[l] : t('Try again. Compare your choice with the numbers in the trace.', '再试一次。把所选答案和上面实际算出的数对照看看。')}</p>}</div>
          {trail.length > 1 && solved && <button className="paper-action" onClick={() => go(takeEvidenceBack(trail,nodes), true)}>↥ {t('Return with this result','带着结果回到上一个问题')}</button>}
          {trail.length === 1 && solved && next && <button className="paper-action" onClick={() => go([visit(next.id)])}>{next.name[l]} →</button>}
          {trail.length === 1 && solved && !next && <p className="paper-finish">{t('You can now compare the authors’ attention plots with your own intervention.', '现在可以把作者展示的注意力图和你亲手做的干预对照阅读。')} <a href={paperPdf}>{t('Open the appendix ↗','打开论文附录 ↗')}</a></p>}
        </section>
        {trail.length > 1 && <button className="paper-back" onClick={() => go(trail.slice(0,-1))}>← {t('Leave this question without a result','先返回，稍后再解答')}</button>}
      </section>
      <footer className="paper-citations"><Icon name="book" size={16}/><span>{t('Vaswani et al. · Source editions','Vaswani 等 · 论文版本')}</span><a href={paperPdf} target="_blank" rel="noreferrer">arXiv v7 ↗</a><a href={proceedings} target="_blank" rel="noreferrer">NeurIPS 2017 ↗</a></footer>
    </article>
  </main>
}

