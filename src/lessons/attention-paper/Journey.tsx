import { useCallback, useId, useState } from 'react'
import { useLanguage } from '../../i18n/Language'
import { Playback, usePlayback } from '../../player/Playback'
import type { Pair } from './types'
import type { Progress, Explore } from '../../knowledge/view'
import {
  sourcePhrases, traceJourney,
  type JourneyChoice, type JourneyProgress,
} from './journey-model'
import { describe, journeyQuestions, steps, pct, type Mark, type Scene } from './journey-scenes'
import './journey.css'

function SignalDiagram({ scene, focus }: { scene: Scene; focus?: number }) {
  const y = (i: number, n: number) => 100 * (i + 0.5) / n
  function column(label: string, marks: Mark[]) {
    return <div className="journey-column">
      <div className="journey-lane-title">{label}</div>
      <div className="journey-marks">{marks.map(mark => <div key={mark.name} className={'journey-mark' + (mark.dim ? ' is-masked' : '')}>
        <strong>{mark.name}</strong><span>{mark.value}</span>
      </div>)}</div>
    </div>
  }
  return <div className="journey-diagram">
    {column(scene.left, scene.inputs)}
    <div className="journey-wiring" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        {scene.wires.map(w => {
          const a = y(w.from, scene.inputs.length), b = y(w.to, scene.outputs.length)
          const path = `M 0 ${a} C 48 ${a}, 52 ${b}, 100 ${b}`
          return <g key={w.from + '-' + w.to} opacity={focus === undefined || focus === w.to ? 1 : .15} className={w.blocked ? 'is-blocked' : undefined}>
            <path className="journey-line" d={path} strokeWidth={1 + 5 * w.weight} />
            {!w.blocked && <path className="journey-pulse" d={path} pathLength="100" />}
          </g>
        })}
      </svg>
    </div>
    {column(scene.right, scene.outputs)}
  </div>
}

function SceneView({ scene, pause, index }: { scene: Scene; index: number; pause: () => void }) {
  const { t } = useLanguage()
  const [memory, selectMemory] = useState<number>()
  const [oneLine, setOneLine] = useState(false)
  const [cursor, setCursor] = useState(0)
  const calculation = (memory === 1 && scene.secondMemory) || scene.calculation
  const at = Math.min(cursor, (calculation?.length ?? 1) - 1)
  return <div className="journey-scene">
    <h4>{scene.title}</h4>
    <SignalDiagram scene={scene} focus={memory} />
    <p data-step-cue>{scene.detail}</p>
    {calculation && <section className="journey-weights" onClick={pause}>
      <div className="journey-reveal">
        <strong>{t('Follow the numbers', '跟着算一遍')}</strong>
        <button type="button" aria-pressed={oneLine} onClick={() => {setCursor(0);setOneLine(!oneLine)}}>
          {oneLine ? t('Show all lines', '查看全部') : t('One line at a time', '逐行跟算')}
        </button>
      </div>
      {scene.secondMemory && <div className="journey-reveal">
        {scene.outputs.map(({name,value},i)=><button key={name} type="button" aria-pressed={i===(memory ?? 0)}
          onClick={()=>selectMemory(i)}>{name} {value}</button>)}
      </div>}
      <ol>{calculation.map((line,i) => <li key={i} hidden={oneLine && i > at}
        aria-current={oneLine && i===at ? 'true' : undefined}>{line}</li>)}</ol>
      {oneLine && <div className="journey-reveal">
        <span aria-live="polite">{at+1} / {calculation.length}</span>
        <button type="button" disabled={at===0} onClick={()=>setCursor(at-1)}>{t('Back one line','退一行')}</button>
        <button type="button" disabled={at===calculation.length-1} onClick={()=>setCursor(at+1)}>{t('Next calculation','接着算')}</button>
      </div>}
    </section>}
    {index > 0 && index < 5 ? <details className="journey-weights" onToggle={event => {
      if (event.currentTarget.open) pause()
    }}>
      <summary>{t('Inspect each connection', '查看每条连线的数值')}</summary>
      <ul>{scene.wires.map(wire => <li key={wire.from + '-' + wire.to}>
        <span>{scene.inputs[wire.from].name} → {scene.outputs[wire.to].name}</span>
        <b>{pct(wire.weight)}</b>
      </li>)}</ul>
    </details> : null}
  </div>
}

interface Props {
  progress?: JourneyProgress
  onProgress?(progress: JourneyProgress): void
  onExplore(id: string, ask: Pair, application: Pair): void
}

export function Journey({ onExplore, progress, onProgress }: Props) {
  const { t } = useLanguage()
  const [local, setLocal] = useState<JourneyProgress>(progress ?? { choice: 0, frame: 0 })
  const controlled = progress !== undefined && onProgress !== undefined
  const { choice, frame } = controlled ? progress : local
  const save = useCallback((next: JourneyProgress) => {
    if (!controlled) setLocal(next)
    onProgress?.(next)
  }, [controlled, onProgress])
  const seek = useCallback((next: number) => save({ choice, frame: next }), [choice, save])
  const player = usePlayback(steps.length, 0, { index: frame, seek })
  const run = traceJourney(choice)
  const scene = describe(run, t)[player.index]
  const question = journeyQuestions[player.index]
  const heading = useId()
  return <section className="paper-journey" data-experiment aria-labelledby={heading}>
    <div className="journey-head">
      <h3 id={heading}>{t('Change just the color', '只换颜色，看看哪一步跟着变')}</h3>
      <p>{t('Try both inputs at step 3, then at step 4. This tiny example uses hand-picked numbers, one set of connections and just two choices, rouge (red) and bleue (blue).', '在第 3 步切换红、蓝两种输入，再到第 4 步切换一次。这个小模型只用一组连线，数字由我们手填，答案只选 rouge（红）或 bleue（蓝）。')}</p>
      <div className="journey-switch" role="group" aria-label={t('English source phrase', '英文源句')}>
        <span>{t('English input', '英文输入')}</span>
        {sourcePhrases.map((phrase, i) => <button key={phrase} type="button" aria-pressed={i === choice} onClick={() => { player.seek(player.index); save({ choice: i as JourneyChoice, frame }) }}>{phrase}</button>)}
      </div>
    </div>
    <div className="journey-board">
      <div className="journey-track" role="group" aria-label={t('Translation steps', '翻译步骤')}>
        {steps.map((pair, i) => <button key={pair[0]} type="button" aria-current={i === player.index ? 'step' : undefined} onClick={() => player.seek(i)}>
          <span className="journey-number">{i + 1}</span>{t(...pair)}
        </button>)}
      </div>
      <SceneView key={player.index} scene={scene} index={player.index}
        pause={() => {if (player.playing) player.seek(player.index)}}/>
    </div>
    <Playback player={player} />
    <button className="journey-ask" type="button" onClick={() => {
      player.seek(player.index)
      onExplore(question.id, question.ask, scene.application)
    }}><span aria-hidden="true">↳</span>{t(...question.ask)}</button>
  </section>
}

export function JourneyScene({ progress, onProgress, onExplore }: {
  progress: Progress; onProgress: (next: Progress) => void; onExplore: Explore
}) {
  return <Journey progress={{ frame: progress.frame, choice: progress.choice === 1 ? 1 : 0 }} onProgress={onProgress} onExplore={onExplore}/>
}

export default Journey
