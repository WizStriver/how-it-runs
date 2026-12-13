import { useLayoutEffect, useRef, useState, type ReactElement, type RefObject } from 'react'
import { useLanguage } from '../i18n/Language'
import { catalogTopics, lessons, type RegisteredLesson } from '../lessons/registry'
import { Icon } from './Icon'
import './catalog.css'

interface Props {
  dialogRef: RefObject<HTMLDialogElement | null>
  open: boolean
  current?: RegisteredLesson
  onClose: () => void
}

function matchesLesson(lesson: RegisteredLesson, words: string[]) {
  const terms = Object.values(lesson.copy).flatMap((copy) => [
    copy.title, copy.topic, copy.category, copy.summary,
  ])
  if (lesson.series) terms.push(...Object.values(lesson.series.name))
  if (lesson.section) terms.push(...Object.values(lesson.section.name))
  const text = terms.join(' ').toLowerCase()
  return words.every((word) => text.includes(word))
}

function CatalogTopic({ topic, current, lessonLink }: {
  topic: typeof catalogTopics[number]
  current?: RegisteredLesson
  lessonLink: (lesson: RegisteredLesson, index: number) => ReactElement
}) {
  const { locale, t } = useLanguage()
  const count = (n: number) => t(n === 1 ? '1 lesson' : `${n} lessons`, `${n} 篇`)

  const heading = <>
    <span className="catalog-series-name">{topic.name[locale]}</span>
    <small>{count(topic.count)}</small>
    {topic.description && <span id={`catalog-description-${topic.id}`} className="catalog-series-description">{topic.description[locale]}</span>}
  </>
  const entries = topic.sections.map(({ section, lessons, startIndex }, sectionIndex) => {
    const links = <div className="catalog-lessons" key="lessons">
      {lessons.map((lesson, i) => lessonLink(lesson, startIndex + i))}
    </div>
    if (!section) return links
    const label = <>
      <span>{section.name[locale]}</span>
      <small>{count(lessons.length)}</small>
    </>
    if (topic.collapsibleSections) {
      const open = current?.series?.id === topic.id && current.section
        ? current.section.id === section.id
        : sectionIndex === 0
      return <details key={section.id} className="catalog-section" open={open}>
        <summary className="catalog-section-heading"><Icon name="chevron" size={13} />{label}</summary>
        {links}
      </details>
    }
    return <section key={section.id} className="catalog-section">
      <h4 className="catalog-section-heading">{label}</h4>
      {links}
    </section>
  })
  return <details data-series={topic.id} className="catalog-series">
    <summary className="catalog-topic-heading"
      aria-label={`${topic.name[locale]} ${count(topic.count)}`}
      aria-describedby={topic.description ? `catalog-description-${topic.id}` : undefined}><Icon name="chevron" size={16} />{heading}</summary>
    {entries}
  </details>
}

export function LessonCatalog({ dialogRef, open, current, onClose }: Props) {
  const { locale, t } = useLanguage()
  const [query, setQuery] = useState('')
  const [showSummaries, setShowSummaries] = useState(false)
  const resultsRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const words = query.trim().toLowerCase().split(/\s+/)
  const filtering = Boolean(words[0])
  const matches = filtering ? lessons.filter((item) => matchesLesson(item, words)) : []

  useLayoutEffect(() => {
    if (!open || !resultsRef.current) return
    const currentLink = resultsRef.current.querySelector<HTMLElement>('[aria-current="page"]')
    let group = currentLink?.closest('details')
    while (group) {
      group.open = true
      group = group.parentElement?.closest('details')
    }
    if (currentLink) currentLink.scrollIntoView({ block: 'nearest' })
    else resultsRef.current.scrollTop = 0
  }, [open, current?.id])

  function changeQuery(value: string) {
    setQuery(value)
    if (resultsRef.current) resultsRef.current.scrollTop = 0
  }

  function lessonLink(item: RegisteredLesson, index?: number) {
    const copy = item.copy[locale]
    const context = [item.series?.name[locale] ?? copy.category, item.section?.name[locale], copy.topic]
    return (
      <a key={item.id} className="catalog-item" href={'#' + item.id}
        aria-current={item.id === current?.id ? 'page' : undefined}
        onClick={() => dialogRef.current?.close()}>
        {index !== undefined && <span className="catalog-no">{String(index + 1).padStart(2, '0')}</span>}
        <span className="catalog-copy">
          {index === undefined && <small>{[...new Set(context.filter(Boolean))].join(' · ')}</small>}
          <strong>{copy.title}</strong>
          {showSummaries && <span>{copy.summary}</span>}
        </span>
        {item.id === current?.id
          ? <small className="catalog-current">{t('Current', '当前')}</small>
          : <Icon name="arrow" size={15} />}
      </a>
    )
  }

  return (
    <dialog ref={dialogRef} className="catalog" aria-labelledby="catalog-title"
      onClose={() => { setQuery(''); onClose() }}
      onClick={(e) => { if (e.target === dialogRef.current) dialogRef.current?.close() }}>
      <header className="catalog-head">
        <div className="catalog-heading">
          <h2 id="catalog-title">{t('Lesson catalog', '实验目录')}</h2>
          <button type="button" className="icon-button" aria-label={t('Close catalog', '关闭目录')}
            onClick={() => dialogRef.current?.close()}><Icon name="close" /></button>
        </div>
        <input ref={searchRef} type="search" value={query} aria-controls="catalog-results"
          aria-label={t('Search lessons', '搜索实验')}
          placeholder={t('Search by title or topic', '搜索标题或主题')}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
              e.preventDefault()
              dialogRef.current?.close()
            }
          }}
          onChange={(e) => changeQuery(e.target.value)} />
        <div className="catalog-tools">
          <span role="status">{filtering
            ? t(matches.length === 1 ? '1 match' : `${matches.length} matches`, `匹配 ${matches.length} 篇`)
            : t(`${lessons.length} lessons`, `共 ${lessons.length} 篇`)}</span>
          <label><input type="checkbox" checked={showSummaries}
            onChange={(e) => setShowSummaries(e.target.checked)} />{t('Show summaries', '显示简介')}</label>
        </div>
      </header>
      <div className="catalog-results" id="catalog-results" ref={resultsRef}>
        <div hidden={filtering}>
          {catalogTopics.map(topic => <CatalogTopic key={topic.id} topic={topic}
            current={current} lessonLink={lessonLink} />)}
        </div>
        {filtering && matches.map((item) => lessonLink(item))}
        {filtering && !matches.length && (
          <div className="catalog-empty">
            <p>{t('No lessons match this search.', '没有找到匹配的实验。')}</p>
            <button type="button" onClick={() => { changeQuery(''); searchRef.current?.focus() }}>
              {t('Clear search', '清除搜索')}
            </button>
          </div>
        )}
      </div>
    </dialog>
  )
}
