// @Author: XieBaoBin

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import { useLanguage } from '../i18n/Language'
import { Icon } from '../ui/Icon'
import { loadNeighborhood, type Neighborhood } from './neighborhood'
import { searchCatalog } from './mapSearch'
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
  type SearchPage,
  type SearchRecord,
} from './graph'
import './map.css'

const pageSize = 12
const initialBranchSize = 3
const initialRelatedSize = 4
const emptyPage: SearchPage = { total: 0, items: [], hasMore: false }

type SearchKind = 'all' | 'concept' | 'lesson'

type SearchState = {
  status: 'idle' | 'loading' | 'ready' | 'error'
  query: string
  kind: SearchKind
  page: SearchPage
}

type NodeState =
  | { kind: 'loading'; id: string }
  | { kind: 'ready'; id: string; data: Neighborhood }
  | { kind: 'missing'; id: string }
  | { kind: 'error'; id: string }

function FindEntry({
  activeId,
  choose,
  syncSearchIndex,
}: {
  activeId: string
  choose: () => void
  syncSearchIndex: readonly SearchRecord[] | null
}) {
  const { locale, t } = useLanguage()
  const lang = locale === 'en' ? 0 : 1
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<SearchKind>('all')
  const [limit, setLimit] = useState(pageSize)
  const [retryCount, setRetryCount] = useState(0)
  const [searchState, setSearchState] = useState<SearchState>({
    status: 'idle',
    query: '',
    kind: 'all',
    page: emptyPage,
  })
  const search = useRef<HTMLInputElement>(null)
  const hitsList = useRef<HTMLUListElement>(null)
  const searchSeq = useRef(0)
  const pendingFocusFirstHit = useRef(false)

  const syncPage = useMemo(() => {
    if (!syncSearchIndex || !open) return null
    return searchGraphPage(syncSearchIndex, query, { kind, limit })
  }, [syncSearchIndex, open, query, kind, limit])

  useEffect(() => {
    if (syncSearchIndex || !open) return
    let cancelled = false
    const seq = ++searchSeq.current
    setSearchState((prev) => ({
      status: 'loading',
      query,
      kind,
      // Retain hits only when extending limit for the same query & kind.
      page: prev.query === query && prev.kind === kind && prev.status === 'ready' ? prev.page : emptyPage,
    }))
    searchCatalog(query, { kind, limit })
      .then((page) => {
        if (cancelled || seq !== searchSeq.current) return
        setSearchState({ status: 'ready', query, kind, page })
      })
      .catch(() => {
        if (cancelled || seq !== searchSeq.current) return
        setSearchState({ status: 'error', query, kind, page: emptyPage })
      })
    return () => {
      cancelled = true
    }
  }, [syncSearchIndex, open, query, kind, limit, retryCount])

  const effectiveState: SearchState = syncPage
    ? { status: 'ready', query, kind, page: syncPage }
    : searchState
  const isFreshTerm = effectiveState.query === query && effectiveState.kind === kind
  const activePage = isFreshTerm ? effectiveState.page : emptyPage
  const isLoading = !syncPage && open && (!isFreshTerm || effectiveState.status === 'loading')
  const isError = !syncPage && open && isFreshTerm && effectiveState.status === 'error'
  const isReadyEmpty =
    open && isFreshTerm && effectiveState.status === 'ready' && activePage.items.length === 0

  const focusHit = useCallback((index: number) => {
    const links = hitsList.current?.querySelectorAll<HTMLAnchorElement>('a')
    if (!links || !links.length) return
    const clamped = Math.max(0, Math.min(links.length - 1, index))
    links[clamped].focus()
  }, [])

  useEffect(() => {
    if (!open || !pendingFocusFirstHit.current) return
    if (!isFreshTerm || effectiveState.status !== 'ready') return
    pendingFocusFirstHit.current = false
    if (effectiveState.page.items.length > 0) {
      const frame = requestAnimationFrame(() => focusHit(0))
      return () => cancelAnimationFrame(frame)
    }
  }, [open, isFreshTerm, effectiveState, focusHit])

  function close(focusInput = false) {
    searchSeq.current += 1
    pendingFocusFirstHit.current = false
    setOpen(false)
    setQuery('')
    setKind('all')
    setLimit(pageSize)
    if (focusInput) search.current?.focus()
  }
  function searchFor(value: string) {
    pendingFocusFirstHit.current = false
    setQuery(value)
    setOpen(true)
    setLimit(pageSize)
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    setOpen(true)
  }
  function handleInputKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape' && open) {
      e.preventDefault()
      close(true)
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (open && isFreshTerm && effectiveState.status === 'ready' && activePage.items.length > 0) {
        pendingFocusFirstHit.current = false
        requestAnimationFrame(() => focusHit(0))
      } else {
        pendingFocusFirstHit.current = true
        if (!open) setOpen(true)
      }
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
              pendingFocusFirstHit.current = false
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
                  pendingFocusFirstHit.current = false
                  setKind(e.target.value as SearchKind)
                  setLimit(pageSize)
                }}
              >
                <option value="all">{t('Lessons and concepts', '实验与知识点')}</option>
                <option value="concept">{t('Concepts', '知识点')}</option>
                <option value="lesson">{t('Lessons', '实验')}</option>
              </select>
            </label>
            <span role="status">
              {isLoading && activePage.items.length === 0
                ? t('Searching…', '正在搜索…')
                : isError
                  ? t('Search failed', '搜索失败')
                  : activePage.hasMore
                    ? t(
                        `Showing ${activePage.items.length} of ${activePage.total} results`,
                        `已显示 ${activePage.items.length} / ${activePage.total} 项`,
                      )
                    : t(`${activePage.total} results`, `共 ${activePage.total} 项`)}
            </span>
          </div>
          {isError ? (
            <div className="atlas-search-error" role="alert">
              <p>{t('Could not load the search index.', '未能载入搜索索引。')}</p>
              <button
                type="button"
                className="atlas-more"
                onClick={() => setRetryCount((n) => n + 1)}
              >
                {t('Try searching again', '重试搜索')}
              </button>
            </div>
          ) : activePage.items.length > 0 ? (
            <>
              <ul ref={hitsList} className="atlas-hits" onKeyDown={handleHitListKeyDown}>
                {activePage.items.map((entry) => (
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
              {activePage.hasMore && (
                <button
                  type="button"
                  className="atlas-more"
                  disabled={isLoading}
                  onClick={() => setLimit((prev) => prev + pageSize)}
                >
                  {isLoading
                    ? t('Loading more results…', '正在载入更多结果…')
                    : t('Show more results', '查看更多结果')}{' '}
                  <Icon name="down" size={14} />
                </button>
              )}
            </>
          ) : isReadyEmpty ? (
            <p className="atlas-unmatched">
              {t(
                'No matches. Try a shorter term in English or Chinese.',
                '没有找到匹配项。可以尝试更短的中英文关键词。',
              )}
            </p>
          ) : (
            <p className="atlas-search-status" role="status">
              {t('Loading search index…', '正在载入搜索索引…')}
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
  const [asyncState, setAsyncState] = useState<NodeState>(() => ({ kind: 'loading', id }))
  const [retryNonce, setRetryNonce] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const loadSeqRef = useRef(0)
  const pendingFocusRef = useRef(false)

  const syncData = useMemo(
    () =>
      entries
        ? { graph: buildGraph(entries), searchIndex: makeSearchIndex(entries) }
        : null,
    [entries],
  )

  const syncState: NodeState | null = useMemo(() => {
    if (!syncData) return null
    const entry = syncData.graph.byId.get(id)
    if (!entry) return { kind: 'missing', id }
    return {
      kind: 'ready',
      id,
      data: {
        entry,
        outgoing: syncData.graph.outgoing.get(id) ?? [],
        incoming: syncData.graph.incoming.get(id) ?? [],
        related: syncData.graph.related.get(id) ?? [],
      },
    }
  }, [syncData, id])

  useEffect(() => {
    if (syncData) return
    let cancelled = false
    const seq = ++loadSeqRef.current
    setAsyncState((prev) => (prev.kind === 'loading' && prev.id === id ? prev : { kind: 'loading', id }))
    loadNeighborhood(id)
      .then((data) => {
        if (cancelled || seq !== loadSeqRef.current) return
        setAsyncState(data ? { kind: 'ready', id, data } : { kind: 'missing', id })
      })
      .catch(() => {
        if (cancelled || seq !== loadSeqRef.current) return
        setAsyncState({ kind: 'error', id })
      })
    return () => {
      cancelled = true
    }
  }, [syncData, id, retryNonce])

  // Never render the previous node while a newly selected node is still loading.
  const activeState: NodeState =
    syncState ?? (asyncState.id === id ? asyncState : { kind: 'loading', id })

  const requestFocus = useCallback(() => {
    pendingFocusRef.current = true
  }, [])

  useEffect(() => {
    const sync = () => {
      const next = mapSelection(location.hash)
      if (next) {
        pendingFocusRef.current = true
        setId(next)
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
    if (!pendingFocusRef.current || activeState.kind === 'loading') return
    pendingFocusRef.current = false
    const frame = requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true })
      heading.current?.scrollIntoView({ block: 'nearest' })
    })
    return () => cancelAnimationFrame(frame)
  }, [activeState.kind, id])

  const entryTitle = activeState.kind === 'ready' ? activeState.data.entry.title[lang] : undefined
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      document.title = [entryTitle, t('Knowledge map', '知识图谱'), t('How It Runs', '原理现场')]
        .filter(Boolean)
        .join(' · ')
    })
    return () => cancelAnimationFrame(frame)
  }, [entryTitle, lang, t])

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
      <FindEntry
        activeId={id}
        choose={requestFocus}
        syncSearchIndex={syncData?.searchIndex ?? null}
      />
      {activeState.kind === 'loading' ? (
        <section className="atlas-loading" role="status" aria-live="polite">
          <p>{t('Loading this map entry…', '正在载入这个图谱节点…')}</p>
        </section>
      ) : activeState.kind === 'error' ? (
        <section className="atlas-error" role="alert">
          <h2 ref={heading} tabIndex={-1}>
            {t('Could not load this map entry', '未能载入这个图谱节点')}
          </h2>
          <p>
            {t(
              'The map shard failed to load. Check your connection and try again.',
              '图谱分片加载失败。检查网络后可以重试或刷新页面。',
            )}
          </p>
          <div className="atlas-error-actions">
            <button
              type="button"
              className="atlas-open"
              onClick={() => {
                pendingFocusRef.current = true
                setAsyncState({ kind: 'loading', id })
                setRetryNonce((n) => n + 1)
              }}
            >
              {t('Try loading again', '重试加载')}
            </button>
            <button type="button" className="atlas-more" onClick={() => window.location.reload()}>
              {t('Reload page', '重新载入页面')}
            </button>
          </div>
        </section>
      ) : activeState.kind === 'ready' ? (
        <div
          className="atlas-workspace"
          data-has-dependencies={activeState.data.outgoing.length > 0}
          data-has-applications={activeState.data.incoming.length > 0}
          data-has-related={activeState.data.related.length > 0}
        >
          <article key={activeState.data.entry.id} className="atlas-focus">
            <div className="atlas-focus-meta">
              <Icon name={activeState.data.entry.kind === 'lesson' ? 'book' : 'lab'} size={16} />
              {activeState.data.entry.group[lang]}
            </div>
            <h2 ref={heading} tabIndex={-1}>
              {activeState.data.entry.title[lang]}
            </h2>
            <p>{activeState.data.entry.summary[lang]}</p>
            <a href={activeState.data.entry.href} className="atlas-open">
              {activeState.data.entry.kind === 'lesson'
                ? t('Open lesson', '打开实验')
                : t('Run this experiment', '动手验证')}{' '}
              <Icon name="arrow" size={16} />
            </a>
            <ShareMapLink entry={activeState.data.entry} />
          </article>
          <Branch
            key={id + '/needs'}
            center={activeState.data.entry}
            neighbors={activeState.data.outgoing}
          />
          <Branch
            key={id + '/uses'}
            center={activeState.data.entry}
            neighbors={activeState.data.incoming}
            incoming
          />
          <RelatedBranch key={id + '/related'} related={activeState.data.related} />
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
