import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLessonState } from '../knowledge/useLessonState'
import { Icon } from '../ui/Icon'
import { useLanguage } from '../i18n/Language'
import { PlaybackSuspended } from './PlaybackSuspended'
import './playback.css'

export function usePlayback(length: number, initial = 0, position?: { index: number; seek: (index: number) => void }) {
  const [localIndex, setLocalIndex] = useLessonState(position ? null : 'frame', initial)
  const index = Math.max(0, Math.min(length - 1, position?.index ?? localIndex))
  const setIndex = position?.seek ?? setLocalIndex
  const [playing, setPlaying] = useState(false)
  const pause = useCallback(() => setPlaying(false), [])
  const [speed, setSpeed] = useState(1)
  const suspended = useContext(PlaybackSuspended)
  useEffect(() => {
    if (!playing) return
    if (suspended || index >= length - 1) {
      setPlaying(false)
      return
    }
    const timer = window.setTimeout(() => setIndex(index + 1), 6000 / speed)
    return () => window.clearTimeout(timer)
  }, [playing, index, speed, length, suspended, setIndex])
  function seek(next: number, nextLength = length) {
    setPlaying(false)
    setIndex(Math.min(nextLength - 1, Math.max(0, next)))
  }
  function toggle() {
    if (!playing && index === length - 1) setIndex(0)
    setPlaying(!playing)
  }
  return { index, length, playing, speed, setSpeed, seek, toggle, suspended, pause }
}

export type Player = ReturnType<typeof usePlayback>

export function Playback({ player }: { player: Player }) {
  const { t } = useLanguage()
  const { index, length, playing, speed, setSpeed, seek, toggle, pause } = player

  const bar = useRef<HTMLDivElement>(null)
  const manual = useRef(false)
  function stepTo(next: number) {
    manual.current = true
    seek(next)
  }

  // A taller calculation can replace the old one above the visible controls.
  // Only follow deliberate steps. Never move the page during autoplay or scrubbing.
  useLayoutEffect(() => {
    if (!manual.current) return
    manual.current = false
    const frame = bar.current?.closest('[data-experiment]')
    const cue = frame?.querySelector<HTMLElement>('[data-step-cue]')
    if (!cue) return
    const { top, bottom } = cue.getBoundingClientRect()
    const margin = 16
    if (top < 0 || bottom > window.innerHeight) {
      const offset = top < 0 ? top - 72 :
        Math.min(top - margin, bottom - window.innerHeight + margin)
      window.scrollBy({ top: offset, behavior: 'instant' })
    }
  }, [index])

  // Inspecting a value must not race the next frame.
  useEffect(() => {
    if (!playing) return
    const controls = bar.current
    const scene = controls?.closest('[data-experiment]')
    const inspect = (event: Event) => {
      if (event.target instanceof Element && !controls?.contains(event.target) &&
          event.target.closest('button,summary,select,input,textarea,a,[tabindex]')) pause()
    }
    const onVisibility = () => { if (document.hidden) pause() }
    scene?.addEventListener('click', inspect, true)
    scene?.addEventListener('input', inspect, true)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      scene?.removeEventListener('click', inspect, true)
      scene?.removeEventListener('input', inspect, true)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [playing, pause])

  return (
    <div ref={bar} className="playback">
      <div className="transport">
        <button className="play" type="button" onClick={toggle}>
          <Icon name={playing ? 'pause' : 'play'} size={15} />
          {playing
            ? t('Pause', '暂停')
            : index === length - 1
              ? t('Replay', '重播')
              : t('Play', '播放')}
        </button>
        <button
          className="icon-button"
          type="button"
          title={t('Previous step', '上一步')}
          aria-label={t('Previous step', '上一步')}
          disabled={!index}
          onClick={() => stepTo(index - 1)}
        >
          <Icon name="back" size={16} />
        </button>
        <button
          className="icon-button"
          type="button"
          title={t('Next step', '下一步')}
          aria-label={t('Next step', '下一步')}
          disabled={index === length - 1}
          onClick={() => stepTo(index + 1)}
        >
          <Icon name="next" size={16} />
        </button>
      </div>
      <input
        className="range"
        aria-label={t('Playback position', '动画进度')}
        type="range"
        min={1}
        max={length}
        value={index + 1}
        onChange={(event) => seek(Number(event.target.value) - 1)}
      />
      <span className="counter">
        {String(index + 1).padStart(2, '0')} / {String(length).padStart(2, '0')}
      </span>
      <select
        className="speed"
        aria-label={t('Playback speed', '播放速度')}
        value={speed}
        onChange={(event) => setSpeed(Number(event.target.value))}
      >
        {[0.25, 0.5, 1, 1.5, 2].map((n) => (
          <option key={n} value={n}>
            {n}×
          </option>
        ))}
      </select>
      <button
        className="icon-button restart"
        type="button"
        title={t('Restart', '回到开头')}
        aria-label={t('Restart', '回到开头')}
        onClick={() => seek(0)}
      >
        <Icon name="restart" size={16} />
      </button>
    </div>
  )
}
