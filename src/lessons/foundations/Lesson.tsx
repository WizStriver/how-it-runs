import { Derivation } from './Derivation'
import { FirstGuess } from '../../ui/FirstGuess'
import { lessonLooks } from '../../content/language/firstLook'
import { useMemo } from 'react'
import { KnowledgeLinks } from '../../knowledge/KnowledgeLinks'
import { useLessonState } from '../../knowledge/useLessonState'
import { foundationQuestionSets } from './questions'
import { useLanguage } from '../../i18n/Language'
import { Playback, usePlayback } from '../../player/Playback'
import { ExperimentFigure } from '../nielsen/Figure'
import type { LessonInfo } from '../registry'
import { courseName, outline, routeFor } from './catalog'
import { basics } from './first'
import { historyLessons } from './history'
import { readingNotes } from './notes'
import { ReadingCheck } from './ReadingCheck'
import type { Experiment, Frame } from './types'
import '../nielsen/book.css'
import './foundations.css'

const experiments: Record<string, Experiment> = { ...basics, ...historyLessons }
type Cursor = { position: number; setPosition: (position: number) => void }
function InspectSequence({
  figure,
  trail, position, setPosition,
}: Cursor & {
  figure: Extract<Frame['figure'], { kind: 'lines' }>
  trail: NonNullable<Frame['trail']>
}) {
  const { t } = useLanguage()
  const selected = Math.min(position, trail.length - 1)
  return (
    <>
      <ExperimentFigure
        fig={{ ...figure, focus: selected, xTicks: figure.x }}
      />
      <fieldset className="fd-sequence">
        <legend>
          {t('Trace the memory one word at a time', '每读一个词，检查一次记忆')}
        </legend>
        <div className="fd-trail">
          {trail.map((item, i) => (
            <button
              key={i}
              aria-pressed={i === selected}
              onClick={() => setPosition(i)}
            >
              <small>{i === 0 ? t('Start', '起点') : item.label}</small>
              <b>{item.value}</b>
            </button>
          ))}
        </div>
      </fieldset>
    </>
  )
}

function Scene({ frame, position, setPosition }: { frame: Frame } & Cursor) {
  const { t } = useLanguage()
  const { figure, sampleView } = frame
  if (
    figure.kind === 'lines' &&
    frame.trail?.length === figure.x.length &&
    frame.trail.length > 0
  ) {
    return <InspectSequence figure={figure} trail={frame.trail} position={position} setPosition={setPosition} />
  }
  return (
    <>
      {sampleView && figure.kind === 'table' ? (
        <div className="fd-corpus">
          <h3>{sampleView.label}</h3>
          <div
            className="fd-prompt"
            aria-label={t('Prediction prompt', '等待补全的句子')}
          >
            {sampleView.prefix} <span>?</span>
          </div>
          {figure.rows.length > 0 ? (
            <ol>
              {figure.rows.map((row, i) => (
                <li key={i} aria-current={i === figure.highlight ? 'true' : undefined}>
                  <span>{i + 1}</span>
                  {row[0]} <b>{row[1]}</b>
                </li>
              ))}
            </ol>
          ) : (
            <p>{sampleView.empty}</p>
          )}
        </div>
      ) : (
        <ExperimentFigure fig={figure} />
      )}
      {frame.trail && (
        <ol className="fd-trail">
          {frame.trail.map((item, i) => (
            <li key={i}>
              <small>{item.label}</small>
              <b>{item.value}</b>
            </li>
          ))}
        </ol>
      )}
    </>
  )
}

export default function FoundationsLesson({ lesson }: { lesson: LessonInfo }) {
  const { locale, t } = useLanguage()
  const index = outline.findIndex((item) => routeFor(item.slug) === lesson.id)
  const { slug } = outline[index],
    experiment = experiments[slug]
  const [params, setParams] = useLessonState('parameters', () =>
    experiment.controls.map((k) => k.initial),
  )
  const [position, setPosition] = useLessonState('memory-position', 0)
  const [inspected, setInspected] = useLessonState<Record<number, number>>('inspected', {})
  const frames = useMemo(
    () => experiment.frames(params, t, inspected, position),
    [experiment, params, t, inspected, position],
  )
  const player = usePlayback(frames.length),
    frame = frames[player.index]
  const number = (i: number) => String(i + 1).padStart(2, '0')
  function change(i: number, v: number) {
    player.seek(player.index)
    if (i === 0) setInspected({})
    setParams((p) => p.map((old, j) => (j === i ? v : old)))
  }
  const questions = foundationQuestionSets[slug]
  const contextAt = (step: number) => ({step, params, memoryPosition: position})
  function locateConcept(id: string) {
    const match = questions.locate(id, frames.length, contextAt)
    if (match >= 0) player.seek(match)
  }
  const note = readingNotes[slug]
  return (
    <main className="nn-book fd-book">
      <aside className="nn-side fd-side">
        <h2>{courseName[locale]}</h2>
        <nav aria-label={t('Prerequisite lessons', '前置课目录')}>
          <ol>
            {outline.map((u, i) => (
              <li key={u.slug}>
                <a
                  href={'#' + routeFor(u.slug)}
                  aria-current={u.slug === slug ? 'page' : undefined}
                >
                  <span>{number(i)}</span>
                  {t(...u.short)}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </aside>
      <article className="nn-article">
        <div className="nn-topline">
          <span>{courseName[locale]}</span>
          <b>/</b>
          {number(index)} · {t(...outline[index].short)}
        </div>
        <label className="nn-jump">
          {t('Course contents', '课程目录')}
          <select
            value={slug}
            onChange={(e) => {
              window.location.hash = routeFor(e.target.value)
            }}
          >
            {outline.map((u, i) => (
              <option key={u.slug} value={u.slug}>
                {number(i)} · {t(...u.short)}
              </option>
            ))}
          </select>
        </label>
        <header className="nn-head">
          <h1>{lesson.title}</h1>
          <p>{lesson.summary}</p>
        </header>
        <FirstGuess item={lessonLooks[lesson.id]} />
        <div className="nn-work" data-experiment>
          <section
            className="nn-stage"
            aria-label={t('Interactive experiment', '交互实验')}
          >
            <div className="nn-stage-cap">
              <span>
                {t('Step', '步骤')} {number(player.index)} /{' '}
                {number(frames.length - 1)}
              </span>
              <strong>{frame.title}</strong>
            </div>
            <div className="nn-plot" key={player.index}>
              <Derivation slug={slug} params={params} step={player.index} position={position}
                active={inspected[player.index]}
                selectWord={index => change(0, index)}
                inspect={index => {
                  player.seek(player.index)
                  setInspected(previous => ({ ...previous, [player.index]: index }))
                }}
                pause={() => player.seek(player.index)} />
              <Scene frame={frame} position={position} setPosition={value => { player.seek(player.index); setPosition(value) }} />
            </div>
            <Playback player={player} />
          </section>
          <section className="nn-inspector">
            <h2>{t('Read this step', '读懂这一步')}</h2>
            <p data-step-cue>{frame.body}</p>
            <div className="nn-formula">{frame.formula}</div>
            {frame.detail && (
              <details className="fd-note"
                key={slug === 'translation' && player.index === 0 ? 'word-' + position : player.index}
                open={slug === 'translation' && player.index === 0}>
                <summary>{frame.detail.title}</summary>
                <p>{frame.detail.body}</p>
              </details>
            )}
            <fieldset>
              <legend>{t('Try a change', '动手改一项')}</legend>
              {experiment.controls.map((k, i) => (
                <label key={i} className="nn-knob">
                  <span>
                    {t(...k.label)}
                    {!k.options && <b>{params[i]}</b>}
                  </span>
                  {k.options ? (
                    <select
                      aria-label={t(...k.label)}
                      value={params[i]}
                      onChange={(e) => change(i, Number(e.target.value))}
                    >
                      {k.options.map((o, j) => (
                        <option key={j} value={k.min + j * k.step}>
                          {t(...o)}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="range"
                      aria-label={t(...k.label)}
                      min={k.min}
                      max={k.max}
                      step={k.step}
                      value={params[i]}
                      onChange={(e) => change(i, Number(e.target.value))}
                    />
                  )}
                </label>
              ))}
            </fieldset>
          </section>
        </div>
        <nav
          className="nn-steps"
          aria-label={t('Experiment steps', '实验步骤')}
        >
          {frames.map((f, i) => (
            <button
              key={i}
              aria-current={i === player.index ? 'step' : undefined}
              onClick={() => player.seek(i)}
            >
              <span>{number(i)}</span>
              {f.title}
            </button>
          ))}
        </nav>
        <KnowledgeLinks origin={lesson.id} questions={questions.at(contextAt(player.index))} locate={locateConcept} />
        <section className="nn-challenge">
          <h2>{t('Predict, then check', '先预测，再核对')}</h2>
          <p>{t(...experiment.challenge)}</p>
          <details>
            <summary>{t('Check your reasoning', '核对推理')}</summary>
            <p>{t(...experiment.answer)}</p>
          </details>
        </section>
        <details className="fd-note">
          <summary>
            {t('Reading notation', '读论文里的记号')} · {t(...note.term)}
          </summary>
          <p>{t(...note.text)}</p>
          {note.example && <p>{t(...note.example)}</p>}
          {note.source && (
            <p>
              <a href={note.source.url}>
                {t('Original research', '原始研究')} · {note.source.name} ↗
              </a>
            </p>
          )}
        </details>
        {index >= outline.length - 2 && <p className="fd-paper-path"><a href="#transformer-reading-path">{t('Compare Seq2Seq, Bahdanau and the Transformer on one sentence','用同一句话对照 Seq2Seq、Bahdanau 和 Transformer')} →</a></p>}
        {index === outline.length - 1 && <ReadingCheck />}
        <nav
          className="nn-pager"
          aria-label={t('Continue learning', '继续学习')}
        >
          {index > 0 && (
            <a href={'#' + routeFor(outline[index - 1].slug)}>
              <small>← {t('Previous lesson', '上一篇')}</small>
              {t(...outline[index - 1].short)}
            </a>
          )}
          {index < outline.length - 1 ? (
            <a href={'#' + routeFor(outline[index + 1].slug)}>
              <small>{t('Next lesson', '下一篇')} →</small>
              {t(...outline[index + 1].title)}
            </a>
          ) : (
            <a href="#transformer-tokens">
              <small>
                {t('Continue to the existing series', '进入 Transformer 系列')}{' '}
                →
              </small>
              {t('How does a sentence enter a model?', '一句话怎样进入模型？')}
            </a>
          )}
        </nav>
      </article>
    </main>
  )
}
