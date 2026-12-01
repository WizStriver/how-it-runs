import {
  Component,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { lessons } from './lessons/registry'
import { Icon } from './ui/Icon'
import './base.css'

const repository = 'https://github.com/WizStriver/how-it-runs'
function readLessonId() {
  return window.location.hash.slice(1) || lessons[0].id
}

class LessonBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="loading" role="alert">
        <h1>实验载入失败</h1>
        <p>检查网络连接后，可以重新载入本篇实验。</p>
        <button className="play" onClick={() => window.location.reload()}>
          重新载入
        </button>
      </main>
    )
  }
}

export function App() {
  const [id, setId] = useState(readLessonId)
  const catalog = useRef<HTMLDialogElement>(null)
  const lesson = lessons.find((item) => item.id === id)
  useEffect(() => {
    const change = () => setId(readLessonId())
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  useEffect(() => {
    document.title = (lesson?.title || '实验目录') + ' · 原理现场'
  }, [lesson])
  return (
    <>
      <a
        className="skip"
        href="#main-content"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main-content')?.focus()
        }}
      >
        跳到实验内容
      </a>
      <header className="topbar">
        <div className="top-inner">
          <a className="brand" href={'#' + lessons[0].id}>
            <img
              src={import.meta.env.BASE_URL + 'mark.svg'}
              alt=""
              width="38"
              height="38"
            />
            <span>
              原理现场<small>HOW IT RUNS</small>
            </span>
          </a>
          <nav aria-label="主导航">
            <button
              className="catalog-trigger"
              onClick={() => catalog.current?.showModal()}
            >
              <Icon name="grid" size={16} /> 实验目录
            </button>
            <a
              className="repo"
              href={repository}
              target="_blank"
              rel="noreferrer"
            >
              <Icon name="github" size={18} /> GitHub{' '}
              <Icon name="external" size={13} />
            </a>
          </nav>
        </div>
      </header>
      <div id="main-content" tabIndex={-1}>
        {lesson ? (
          <LessonBoundary key={lesson.id}>
            <Suspense
              fallback={
                <p className="loading" role="status">
                  正在载入实验…
                </p>
              }
            >
              <lesson.View lesson={lesson} />
            </Suspense>
          </LessonBoundary>
        ) : (
          <main className="loading">
            <h1>没有找到这个实验</h1>
            <button onClick={() => catalog.current?.showModal()}>
              查看实验目录
            </button>
          </main>
        )}
      </div>
      <dialog
        ref={catalog}
        className="catalog"
        aria-labelledby="catalog-title"
        onClick={(e) => {
          if (e.target === catalog.current) catalog.current?.close()
        }}
      >
        <div className="dialog-head">
          <h2 id="catalog-title">实验目录</h2>
          <button
            className="icon-button"
            aria-label="关闭目录"
            onClick={() => catalog.current?.close()}
          >
            <Icon name="close" />
          </button>
        </div>
        {lessons.map((item, i) => (
          <a
            className="catalog-item"
            key={item.id}
            href={'#' + item.id}
            onClick={() => catalog.current?.close()}
          >
            <span className="catalog-no">{String(i + 1).padStart(2, '0')}</span>
            <span>
              <small>
                {item.category} / {item.topic}
              </small>
              <strong>{item.title}</strong>
              <span>{item.summary}</span>
            </span>
            <Icon name="arrow" />
          </a>
        ))}
      </dialog>
    </>
  )
}
