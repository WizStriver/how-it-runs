import {
  Component,
  Suspense,
  lazy,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useLanguage } from './i18n/Language'
import { lessons } from './lessons/registry'
import { LessonCatalog } from './ui/LessonCatalog'
import { Icon } from './ui/Icon'
import { ThemeToggle } from './ui/ThemeToggle'
import { lessonRoute, studyPath } from './knowledge/routes'
import { studyChanged } from './knowledge/studyHistory'
import { CatalogSuspended, PlaybackSuspended } from './player/PlaybackSuspended'
import './base.css'

const repository = 'https://github.com/WizStriver/how-it-runs'
const KnowledgeMap = lazy(() => import('./knowledge/Map'))
const Concept = lazy(() => import('./knowledge/Standalone'))
function readLessonId() { return lessonRoute(location.hash) }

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
  const [detour, setDetour] = useState(() => studyPath(location.hash).length > 0)
  const catalog = useRef<HTMLDialogElement>(null)
  const [catalogOpen, setCatalogOpen] = useState(false)
  function openCatalog() {
    catalog.current?.showModal()
    setCatalogOpen(true)
  }
  const lesson = lessons.find((item) => item.id === id)
  useEffect(() => {
    const change = () => {
      catalog.current?.close()
      setDetour(studyPath(location.hash).length > 0)
      const next = readLessonId()
      if (next === id) return
      setId(next)
      document.getElementById('main-content')?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', change)
    window.addEventListener(studyChanged, change)
    window.addEventListener('popstate', change)
    return () => {window.removeEventListener('hashchange', change); window.removeEventListener(studyChanged, change); window.removeEventListener('popstate', change)}
  }, [id])
  useEffect(() => {
    document.title =
      (lesson?.copy[locale].title || (id === 'knowledge-map' ? t('Knowledge map','知识图谱') : id === 'concept' ? t('Concept experiment','知识点实验') : t('Lesson catalog', '实验目录'))) +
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
  }, [lesson, id, locale, t])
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
            <ThemeToggle />
            <button
              className="language-switch"
              lang={locale === 'en' ? 'zh-CN' : 'en'}
              onClick={() => setLocale(locale === 'en' ? 'zh-CN' : 'en')}
            >
              {t('简体中文', 'English')}
            </button>
            <a className="map-trigger" aria-label={t('Knowledge map', '知识图谱')}
              href={lesson ? '#knowledge-map/lesson/'+lesson.id : '#knowledge-map'}>
              <Icon name="route" size={16}/><span>{t('Knowledge map', '知识图谱')}</span>
            </a>
            <button
              className="catalog-trigger"
              aria-haspopup="dialog"
              aria-label={t('Lesson catalog', '实验目录')}
              onClick={openCatalog}
            >
              <Icon name="grid" size={16} />{' '}
              <span>{t('Catalog', '目录')}</span>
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
        {lesson || id === 'knowledge-map' || id === 'concept' ? (
          <LessonBoundary key={id}>
            <Suspense
              fallback={
                <p className="loading" role="status">
                  {t('Loading lesson…', '正在载入实验…')}
                </p>
              }
            >
              <CatalogSuspended.Provider value={catalogOpen}>
              <PlaybackSuspended.Provider value={catalogOpen || (detour && !!lesson)}>
                {lesson ? <lesson.View lesson={{ id: lesson.id, ...lesson.copy[locale] }} /> : id === 'knowledge-map' ? <KnowledgeMap/> : <Concept/>}
              </PlaybackSuspended.Provider>
              </CatalogSuspended.Provider>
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
      <LessonCatalog
        dialogRef={catalog}
        current={lesson}
        open={catalogOpen}
        onClose={() => setCatalogOpen(false)}
      />
    </>
  )
}
