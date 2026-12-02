import { papers, sourcesByConcept } from '../lessons/reading/route'
import { useCallback, useContext, useRef } from 'react'
import { useLanguage } from '../i18n/Language'
import { Playback, usePlayback } from '../player/Playback'
import {
  CatalogSuspended,
  PlaybackSuspended,
} from '../player/PlaybackSuspended'
import {
  descend,
  takeEvidenceBack,
  type Trail,
  type Visit,
} from '../lessons/attention-paper/notebook'
import Journey from '../lessons/attention-paper/Journey'
import { Icon } from '../ui/Icon'
import { concepts } from './library'
import { EncoderFigure } from './EncoderFigure'
import { AttentionProbeControls } from './AttentionProbeControls'
import { Trace } from './Trace'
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
  return (
    <PlaybackSuspended.Provider value={catalogOpen}>
      <Experiment {...props} />
    </PlaybackSuspended.Provider>
  )
}
function Experiment({ trail, change, finish, leave, standalone }: Props) {
  const { locale, t } = useLanguage()
  const l = locale === 'en' ? 0 : 1
  const current = trail.at(-1)!
  const node = concepts.get(current.id)!
  const run = node.run(current.choice)
  const stage = useRef<HTMLHeadingElement>(null)
  const checkpoint = useRef<HTMLHeadingElement>(null)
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
    if (!edge || !concepts.has(id)) return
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
    <div className="knowledge-experiment">
      {trail.length > 1 && (
        <p className="knowledge-breadcrumb">
          {trail
            .slice(0, -1)
            .map((item) => concepts.get(item.id)!.title[l])
            .join(' › ')}
        </p>
      )}
      {current.asked && (
        <p className="knowledge-carried">
          <Icon name="route" size={16} />
          {current.asked[l]}
        </p>
      )}
      <Heading className="knowledge-title" ref={stage} tabIndex={-1}>
        {node.title[l]}
      </Heading>
      <p className="paper-intro">{node.intro[l]}</p>
      {node.id === 'translation' ? (
        <Journey
          progress={{
            choice: current.choice === 1 ? 1 : 0,
            frame: current.frame,
          }}
          onProgress={({ choice, frame }) =>
            update(
              choice === current.choice
                ? { frame }
                : { choice, frame, answer: null, evidence: [] },
            )
          }
          onExplore={explore}
        />
      ) : (
        <>
          {node.id === 'attention-mask-probe' ? (
            <AttentionProbeControls choice={current.choice} change={choice => {
              player.seek(current.frame)
              update({ choice, answer: null, evidence: [] })
            }} />
          ) : <label className="paper-control">
            {node.control[l]}{' '}
            <select
              value={current.choice}
              onChange={(e) => {
                const choice = Number(e.target.value)
                player.seek(0)
                update({ choice, frame: 0, answer: null, evidence: [] })
              }}
            >
              {node.options.map((o, i) => (
                <option key={i} value={i}>
                  {o[l]}
                </option>
              ))}
            </select>
          </label>}
          <div className="paper-trace">
            <div className="paper-film">
              {run.frames.map((f, i) => (
                <button
                  key={i}
                  aria-current={current.frame === i ? 'step' : undefined}
                  title={f.title[l]}
                  aria-label={f.title[l]}
                  onClick={() => player.seek(i)}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <Trace
              frame={run.frames[current.frame] ?? run.frames[0]}
              lang={l}
              visit={current}
            >
              {current.id === 'encoder-to-index' && (
                <EncoderFigure choice={current.choice} step={current.frame} />
              )}
            </Trace>
            <Playback player={player} />
          </div>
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
        </>
      )}
      <section
        className="paper-check"
        aria-label={t('Concept prediction', '知识点验算')}
      >
        <h4 ref={checkpoint} tabIndex={-1}>
          {current.evidence.length
            ? t('Back to this question', '回到这一层的问题')
            : t('Test your prediction', '检验你的判断')}
        </h4>
        {current.evidence.map((e) => (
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
                : t(
                    'Try again. Check which value changed in the experiment.',
                    '再试一次，看看实验里究竟哪个值发生了变化。',
                  )}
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
      {sourcesByConcept[node.id] && <footer className="paper-citations">
        <Icon name="book" size={15}/><span>{t('Read this calculation in context','对照原文')}</span>
        {sourcesByConcept[node.id].map(key => <a key={key} href={papers[key].href} target="_blank" rel="noreferrer">{papers[key].name} · {papers[key].section[l]} ↗</a>)}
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
