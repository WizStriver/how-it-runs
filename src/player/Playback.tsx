import { useContext, useEffect, useState } from 'react'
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
  const [speed, setSpeed] = useState(1)
  const suspended = useContext(PlaybackSuspended)
  useEffect(() => {
    if (!playing) return
    if (suspended || index >= length - 1) {
      setPlaying(false)
      return
    }
    const timer = window.setTimeout(() => setIndex(index + 1), 2400 / speed)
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
  return { index, length, playing, speed, setSpeed, seek, toggle, suspended }
}

export type Player = ReturnType<typeof usePlayback>

export function Playback({ player }: { player: Player }) {
  const { t } = useLanguage()
  const { index, length, playing, speed, setSpeed, seek, toggle } = player
  return (
    <div className="playback">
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
          onClick={() => seek(index - 1)}
        >
          <Icon name="back" size={16} />
        </button>
        <button
          className="icon-button"
          type="button"
          title={t('Next step', '下一步')}
          aria-label={t('Next step', '下一步')}
          disabled={index === length - 1}
          onClick={() => seek(index + 1)}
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
