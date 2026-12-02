import {
  Component,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useLanguage } from './i18n/Language'
import {
  catalogGroups,
  lessons,
  type RegisteredLesson,
} from './lessons/registry'
import { Icon } from './ui/Icon'
import { PlaybackSuspended } from './player/PlaybackSuspended'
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
    return this.state.failed ? <LoadError /> : this.props.children
  }
}
function LoadError() {
  const { t } = useLanguage()
  return (
    <main className="loading" role="alert">
      <h1>{t('Could not load the lesson', '实验载入失败')}</h1>
      <p>
        {t(
          'Check your connection and reload this lesson.',
          '检查网络连接后，可以重新载入本篇实验。',
        )}
      </p>
      <button className="play" onClick={() => window.location.reload()}>
        {t('Reload lesson', '重新载入')}
      </button>
    </main>
  )
}

export function App() {
  const { locale, setLocale, t } = useLanguage()
  const [id, setId] = useState(readLessonId)
  const catalog = useRef<HTMLDialogElement>(null)
  const [catalogOpen, setCatalogOpen] = useState(false)
  function openCatalog() {
    catalog.current?.showModal()
    setCatalogOpen(true)
  }
  const lesson = lessons.find((item) => item.id === id)
  useEffect(() => {
    const change = () => {
      setId(readLessonId())
      document.getElementById('main-content')?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  useEffect(() => {
    document.title =
      (lesson?.copy[locale].title || t('Lesson catalog', '实验目录')) +
      ' · ' +
      t('How It Runs', '原理现场')
    document
      .querySelector('meta[name=description]')
      ?.setAttribute(
        'content',
        lesson?.copy[locale].summary ||
          t(
            'Interactive lessons on algorithms and computing systems.',
            '算法与计算机系统交互实验。',
          ),
      )
  }, [lesson, locale, t])
  function catalogLink(item: RegisteredLesson, i: number) {
    return (
      <a
        className="catalog-item"
        key={item.id}
        href={'#' + item.id}
        aria-current={item.id === id ? 'page' : undefined}
        onClick={() => catalog.current?.close()}
      >
        <span className="catalog-no">{String(i + 1).padStart(2, '0')}</span>
        <span>
          <small>
            {item.copy[locale].category} / {item.copy[locale].topic}
          </small>
          <strong>{item.copy[locale].title}</strong>
          <span>{item.copy[locale].summary}</span>
        </span>
        <Icon name="arrow" />
      </a>
    )
  }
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
        {t('Skip to lesson', '跳到实验内容')}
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
              {t('How It Runs', '原理现场')}
              {locale === 'zh-CN' && <small>HOW IT RUNS</small>}
            </span>
          </a>
          <nav aria-label={t('Main navigation', '主导航')}>
            <button
              className="language-switch"
              lang={locale === 'en' ? 'zh-CN' : 'en'}
              onClick={() => setLocale(locale === 'en' ? 'zh-CN' : 'en')}
            >
              {t('简体中文', 'English')}
            </button>
            <button
              className="catalog-trigger"
              aria-label={t('Lesson catalog', '实验目录')}
              onClick={openCatalog}
            >
              <Icon name="grid" size={16} />{' '}
              <span>{t('Catalog', '实验目录')}</span>
            </button>
            <a
              className="repo"
              aria-label="GitHub"
              href={repository}
              target="_blank"
              rel="noreferrer"
            >
              <Icon name="github" size={18} /> <span>GitHub</span>{' '}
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
                  {t('Loading lesson…', '正在载入实验…')}
                </p>
              }
            >
              <PlaybackSuspended.Provider value={catalogOpen}>
                <lesson.View lesson={{ id: lesson.id, ...lesson.copy[locale] }} />
              </PlaybackSuspended.Provider>
            </Suspense>
          </LessonBoundary>
        ) : (
          <main className="loading">
            <h1>{t('Lesson not found', '没有找到这个实验')}</h1>
            <button onClick={openCatalog}>
              {t('Browse lessons', '查看实验目录')}
            </button>
          </main>
        )}
      </div>
      <dialog
        ref={catalog}
        onClose={() => setCatalogOpen(false)}
        className="catalog"
        aria-labelledby="catalog-title"
        onClick={(e) => {
          if (e.target === catalog.current) catalog.current?.close()
        }}
      >
        <div className="dialog-head">
          <h2 id="catalog-title">{t('Lesson catalog', '实验目录')}</h2>
          <button
            className="icon-button"
            aria-label={t('Close catalog', '关闭目录')}
            onClick={() => catalog.current?.close()}
          >
            <Icon name="close" />
          </button>
        </div>
        {Array.from(catalogGroups, ([key, group], i) => {
          const series = group[0].series
          if (!series) return catalogLink(group[0], i)
          return (
            <details key={key} data-series={key} className="catalog-series">
              <summary>
                <strong>{series.name[locale]}</strong>
                <small>
                  {group.length} {t('lessons', '篇实验')}
                </small>
              </summary>
              {group.map(catalogLink)}
            </details>
          )
        })}
      </dialog>
    </>
  )
}
