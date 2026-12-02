// @Author: XieBaoBin

import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import { useLanguage } from '../i18n/Language'
import { Icon } from '../ui/Icon'
import { graphEntries } from './metadata'
import {
  buildGraph,
  firstMapEntry,
  makeSearchIndex,
  mapHref,
  mapSelection,
  RELATED_KINDS,
  relatedKindLabel,
  searchGraphPage,
  studyHref,
  type GraphEntry,
  type Neighbor,
  type RelatedDirection,
  type RelatedKind,
  type RelatedNeighbor,
  type SearchRecord,
} from './graph'
import './map.css'

const defaultGraph = buildGraph(graphEntries)
const defaultSearchIndex = makeSearchIndex(graphEntries)
const pageSize = 12
const initialBranchSize = 3
const initialRelatedSize = 4

function FindEntry({
  activeId,
  choose,
  searchIndex,
}: {
  activeId: string
  choose: () => void
  searchIndex: readonly SearchRecord[]
}) {
  const { locale, t } = useLanguage()
  const lang = locale === 'en' ? 0 : 1
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<'all' | 'concept' | 'lesson'>('all')
  const [limit, setLimit] = useState(pageSize)
  const deferredQuery = useDeferredValue(query)
  const search = useRef<HTMLInputElement>(null)
  const hitsList = useRef<HTMLUListElement>(null)
  const page = useMemo(
    () => searchGraphPage(searchIndex, deferredQuery, { kind, limit }),
    [searchIndex, deferredQuery, kind, limit],
  )
  function close(focusInput = false) {
    setOpen(false)
    setQuery('')
    setKind('all')
    setLimit(pageSize)
    if (focusInput) search.current?.focus()
  }
  function searchFor(value: string) {
    setQuery(value)
    setOpen(true)
    setLimit(pageSize)
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    setOpen(true)
  }
  function focusHit(index: number) {
    const links = hitsList.current?.querySelectorAll<HTMLAnchorElement>('a')
    if (!links || !links.length) return
    const clamped = Math.max(0, Math.min(links.length - 1, index))
    links[clamped].focus()
  }
  function handleInputKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape' && open) {
      e.preventDefault()
      close(true)
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (!open) setOpen(true)
      requestAnimationFrame(() => focusHit(0))
    }
  }
  function handleHitListKeyDown(e: KeyboardEvent<HTMLUListElement>) {
    if (e.key === 'Escape') {
      e.preventDefault()
      close(true)
      return
    }
    const links = Array.from(hitsList.current?.querySelectorAll<HTMLAnchorElement>('a') ?? [])
    if (!links.length) return
    const currentIdx = links.indexOf(document.activeElement as HTMLAnchorElement)
    if (currentIdx === -1) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      focusHit(currentIdx + 1)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (currentIdx === 0) search.current?.focus()
      else focusHit(currentIdx - 1)
    } else if (e.key === 'Home') {
      e.preventDefault()
      focusHit(0)
    } else if (e.key === 'End') {
      e.preventDefault()
      focusHit(links.length - 1)
    }
  }
  return (
    <section
      className="atlas-discovery"
      aria-label={t('Find a map entry', '查找图谱节点')}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.preventDefault()
          close(true)
        }
      }}
    >
      <form role="search" className="atlas-searchbar" onSubmit={submit}>
        <label className="atlas-query">
          <span className="atlas-loupe" aria-hidden="true" />
          <input
            ref={search}
            type="search"
            value={query}
            aria-controls="atlas-search-results"
            aria-label={t('Search the knowledge map', '搜索知识图谱')}
            placeholder={t('Find a concept, lesson or question…', '搜索知识点、实验或问题…')}
            onChange={(e) => searchFor(e.target.value)}
            onKeyDown={handleInputKeyDown}
          />
        </label>
        <button
          type="button"
          className="atlas-browse"
          aria-expanded={open}
          aria-controls="atlas-search-results"
          onClick={() => {
            if (open) close()
            else {
              setOpen(true)
              search.current?.focus()
            }
          }}
        >
          <Icon name={open ? 'close' : 'grid'} size={15} />
          {open ? t('Close results', '收起结果') : t('Browse all', '浏览全部')}
        </button>
      </form>
      {open && (
        <div id="atlas-search-results" className="atlas-results">
          <div className="atlas-filter-row">
            <label>
              {t('Show', '显示')}
              <select
                value={kind}
                onChange={(e) => {
                  setKind(e.target.value as 'all' | 'concept' | 'lesson')
                  setLimit(pageSize)
                }}
              >
                <option value="all">{t('Lessons and concepts', '实验与知识点')}</option>
                <option value="concept">{t('Concepts', '知识点')}</option>
                <option value="lesson">{t('Lessons', '实验')}</option>
              </select>
            </label>
            <span role="status">
              {page.hasMore
                ? t(
                    `Showing ${page.items.length} of ${page.total} results`,
                    `已显示 ${page.items.length} / ${page.total} 项`,
                  )
                : t(`${page.total} results`, `共 ${page.total} 项`)}
            </span>
          </div>
          {page.items.length ? (
            <>
              <ul ref={hitsList} className="atlas-hits" onKeyDown={handleHitListKeyDown}>
                {page.items.map((entry) => (
                  <li key={entry.id}>
                    <a
                      href={mapHref(entry.id)}
                      aria-current={activeId === entry.id ? 'location' : undefined}
                      onClick={(e) => {
                        if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
                          close()
                          choose()
                        }
                      }}
                    >
                      <small>{entry.group[lang]}</small>
                      <strong>{entry.title[lang]}</strong>
                    </a>
                  </li>
                ))}
              </ul>
              {page.hasMore && (
                <button type="button" className="atlas-more" onClick={() => setLimit(limit + pageSize)}>
                  {t('Show more results', '查看更多结果')} <Icon name="down" size={14} />
                </button>
              )}
            </>
          ) : (
            <p className="atlas-unmatched">
              {t(
                'No matches. Try a shorter term in English or Chinese.',
                '没有找到匹配项。可以尝试更短的中英文关键词。',
              )}
            </p>
          )}
        </div>
      )}
    </section>
  )
}

function Branch({
  center,
  neighbors,
  incoming,
}: {
  center: GraphEntry
  neighbors: Neighbor[]
  incoming?: boolean
}) {
  const { locale, t } = useLanguage()
  const lang = locale === 'en' ? 0 : 1
  const [visibleCount, setVisibleCount] = useState(initialBranchSize)
  if (!neighbors.length) return null
  const hasDependency = neighbors.some((n) => n.relation === 'prerequisite')
  const hasTopic = neighbors.some((n) => n.relation === 'topic')
  let heading = incoming ? t('Where it is used', '用到它的地方') : t('What it builds on', '它依赖什么')
  if (hasTopic && !hasDependency) heading = incoming ? t('Part of', '所属课程') : t('Topics inside', '包含的主题')
  if (hasTopic && hasDependency) {
    heading = incoming ? t('Applications and courses', '应用与所属课程') : t('Foundations and topics', '前置知识与主题')
  }
  const shown = neighbors.slice(0, visibleCount)
  const remaining = Math.max(0, neighbors.length - shown.length)
  const nextStep = Math.min(pageSize, remaining)
  const expanded = shown.length > initialBranchSize
  return (
    <section
      className={'atlas-branch ' + (incoming ? 'atlas-incoming' : 'atlas-outgoing')}
      aria-label={heading}
    >
      <h3>
        <span className="atlas-branch-symbol" aria-hidden="true">
          {incoming ? '↗' : '↙'}
        </span>
        {heading}
        <small>{neighbors.length}</small>
      </h3>
      <ul>
        {shown.map(({ entry, questions, relation }) => {
          const from = incoming ? entry : center
          const to = incoming ? center : entry
          const study = studyHref(from, to, relation, questions.length)
          return (
            <li className={study ? 'has-study' : undefined} key={entry.id + relation}>
              <a href={mapHref(entry.id)} className="atlas-connection">
                <small>
                  {entry.group[lang]}
                  {hasTopic && hasDependency && (
                    <> · {relation === 'topic' ? t('Topic', '主题') : t('Dependency', '依赖')}</>
                  )}
                </small>
                <strong>{entry.title[lang]}</strong>
                <span className="atlas-edge-questions">
                  {questions.map((q) => (
                    <span key={q[0]}>{q[lang]}</span>
                  ))}
                </span>
              </a>
              {study && (
                <a
                  href={study}
                  className="atlas-study"
                  aria-label={t('Investigate this question: ', '带着这个问题做实验：') + questions[0][lang]}
                >
                  <Icon name="lab" size={14} />
                  {t('Investigate this question', '带着这题做实验')} →
                </a>
              )}
            </li>
          )
        })}
      </ul>
      {neighbors.length > initialBranchSize && (
        <div className="atlas-branch-actions">
          {remaining > 0 && (
            <button
              type="button"
              className="atlas-more"
              aria-expanded={expanded}
              onClick={() => setVisibleCount((v) => Math.min(neighbors.length, v + pageSize))}
            >
              {remaining > pageSize
                ? t(`Show ${nextStep} more (${remaining} left)`, `再看 ${nextStep} 个（剩余 ${remaining} 个）`)
                : t(`Show ${remaining} more`, `再看 ${remaining} 个`)}
              <Icon name="down" size={14} />
            </button>
          )}
          {expanded && (
            <button
              type="button"
              className="atlas-more atlas-collapse"
              aria-expanded={true}
              onClick={() => setVisibleCount(initialBranchSize)}
            >
              {t('Show fewer connections', '收起更多连接')}
            </button>
          )}
        </div>
      )}
    </section>
  )
}

function directionArrow(direction: RelatedDirection, t: (en: string, zh: string) => string) {
  if (direction === 'mutual') return { symbol: '↔', label: t('Mutual relation', '双向关联') }
  if (direction === 'outgoing') return { symbol: '→', label: t('Leads to', '延伸指向') }
  return { symbol: '←', label: t('Referenced from', '源自关联') }
}

function RelatedBranch({ related }: { related: RelatedNeighbor[] }) {
  const { locale, t } = useLanguage()
  const lang = locale === 'en' ? 0 : 1
  const [kindFilter, setKindFilter] = useState<'all' | RelatedKind>('all')
  const [visibleCount, setVisibleCount] = useState(initialRelatedSize)

  const presentKinds = useMemo(
    () => RELATED_KINDS.filter((kind) => related.some((item) => item.kind === kind)),
    [related],
  )
  const filtered = useMemo(
    () => (kindFilter === 'all' ? related : related.filter((item) => item.kind === kindFilter)),
    [related, kindFilter],
  )

  if (!related.length) return null

  const heading = t('Related explorations', '相关对照与延伸')
  const shown = filtered.slice(0, visibleCount)
  const remaining = Math.max(0, filtered.length - shown.length)
  const nextStep = Math.min(pageSize, remaining)
  const expanded = shown.length > initialRelatedSize

  return (
    <section className="atlas-related" aria-label={heading}>
      <div className="atlas-related-head">
        <div>
          <h3>
            <span className="atlas-branch-symbol" aria-hidden="true">
              ↔
            </span>
            {heading}
            <small>{related.length}</small>
          </h3>
          <p className="atlas-related-note">
            {t(
              'Optional comparisons and side paths — not prerequisites or forced quizzes.',
              '可选对照与延伸，不是前置依赖，也不触发强制问答。',
            )}
          </p>
        </div>
        {presentKinds.length > 1 && (
          <div className="atlas-related-filters" role="group" aria-label={t('Filter related associations', '筛选相关类型')}>
            <button
              type="button"
              aria-pressed={kindFilter === 'all'}
              onClick={() => {
                setKindFilter('all')
                setVisibleCount(initialRelatedSize)
              }}
            >
              {t('All', '全部')} ({related.length})
            </button>
            {presentKinds.map((kind) => (
              <button
                key={kind}
                type="button"
                aria-pressed={kindFilter === kind}
                onClick={() => {
                  setKindFilter(kind)
                  setVisibleCount(initialRelatedSize)
                }}
              >
                {relatedKindLabel(kind)[lang]}
              </button>
            ))}
          </div>
        )}
      </div>
      <ul className="atlas-related-grid">
        {shown.map(({ entry, kind, direction, reasons }) => {
          const dir = directionArrow(direction, t)
          return (
            <li key={entry.id + '\0' + kind} className="atlas-related-card">
              <a href={mapHref(entry.id)} className="atlas-connection atlas-related-link">
                <div className="atlas-related-meta">
                  <span className="atlas-related-badge" data-kind={kind}>
                    {relatedKindLabel(kind)[lang]}
                  </span>
                  <small>{entry.group[lang]}</small>
                  <span className="atlas-related-dir" title={dir.label} aria-label={dir.label}>
                    {dir.symbol}
                  </span>
                </div>
                <strong>{entry.title[lang]}</strong>
                <span className="atlas-edge-questions">
                  {reasons.map((reason) => (
                    <span key={reason[0]}>{reason[lang]}</span>
                  ))}
                </span>
              </a>
            </li>
          )
        })}
      </ul>
      {filtered.length > initialRelatedSize && (
        <div className="atlas-branch-actions">
          {remaining > 0 && (
            <button
              type="button"
              className="atlas-more"
              aria-expanded={expanded}
              onClick={() => setVisibleCount((v) => Math.min(filtered.length, v + pageSize))}
            >
              {remaining > pageSize
                ? t(`Show ${nextStep} more (${remaining} left)`, `再看 ${nextStep} 个（剩余 ${remaining} 个）`)
                : t(`Show ${remaining} more`, `再看 ${remaining} 个`)}
              <Icon name="down" size={14} />
            </button>
          )}
          {expanded && (
            <button
              type="button"
              className="atlas-more atlas-collapse"
              aria-expanded={true}
              onClick={() => setVisibleCount(initialRelatedSize)}
            >
              {t('Show fewer related', '收起相关条目')}
            </button>
          )}
        </div>
      )}
    </section>
  )
}

function ShareMapLink({ entry }: { entry: GraphEntry }) {
  const { t } = useLanguage()
  const [state, setState] = useState<'ready' | 'copied' | 'select'>('ready')
  const textField = useRef<HTMLInputElement>(null)
  const url = new URL(mapHref(entry.id), window.location.href).href
  useEffect(() => {
    if (state === 'select') {
      textField.current?.focus()
      textField.current?.select()
    }
  }, [state])
  return (
    <div className="atlas-share">
      <button
        type="button"
        aria-live="polite"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url)
            setState('copied')
          } catch {
            setState('select')
          }
        }}
      >
        {state === 'copied' ? t('Link copied', '已复制链接') : t('Copy map link', '复制图谱链接')}
      </button>
      {state === 'select' && (
        <input ref={textField} aria-label={t('Map link', '图谱链接')} readOnly value={url} />
      )}
    </div>
  )
}

export default function KnowledgeMap({ entries }: { entries?: readonly GraphEntry[] } = {}) {
  const { locale, t } = useLanguage()
  const lang = locale === 'en' ? 0 : 1
  const [id, setId] = useState(() => mapSelection(location.hash))
  const heading = useRef<HTMLHeadingElement>(null)
  const { graph, searchIndex } = useMemo(
    () =>
      entries
        ? { graph: buildGraph(entries), searchIndex: makeSearchIndex(entries) }
        : { graph: defaultGraph, searchIndex: defaultSearchIndex },
    [entries],
  )
  const entry = graph.byId.get(id)
  const outgoing = graph.outgoing.get(id) ?? []
  const incoming = graph.incoming.get(id) ?? []
  const related = graph.related.get(id) ?? []
  function focusEntry() {
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true })
      heading.current?.scrollIntoView({ block: 'nearest' })
    })
  }
  useEffect(() => {
    const sync = () => {
      const next = mapSelection(location.hash)
      if (next) {
        setId(next)
        focusEntry()
      }
    }
    window.addEventListener('hashchange', sync)
    window.addEventListener('popstate', sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('popstate', sync)
    }
  }, [])
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      document.title = [entry?.title[lang], t('Knowledge map', '知识图谱'), t('How It Runs', '原理现场')]
        .filter(Boolean)
        .join(' · ')
    })
    return () => cancelAnimationFrame(frame)
  }, [entry, lang, t])
  return (
    <main className="atlas">
      <header className="atlas-heading">
        <h1>{t('Knowledge map', '知识图谱')}</h1>
        <p>
          {t(
            'Choose a question to explore its foundations, then follow the connections to see where the answer is used.',
            '选一个问题，沿着连线补齐它的前置知识，也可以反向查看哪些实验用到了这个答案。',
          )}
        </p>
      </header>
      <FindEntry activeId={id} choose={focusEntry} searchIndex={searchIndex} />
      {entry ? (
        <div
          className="atlas-workspace"
          data-has-dependencies={outgoing.length > 0}
          data-has-applications={incoming.length > 0}
          data-has-related={related.length > 0}
        >
          <article key={entry.id} className="atlas-focus">
            <div className="atlas-focus-meta">
              <Icon name={entry.kind === 'lesson' ? 'book' : 'lab'} size={16} />
              {entry.group[lang]}
            </div>
            <h2 ref={heading} tabIndex={-1}>
              {entry.title[lang]}
            </h2>
            <p>{entry.summary[lang]}</p>
            <a href={entry.href} className="atlas-open">
              {entry.kind === 'lesson' ? t('Open lesson', '打开实验') : t('Run this experiment', '动手验证')}{' '}
              <Icon name="arrow" size={16} />
            </a>
            <ShareMapLink entry={entry} />
          </article>
          <Branch key={id + '/needs'} center={entry} neighbors={outgoing} />
          <Branch key={id + '/uses'} center={entry} neighbors={incoming} incoming />
          <RelatedBranch key={id + '/related'} related={related} />
        </div>
      ) : (
        <section className="atlas-missing">
          <h2 ref={heading} tabIndex={-1}>
            {t('This map entry could not be found', '找不到这个图谱节点')}
          </h2>
          <a href={mapHref(firstMapEntry)}>{t('Explore vector search', '从向量检索开始浏览')} →</a>
        </section>
      )}
    </main>
  )
}
