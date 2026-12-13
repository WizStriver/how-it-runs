import { useEffect, useMemo, useState } from 'react'
import type { LessonInfo } from '../registry'
import { FirstGuess } from '../../ui/FirstGuess'
import { lessonLooks } from '../../content/nielsen/firstLook'
import { useLanguage } from '../../i18n/Language'
import { KnowledgeLinks } from '../../knowledge/KnowledgeLinks'
import { useLessonState } from '../../knowledge/useLessonState'
import { bookQuestionFrame, bookQuestions } from './knowledge'
import { Playback, usePlayback } from '../../player/Playback'
import { courseEntries, chapterNames, routeFor } from './catalog'
import { bookUnits } from './units'
import { Reading } from './Reading'
import { NumberStrip, XorCircuit } from './NumberStrip'
import { Calculation } from './Calculation'
import { ExperimentFigure } from './Figure'
import { DigitOutputCompare, DigitProbe } from './DigitProbe'
import { evaluateDigits, trainDigitsModel } from './digits'
import './book.css'

export default function Lesson({ lesson }: { lesson: LessonInfo }) {
  const { t, locale } = useLanguage()
  const index = bookUnits.findIndex((u) => routeFor(u.slug) === lesson.id)
  const unit = bookUnits[index]
  const [parameters, setParameters] = useLessonState<number[]>('parameters', () =>
    unit.controls.map((k) => k.initial),
  )
  const frames = useMemo(
    () => unit.frames(parameters, t),
    [parameters, t, unit],
  )
  const player = usePlayback(frames.length)
  const frame = frames[player.index]
  const sweepIndex = unit.controls.findIndex((k) => k.sweep)
  const sweepKnob = unit.controls[sweepIndex]
  const [sweepStep, setSweepStep] = useState<number | null>(null)
  const runningSweep =
    sweepStep === player.index && !player.playing && !player.suspended
  const digitModel = useMemo(
    () => (unit.slug === 'digits' ? trainDigitsModel(parameters[1]) : null),
    [parameters[1], unit.slug],
  )
  const digitRun = useMemo(
    () =>
      digitModel
        ? evaluateDigits(digitModel, parameters[0], parameters[2])
        : null,
    [digitModel, parameters[0], parameters[2]],
  )
  function setInput(i: number, value: number) {
    setSweepStep(null)
    setParameters((p) => p.map((v, j) => (j === i ? value : v)))
  }
  useEffect(() => {
    if (sweepStep === null) return
    if (
      !runningSweep ||
      !sweepKnob ||
      parameters[sweepIndex] >= sweepKnob.max
    ) {
      setSweepStep(null)
      return
    }
    const timer = window.setTimeout(() => {
      setParameters((p) =>
        p.map((v, j) =>
          j === sweepIndex ? Math.min(sweepKnob.max, v + sweepKnob.step) : v,
        ),
      )
    }, 400)
    return () => window.clearTimeout(timer)
  }, [parameters, runningSweep, sweepIndex, sweepKnob, sweepStep])
  function toggleSweep() {
    if (runningSweep) {
      setSweepStep(null)
      return
    }
    const step = sweepKnob.sweep!.frame
    player.seek(step)
    setInput(sweepIndex, sweepKnob.min)
    setSweepStep(step)
  }
  const chapterLabel = (chapter: number) =>
    chapter === 7
      ? t('Appendix', '附录')
      : t('Chapter ' + chapter, '第 ' + chapter + ' 章')
  const chapterExperiments = courseEntries.filter(
    (item) => item.chapter === unit.chapter,
  )
  const switchUnit = (slug: string) => {
    window.location.hash = routeFor(slug)
  }
  const suffix = locale === 'en' ? '' : '.zh-CN'
  const guide =
    'https://github.com/WizStriver/how-it-runs/blob/main/docs/lessons/nielsen'
  return (
    <main className="nn-book">
      <aside className="nn-side">
        <h2>{t('Neural Networks and Deep Learning', '神经网络与深度学习')}</h2>
        <p className="nn-byline">Michael Nielsen</p>
        <nav aria-label={t('Book contents', '全书目录')}>
          {chapterNames.map((name, i) => {
            const items = courseEntries.filter((item) => item.chapter === i + 1)
            return (
              <details key={i} open={unit.chapter === i + 1}>
                <summary>
                  <span>
                    {i === 6 ? t('A', '附') : String(i + 1).padStart(2, '0')}
                  </span>
                  {t(...name)}
                </summary>
                <ol>
                  {items.map((item) => (
                    <li key={item.slug}>
                      <a
                        href={'#' + routeFor(item.slug)}
                        aria-current={
                          item.slug === unit.slug ? 'page' : undefined
                        }
                      >
                        {t(...item.title)}
                      </a>
                    </li>
                  ))}
                </ol>
              </details>
            )
          })}
        </nav>
      </aside>
      <article className="nn-article">
        <div className="nn-topline">
          <span>
            {t('Neural Networks and Deep Learning', '神经网络与深度学习')}
          </span>
          <b>/</b>
          {chapterLabel(unit.chapter)}
        </div>
        <label className="nn-jump">
          {t('Book contents', '全书目录')}
          <select
            value={unit.slug}
            onChange={(e) => switchUnit(e.target.value)}
          >
            {chapterNames.map((name, i) => (
              <optgroup
                key={i}
                label={chapterLabel(i + 1) + ' · ' + t(...name)}
              >
                {courseEntries
                  .filter((u) => u.chapter === i + 1)
                  .map((u) => (
                    <option key={u.slug} value={u.slug}>
                      {t(...u.title)}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        <header className="nn-head">
          <h1>{t(...unit.title)}</h1>
          <p>{t(...unit.intro)}</p>
        </header>
        <FirstGuess item={lessonLooks[lesson.id]} />
        <div className="nn-work" data-experiment>
          <div className="nn-stage">
            <div className="nn-stage-cap">
              <span>
                {t('Experiment', '实验')}{' '}
                {unit.chapter === 7 ? 'A' : unit.chapter}.
                {chapterExperiments.findIndex((u) => u.slug === unit.slug) + 1}
              </span>
              <span>
                {String(player.index + 1).padStart(2, '0')} /{' '}
                {String(frames.length).padStart(2, '0')}
              </span>
            </div>
            <div className="nn-plot">
              {frame.strip && <NumberStrip panels={frame.strip} />}
              {unit.slug === 'neurons' && player.index === 3 && frame.figure.kind === 'table' &&
                <XorCircuit a={parameters[0]} b={parameters[1]} values={frame.figure.rows.map(r => Number(r[2]))} />}
              {digitRun && player.index === 0 ? (
                <DigitProbe
                  label={parameters[0]}
                  epochs={parameters[1]}
                  flip={parameters[2]}
                  result={digitRun}
                  onFlip={(next) => setInput(2, next)}
                />
              ) : digitRun && player.index === 2 ? (
                <>
                  <ExperimentFigure fig={frame.figure} />
                  <DigitOutputCompare
                    label={parameters[0]}
                    epochs={parameters[1]}
                    flip={parameters[2]}
                    cleanPixels={digitRun.cleanPixels}
                    pixels={digitRun.pixels}
                    cleanOutput={digitRun.cleanOutput}
                    output={digitRun.output}
                  />
                </>
              ) : (
                <ExperimentFigure fig={frame.figure} />
              )}
            </div>
            {frame.work && <Calculation
                key={'working-' + player.index}
                rows={frame.work}
                probe={frame.probe}
                onInspect={() => {
                  setSweepStep(null)
                  if (player.playing) player.seek(player.index)
                }}
              />}
            <Playback player={player} />
          </div>
          <section
            className="nn-inspector"
            aria-label={t('Step explanation', '步骤说明')}
          >
            <h2>{frame.title}</h2>
            <p data-step-cue>{frame.body}</p>
            <div className="nn-formula">{frame.formula}</div>
            <fieldset>
              <legend>{t('Change the inputs', '改变输入')}</legend>
              {unit.controls.map((k, i) => (
                <label className="nn-knob" key={i}>
                  <span>
                    {t(...k.label)}
                    {!k.options && <output>{parameters[i]}</output>}
                  </span>
                  {k.options ? (
                    <select
                      aria-label={t(...k.label)}
                      value={parameters[i]}
                      onChange={(e) => setInput(i, Number(e.target.value))}
                    >
                      {k.options.map((o, j) => (
                        <option key={j} value={k.min + j * k.step}>
                          {t(...o)}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      aria-label={t(...k.label)}
                      type="range"
                      min={k.min}
                      max={k.max}
                      step={k.step}
                      value={parameters[i]}
                      onChange={(e) => setInput(i, Number(e.target.value))}
                    />
                  )}
                </label>
              ))}
              {sweepKnob?.sweep && (
                <button
                  className="nn-sweep"
                  onClick={toggleSweep}
                  type="button"
                >
                  {runningSweep
                    ? t('Pause input animation', '暂停参数动画')
                    : t(...sweepKnob.sweep.label)}
                </button>
              )}
            </fieldset>
          </section>
        </div>
        <nav
          className="nn-steps"
          aria-label={t('Experiment steps', '实验步骤')}
        >
          {frames.map((s, i) => (
            <button
              key={i}
              onClick={() => player.seek(i)}
              aria-current={i === player.index ? 'step' : undefined}
            >
              <span>{String(i + 1).padStart(2, '0')}</span>
              {s.title}
            </button>
          ))}
        </nav>
        <KnowledgeLinks
          origin={lesson.id}
          questions={bookQuestions(lesson.id, parameters, frames, player.index)}
          locate={id => {
            const step = bookQuestionFrame(lesson.id, id, parameters, frames)
            if (step >= 0) player.seek(step)
          }}
        />
        <section className="nn-challenge">
          <h2>{t('Predict and check', '先预测，再验证')}</h2>
          <p>{t(...unit.challenge)}</p>
          <details>
            <summary>{t('Compare your reasoning', '核对推理')}</summary>
            <p>{t(...unit.answer)}</p>
          </details>
        </section>
        <Reading unit={unit} />
        <div className="nn-guides">
          <a href={guide + suffix + '.md'}>
            {t('Chapter guide', '逐章导读')} ↗
          </a>
          <a
            href={guide + '-practice' + suffix + '.md#chapter-' + unit.chapter}
          >
            {t('Exercises for this chapter', '本章练习索引')} ↗
          </a>
        </div>
        <nav
          className="nn-pager"
          aria-label={t('Adjacent experiments', '相邻实验')}
        >
          {index > 0 && (
            <a href={'#' + routeFor(bookUnits[index - 1].slug)}>
              <small>← {t('Previous experiment', '上一篇实验')}</small>
              {t(...bookUnits[index - 1].title)}
            </a>
          )}
          {(index === bookUnits.length - 1 || unit.slug === 'feedback') && (
            <a href="#transformer-reading-path"><small>{t('From this book to sequence models','从这本书进入序列模型')} →</small>{t('From Seq2Seq to the Transformer','从 Seq2Seq 读到 Transformer')}</a>
          )}
          {index + 1 < bookUnits.length && (
            <a href={'#' + routeFor(bookUnits[index + 1].slug)}>
              <small>{t('Next experiment', '下一篇实验')} →</small>
              {t(...bookUnits[index + 1].title)}
            </a>
          )}
        </nav>
      </article>
    </main>
  )
}
