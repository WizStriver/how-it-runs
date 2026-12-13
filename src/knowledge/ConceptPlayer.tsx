import { useEffect, useReducer, useState, type ComponentType } from 'react'
import { useLanguage } from '../i18n/Language'
import { Playback, type Player } from '../player/Playback'
import type { Visit } from './trail'
import type { ConceptNode, Run } from './model'
import type { Explore, ViewLoader } from './view'
import { Trace } from './Trace'
import { LoadStatus } from './LoadStatus'
import { FirstGuess } from '../ui/FirstGuess'

const resolvedViews = new WeakMap<object, unknown>()

function ViewSlot<P extends object>({ load, props }: { load: ViewLoader<P>; props: P }) {
  const [, refreshView] = useReducer(n => n + 1, 0)
  const [failure, setFailure] = useState<ViewLoader<P> | null>(null)
  const View = resolvedViews.get(load) as ComponentType<P> | undefined
  useEffect(() => {
    if (View) return
    let active = true
    load().then(component => {
      resolvedViews.set(load, component)
      if (active) refreshView()
    }, () => { if (active) setFailure(() => load) })
    return () => { active = false }
  }, [load, View])
  if (View) return <View {...props}/>
  return <LoadStatus failed={failure === load}/>
}

type Props = {
  node: ConceptNode
  current: Visit
  run: Run
  player: Player
  update: (patch: Partial<Visit>) => void
  explore: Explore
}

/** Executable concepts may replace the scene, the parameter control, or only its illustration. */
export function ConceptPlayer({ node, current, run, player, update, explore }: Props) {
  const { locale } = useLanguage()
  const lang = locale === 'en' ? 0 : 1
  const view = node.view
  const progress = { choice: current.choice, frame: current.frame }
  const opening = <>
    {node.firstLook && <FirstGuess key={node.id} item={node.firstLook} />}
    <p className="paper-intro">{node.intro[lang]}</p>
  </>
  if (view?.scene) return <>
    {opening}
    <ViewSlot load={view.scene} props={{ progress, onExplore: explore,
      onProgress: next => update(next.choice === current.choice ? { frame: next.frame } :
        { ...next, evidence: [], answer: null }),
    }}/>
  </>
  function select(choice: number, frame: number) {
    player.seek(frame)
    update({ choice, frame, answer: null, evidence: [] })
  }
  return <>
    {opening}
    {view?.controls ? <ViewSlot load={view.controls} props={{ choice: current.choice, change: choice => select(choice, current.frame) }}/> :
      <label className="paper-control">{node.control[lang]}{' '}
        <select value={current.choice} onChange={e => select(Number(e.target.value), 0)}>
          {node.options.map((option, i) => <option key={i} value={i}>{option[lang]}</option>)}
        </select>
      </label>}
    <div className="paper-trace" data-experiment>
      <div className="paper-film">{run.frames.map((f, i) => <button key={i}
        aria-current={current.frame === i ? 'step' : undefined} title={f.title[lang]}
        aria-label={f.title[lang]} onClick={() => player.seek(i)}>{i + 1}</button>)}</div>
      <Trace frame={run.frames[current.frame] ?? run.frames[0]} lang={lang}>
        {view?.figure && <ViewSlot load={view.figure} props={{ choice: current.choice, step: current.frame, onExplore: explore }}/>}
      </Trace>
      <Playback player={player}/>
    </div>
  </>
}
