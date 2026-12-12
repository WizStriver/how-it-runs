import { useReaderLocation } from '../../knowledge/useReaderLocation'
import { LoadStatus } from '../../knowledge/LoadStatus'
import { idsForTrail, useConcepts } from '../../knowledge/useConcepts'
import { ConceptPlayer } from '../../knowledge/ConceptPlayer'
import { useCallback, useEffect, useRef, type RefObject } from 'react'
import { useLanguage } from '../../i18n/Language'
import { usePlayback } from '../../player/Playback'
import { Icon } from '../../ui/Icon'
import {
  courseName,
  paperReadings,
  transformerSections,
  transformerSeriesCount,
} from '../transformer/outline'
import { TransformerSeriesSelect } from '../transformer/SeriesNav'
import type { LessonInfo } from '../registry'
import { chapters, nodes as localNodes, paperPdf, proceedings } from './course'
import { descend, opening, pathFor, takeEvidenceBack, trailFromPath, visit, type NodeIndex, type Trail, type Visit } from './notebook'
import type { Pair } from './types'
import { steps as translationSteps } from './journey-scenes'
import './paper.css'

// Some experiments finish with context from the paper after the reader has
// already seen the comparison needed for the question.
const evidenceFrame: Record<string, number> = {
  'self-attention': 1,
  'causal-attention': 1,
  'cross-attention': 1,
  'weight-tying': 0,
  'attention-mask-probe': 4,
  complexity: 1,
  batching: 1,
  smoothing: 0,
  evidence: 0,
  parsing: 1,
  interpretation: 1,
  phase: 1,
}

function readRoute() {
  const hash = location.hash
  const ids = hash.slice(1).split('/').slice(1)
  const path = ids.length && localNodes.has(ids[0]) ? ids : [opening]
  const reader = history.state?.paperReader
  const saved: Trail | undefined = reader?.version === 1 && reader.hash === hash &&
    Array.isArray(reader.trail) && reader.trail.length === path.length &&
    path.every((id, i) => id === reader.trail[i].id) ? reader.trail : undefined
  return { hash, path, saved }
}

type FocusRequest = { hash: string; target: 'question' | 'checkpoint' | 'step' }
export default function PaperLesson({ lesson }: { lesson: LessonInfo }) {
  const [route, refresh] = useReaderLocation(readRoute)
  const focus = useRef<FocusRequest | null>(null)
  const { nodes, ready, failed } = useConcepts([...route.path, ...idsForTrail(route.saved)], localNodes)
  if (!ready) return <main className="loading"><LoadStatus failed={failed}/></main>
  const fromUrl = trailFromPath('#transformer-paper/' + route.path.join('/'), nodes)
  const trail = route.saved?.length === fromUrl.length ? route.saved : fromUrl
  return <PaperReader lesson={lesson} trail={trail} nodes={nodes} refresh={refresh} focus={focus}/>
}

function PaperReader({ lesson, trail, nodes, refresh, focus }: {
  lesson: LessonInfo; trail: Trail; nodes: NodeIndex; refresh: () => void; focus: RefObject<FocusRequest | null>
}) {
  const {locale, t} = useLanguage()
  const l = locale === 'en' ? 0 : 1
  const live = useRef(trail)
  live.current = trail
  const stage = useRef<HTMLHeadingElement>(null)
  const check = useRef<HTMLHeadingElement>(null)
  const work = useRef<HTMLElement>(null)
  const current = trail.at(-1)!
  const node = nodes.get(current.id)!
  const run = node.run(current.choice)
  const start = current.id === opening
  const rootIndex = chapters.findIndex(ch => ch.id === trail[0].id)
  const solved = current.answer === run.correct
  const frameCount = start ? translationSteps.length : run.frames.length
  const reviewIndex = current.id === 'architecture' && current.choice !== 2
    ? 1
    : evidenceFrame[current.id] ?? frameCount - 1
  const reviewTitle = start ? translationSteps[reviewIndex] : run.frames[reviewIndex].title
  const next = chapters[rootIndex + 1]
  const position = useCallback((mutate: (old: Visit) => Visit) => {
    const old = live.current
    const updated = mutate(old.at(-1)!)
    if (updated === old.at(-1)) return
    const result = [...old.slice(0, -1), updated]
    history.replaceState({ ...history.state, paperReader: { version: 1, trail: result, hash: location.hash } }, '')
    live.current = result
    refresh()
  }, [refresh])
  const seek = useCallback((frame: number) => position(v => ({...v, frame})), [position])
  const player = usePlayback(run.frames.length, 0, {index: current.frame, seek})
  function go(result: Trail, focusCheck = false) {
    if (player.playing) player.seek(current.frame)
    const hash = pathFor(result)
    history.pushState({ ...history.state, paperReader: { version: 1, trail: result, hash } }, '', hash)
    live.current = result
    focus.current = { hash, target: focusCheck ? 'checkpoint' : 'question' }
    refresh()
  }
  useEffect(() => {
    const request = focus.current
    if (!request || request.hash !== location.hash) return
    focus.current = null
    const step = request.target === 'step'
      ? work.current?.querySelector<HTMLButtonElement>('button[aria-current="step"]')
      : null
    const target = step ?? (request.target === 'checkpoint' ? check.current : stage.current)
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'start' })
  }, [trail, focus])
  function review() {
    focus.current = { hash: location.hash, target: 'step' }
    player.seek(reviewIndex, frameCount)
  }
  function explore(id: string, ask: Pair, application?: Pair) {
    const edge = node.needs.find(need => need.id === id && need.ask[0] === ask[0])
    if (edge) go(descend(live.current, id, ask, application ?? edge.apply?.(current.choice), edge.choiceFor?.(current.choice)))
  }
  return <main className="paper-layout">
    <aside className="paper-side">
      <div className="paper-series-nav">
        <a href="#transformer-tokens" className="paper-series"><Icon name="book" size={14}/>{courseName[locale]}</a>
        <TransformerSeriesSelect currentValue="paper" className="paper-series-select" />
      </div>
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
        <p className="tf-crumb">
          <Icon name="book" size={16}/>
          {courseName[locale]}
          <i/> {transformerSections.paper.name[locale]} ·{' '}
          {t(
            `Part ${transformerSeriesCount} of ${transformerSeriesCount}`,
            `第 ${transformerSeriesCount} 篇，共 ${transformerSeriesCount} 篇`,
          )}
        </p>
        <h1>{lesson.title}</h1>
        {start && <a className="paper-reading-link" href={'#' + paperReadings[0].id}>{t('Read Seq2Seq and Bahdanau before this paper','从 Seq2Seq 和 Bahdanau 追到这篇论文')} →</a>}
        {start && <p className="paper-lead">{lesson.summary}</p>}
      </header>
      <section className="paper-work" aria-labelledby="paper-question" ref={work}>
        <div className="paper-location"><span>{node.section}</span>
          {trail.length > 1 && <span>{t('Prerequisite','前置问题')} · {trail.length-1}</span>}</div>
        {current.asked && <div className="paper-carried"><Icon name="route"/><div>
          <strong>{t('Question from','来自')} {nodes.get(trail.at(-2)!.id)!.title[l]}</strong>
          <p>{current.asked[l]}</p></div></div>}
        <h2 id="paper-question" ref={stage} tabIndex={-1}>{node.title[l]}</h2>
        <p className="paper-intro">{node.intro[l]}</p>
        <ConceptPlayer node={node} current={current} run={run} player={player}
          update={patch => position(v => v.id === current.id ? {...v, ...patch} : v)} explore={explore}/>
        {!!node.needs.length && !node.view?.questionsInScene && <section className="paper-needs">
          <h3>{t('Which part needs unpacking?', '哪一步还想拆开看？')}</h3>
          <ul>{node.needs.map(need => <li key={need.id + need.ask[0]}><button onClick={() => explore(need.id, need.ask)}>
            <Icon name="route" size={16}/>{need.ask[l]} <span aria-hidden="true">→</span></button></li>)}</ul>
        </section>}
        <section className="paper-check" aria-labelledby="paper-check-title">
          <h3 id="paper-check-title" ref={check} tabIndex={-1}>{current.evidence.length ? t('Back to your question','回到刚才的问题') : t('Test your prediction','检验你的判断')}</h3>
          {current.evidence.map(item => {
            const child = nodes.get(item.id)
            if (!child) return null
            return <div className="paper-receipt" key={item.id + item.ask[0]}><Icon name="check" size={16}/><div>
              <strong>{item.ask[l]}</strong><p>{child.run(item.choice).reason[l]}</p>
              {item.application && <p>{item.application[l]}</p>}
            </div></div>
          })}
          <p className="paper-prompt">{run.question[l]}</p>
          <div className="paper-answers">{run.answers.map((answer,i) => <button key={i} aria-pressed={current.answer === i} onClick={() => position(v => ({...v,answer:i}))}>{answer[l]}</button>)}</div>
          <div aria-live="polite">{current.answer !== null && <p className={'paper-feedback ' + (solved ? 'right' : '')}>
            {solved ? run.reason[l] : <>
              {t('Try again. Check the step that gives you the clue.', '再试一次。回到这一步，找找判断所需的线索。')}{' '}
              <button type="button" className="paper-review-step" onClick={review}>
                {t('Revisit step ', '回看第 ')}{reviewIndex + 1}{t(' · ', ' 步 · ')}{reviewTitle[l]}
              </button>
            </>}</p>}</div>
          {trail.length > 1 && solved && <button className="paper-action" onClick={() => go(takeEvidenceBack(trail,nodes), true)}>↥ {t('Return with this result','带着结果回到上一个问题')}</button>}
          {trail.length === 1 && solved && next && <button className="paper-action" onClick={() => go([visit(next.id)])}>{next.name[l]} →</button>}
          {trail.length === 1 && solved && !next && <p className="paper-finish">{t('You can now compare the authors’ attention plots with your own intervention.', '现在可以把作者展示的注意力图和你亲手做的干预对照阅读。')} <a href={paperPdf}>{t('Open the appendix ↗','打开论文附录 ↗')}</a></p>}
        </section>
        {trail.length > 1 && <button className="paper-back" onClick={() => go(trail.slice(0,-1))}>← {t('Leave this question without a result','先返回，稍后再解答')}</button>}
      </section>
      <a className="paper-map-link" href={'#knowledge-map/concept/' + current.id}><Icon name="route" size={16}/>{t('See where this idea is used', '查看这个知识点还用在哪里')} →</a>
      <footer className="paper-citations"><Icon name="book" size={16}/><span>{t('Sources','参考来源')}</span>
        {node.sources?.map(source => <a key={source.href} href={source.href} target="_blank" rel="noreferrer">{source.label[l]} ↗</a>)}
        <a href={paperPdf} target="_blank" rel="noreferrer">arXiv v7 ↗</a><a href={proceedings} target="_blank" rel="noreferrer">NeurIPS 2017 ↗</a>
      </footer>
    </article>
  </main>
}

