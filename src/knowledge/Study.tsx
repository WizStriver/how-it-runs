import { reviewTarget } from './model'
import { ConceptPlayer } from './ConceptPlayer'
import { useCallback, useContext, useEffect, useRef } from 'react'
import { useLanguage } from '../i18n/Language'
import { usePlayback } from '../player/Playback'
import {
  CatalogSuspended,
  PlaybackSuspended,
} from '../player/PlaybackSuspended'
import {
  descend,
  takeEvidenceBack,
  type NodeIndex,
  type Trail,
  type Visit,
} from './trail'
import { Icon } from '../ui/Icon'
import { idsForTrail, useConcepts } from './useConcepts'
import { LoadStatus } from './LoadStatus'
import type { Pair } from './types'
import '../lessons/attention-paper/paper.css'
import './study.css'

type Props = {
  standalone?: boolean
  trail: Trail
  change: (trail: Trail, navigate?: boolean) => void
  finish?: (claim: Pair) => void
  leave?: () => void
}

export default function Study(props: Props) {
  const catalogOpen = useContext(CatalogSuspended)
  const { t } = useLanguage()
  const { nodes, ready, failed } = useConcepts(idsForTrail(props.trail))
  if (!ready) return <LoadStatus failed={failed}/>
  if (!nodes.has(props.trail.at(-1)!.id)) return <div role="alert">
    <p>{t('Concept not found', '未找到这个知识点')}</p>
    {props.trail.length > 1 && <button onClick={() => props.change(props.trail.slice(0, -1), true)}>{t('Return to your question', '回到上一个问题')}</button>}
    <a href="#knowledge-map">{t('Knowledge map', '知识图谱')}</a>
  </div>
  return (
    <PlaybackSuspended.Provider value={catalogOpen}>
      <Experiment {...props} concepts={nodes}/>
    </PlaybackSuspended.Provider>
  )
}
function Experiment({ trail, change, finish, leave, standalone, concepts }: Props & { concepts: NodeIndex }) {
  const { locale, t } = useLanguage()
  const l = locale === 'en' ? 0 : 1
  const current = trail.at(-1)!
  const node = concepts.get(current.id)!
  const run = node.run(current.choice)
  const experiment = useRef<HTMLDivElement>(null)
  const { frameCount, reviewIndex, reviewTitle } = reviewTarget(node, current.choice, run)
  const stage = useRef<HTMLHeadingElement>(null)
  const checkpoint = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const active = document.activeElement
    if (current.asked && (active === document.body || active?.classList.contains('knowledge-links'))) {
      stage.current?.focus({ preventScroll: true })
    }
  }, [current.id, current.asked])
  const update = useCallback(
    (patch: Partial<Visit>) =>
      change([...trail.slice(0, -1), { ...current, ...patch }]),
    [trail, current, change],
  )
  const seek = useCallback((frame: number) => update({ frame }), [update])
  const player = usePlayback(run.frames.length, 0, {
    index: current.frame,
    seek,
  })
  const solved = current.answer === run.correct
  const focus = (parent = false) =>
    requestAnimationFrame(() => (parent ? checkpoint : stage).current?.focus())
  function explore(id: string, ask: Pair, application?: Pair) {
    const edge = node.needs.find((e) => e.id === id && e.ask[0] === ask[0])
    if (!edge) return
    if (player.playing) player.seek(current.frame)
    change(
      descend(
        trail,
        id,
        ask,
        application ?? edge.apply?.(current.choice),
        edge.choiceFor?.(current.choice),
      ),
      true,
    )
    focus()
  }
  function review() {
    player.seek(reviewIndex, frameCount)
    requestAnimationFrame(() => {
      const step = experiment.current?.querySelector<HTMLButtonElement>('button[aria-current="step"]')
      const target = step ?? stage.current
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: 'start' })
    })
  }
  function back() {
    if (trail.length === 1) {
      leave?.()
      return
    }
    change(trail.slice(0, -1), true)
    focus()
  }
  const Heading = standalone ? 'h1' : 'h3'
  return (
    <div ref={experiment} className="knowledge-experiment">
      {trail.length > 1 && (
        <p className="knowledge-breadcrumb">
          <strong>{t('We started with', '最初的问题')}</strong>{' '}
          {trail[0].asked?.[l] ?? concepts.get(trail[0].id)?.title[l]}
        </p>
      )}
      {current.asked && (
        <p className="knowledge-carried">
          <Icon name="route" size={16} />
          <span>{current.asked[l]}</span>
          {(trail.length > 1 || leave) && <button type="button" onClick={back}>
            ← {t('Back one level', '返回上一层')}
          </button>}
        </p>
      )}
      <Heading className="knowledge-title" ref={stage} tabIndex={-1}>
        {node.title[l]}
      </Heading>
      <ConceptPlayer node={node} current={current} run={run} player={player} update={update} explore={explore}/>
      {!node.view?.questionsInScene && <>
          {!!node.needs.length && (
            <div className="paper-needs">
              <h4>{t('What needs another step?', '哪一步还想拆开看？')}</h4>
              <ul>
                {node.needs.map((edge) => (
                  <li key={edge.id + edge.ask[0]}>
                    <button onClick={() => explore(edge.id, edge.ask)}>
                      <Icon name="route" size={16} />
                      {edge.ask[l]} <span aria-hidden="true">→</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>}
      <section
        className="paper-check"
        aria-label={t('Concept prediction', '知识点验算')}
      >
        <h4 ref={checkpoint} tabIndex={-1}>
          {current.evidence.length
            ? t('Back to this question', '回到这一层的问题')
            : t('Test your prediction', '检验你的判断')}
        </h4>
        {current.evidence.filter(e => concepts.has(e.id)).map((e) => (
          <div className="paper-receipt" key={e.id + e.ask[0]}>
            <div>
              <strong>{e.ask[l]}</strong>
              <p>{concepts.get(e.id)!.run(e.choice).reason[l]}</p>
              <p>{e.application?.[l]}</p>
            </div>
          </div>
        ))}
        <p className="paper-prompt">{run.question[l]}</p>
        <div className="paper-answers">
          {run.answers.map((a, i) => (
            <button
              key={i}
              aria-pressed={i === current.answer}
              onClick={() => update({ answer: i })}
            >
              {a[l]}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          {current.answer !== null && (
            <p className={'paper-feedback' + (solved ? ' right' : '')}>
              {solved
                ? run.reason[l]
                : <>
                    {t('Try again. Follow the change in this step.', '再试一次，看看这一步里什么变了。')}{' '}
                    <button type="button" className="paper-review-step" onClick={review}>
                      {t('Revisit step ', '回看第 ')}{reviewIndex + 1}{t(' · ', ' 步 · ')}{reviewTitle[l]}
                    </button>
                  </>}
            </p>
          )}
        </div>
        {solved && (trail.length > 1 || finish) && (
          <button
            className="paper-action"
            onClick={() => {
              if (trail.length === 1) finish?.(run.reason)
              else {
                change(takeEvidenceBack(trail, concepts), true)
                focus(true)
              }
            }}
          >
            {t('Return with this result', '带着结果返回')} ↑
          </button>
        )}
      </section>
      {!!node.sources?.length && <footer className="paper-citations">
        <Icon name="book" size={15}/><span>{t('Read this calculation in context','对照原文')}</span>
        {node.sources.map(source => <a key={source.href} href={source.href} target="_blank" rel="noreferrer">{source.label[l]} ↗</a>)}
      </footer>}
      <div className="knowledge-actions">
        {(trail.length > 1 || leave) && (
          <button onClick={back}>
            ← {t('Return without an answer', '先返回，稍后再答')}
          </button>
        )}
        <a href={'#knowledge-map/concept/' + node.id}>
          {t('Where else is this used?', '这个知识点还用在哪里？')} →
        </a>
      </div>
    </div>
  )
}
