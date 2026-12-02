import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useLanguage } from '../i18n/Language'
import { Icon } from '../ui/Icon'
import { graphEntries } from './library'
import {
  buildGraph, firstMapEntry, makeSearchIndex, mapHref, mapSelection, searchGraph, studyHref,
  type GraphEntry, type Neighbor,
} from './graph'
import './map.css'

const graph = buildGraph(graphEntries)
const searchIndex = makeSearchIndex(graphEntries)
const pageSize = 12

function FindEntry({ activeId, choose }: { activeId: string; choose: () => void }) {
  const { locale, t } = useLanguage()
  const lang = locale === 'en' ? 0 : 1
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState('all')
  const [limit, setLimit] = useState(pageSize)
  const search = useRef<HTMLInputElement>(null)
  const matches = useMemo(() => searchGraph(searchIndex, query)
    .filter(entry => kind === 'all' || entry.kind === kind), [query, kind])
  function close() {
    setOpen(false)
    setQuery('')
    setKind('all')
    setLimit(pageSize)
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
  return <section className="atlas-discovery" aria-label={t('Find a map entry', '查找图谱节点')}>
    <form role="search" className="atlas-searchbar" onSubmit={submit}>
      <label className="atlas-query">
        <span className="atlas-loupe" aria-hidden="true" />
        <input ref={search} type="search" value={query} aria-controls="atlas-search-results"
          aria-label={t('Search the knowledge map','搜索知识图谱')}
          placeholder={t('Find a concept, lesson or question…','搜索知识点、实验或问题…')}
          onChange={e => searchFor(e.target.value)} onKeyDown={e => {
            if (e.key === 'Escape' && open) { e.preventDefault(); close() }
          }} />
      </label>
      <button type="button" className="atlas-browse" aria-expanded={open} aria-controls="atlas-search-results"
        onClick={() => { if (open) close(); else { setOpen(true); search.current?.focus() } }}>
        <Icon name={open ? 'close' : 'grid'} size={15} />
        {open ? t('Close results', '收起结果') : t('Browse all', '浏览全部')}
      </button>
    </form>
    {open && <div id="atlas-search-results" className="atlas-results">
      <div className="atlas-filter-row">
        <label>{t('Show','显示')}
          <select value={kind} onChange={e => { setKind(e.target.value); setLimit(pageSize) }}>
            <option value="all">{t('Lessons and concepts','实验与知识点')}</option>
            <option value="concept">{t('Concepts','知识点')}</option>
            <option value="lesson">{t('Lessons','实验')}</option>
          </select>
        </label>
        <span role="status">{t(`${matches.length} results`, `共 ${matches.length} 项`)}</span>
      </div>
      {matches.length ? <>
        <ul className="atlas-hits">{matches.slice(0,limit).map(entry =>
          <li key={entry.id}><a href={mapHref(entry.id)} aria-current={activeId === entry.id ? 'location' : undefined}
            onClick={e => { if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) { close(); choose() } }}>
            <small>{entry.group[lang]}</small><strong>{entry.title[lang]}</strong>
          </a></li>)}</ul>
        {matches.length > limit && <button type="button" className="atlas-more" onClick={() => setLimit(limit+pageSize)}>
          {t('Show more results','查看更多结果')} <Icon name="down" size={14}/></button>}
      </> : <p className="atlas-unmatched">{t('No matches. Try a shorter term in English or Chinese.', '没有找到匹配项。可以尝试更短的中英文关键词。')}</p>}
    </div>}
  </section>
}

function Branch({ center, neighbors, incoming }: { center: GraphEntry; neighbors: Neighbor[]; incoming?: boolean }) {
  const { locale, t } = useLanguage()
  const lang = locale === 'en' ? 0 : 1
  const [expanded, setExpanded] = useState(false)
  if (!neighbors.length) return null
  const hasDependency = neighbors.some(n => n.relation === 'prerequisite')
  const hasTopic = neighbors.some(n => n.relation === 'topic')
  let heading = incoming ? t('Where it is used','用到它的地方') : t('What it builds on','它依赖什么')
  if (hasTopic && !hasDependency) heading = incoming ? t('Part of','所属课程') : t('Topics inside','包含的主题')
  if (hasTopic && hasDependency) heading = incoming ? t('Applications and courses','应用与所属课程') : t('Foundations and topics','前置知识与主题')
  return <section className={'atlas-branch ' + (incoming ? 'atlas-incoming' : 'atlas-outgoing')} aria-label={heading}>
    <h3><span className="atlas-branch-symbol" aria-hidden="true">{incoming ? '↗' : '↙'}</span>{heading}
      <small>{neighbors.length}</small></h3>
    <ul>{(expanded ? neighbors : neighbors.slice(0,3)).map(({entry,questions,relation}) => {
      const from = incoming ? entry : center
      const to = incoming ? center : entry
      const study = studyHref(from, to, relation, questions.length)
      return <li className={study ? 'has-study' : undefined} key={entry.id + relation}>
        <a href={mapHref(entry.id)} className="atlas-connection">
          <small>{entry.group[lang]}{hasTopic && hasDependency && <> · {relation === 'topic' ? t('Topic','主题') : t('Dependency','依赖')}</>}</small>
          <strong>{entry.title[lang]}</strong>
          <span className="atlas-edge-questions">{questions.map(q => <span key={q[0]}>{q[lang]}</span>)}</span>
        </a>
        {study && <a href={study} className="atlas-study" aria-label={t('Investigate this question: ', '带着这个问题做实验：') + questions[0][lang]}>
          <Icon name="lab" size={14}/>{t('Investigate this question', '带着这题做实验')} →
        </a>}
      </li>})}</ul>
    {neighbors.length > 3 && <button type="button" className="atlas-more" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {expanded ? t('Show fewer connections','收起更多连接') : t(`Show ${neighbors.length-3} more`, `再看 ${neighbors.length-3} 个`)}
      <Icon name="down" size={14} /></button>}
  </section>
}

function ShareMapLink({ entry }: { entry: GraphEntry }) {
  const { t } = useLanguage()
  const [state, setState] = useState<'ready'|'copied'|'select'>('ready')
  const textField = useRef<HTMLInputElement>(null)
  const url = new URL(mapHref(entry.id),window.location.href).href
  useEffect(() => { if (state === 'select') { textField.current?.focus(); textField.current?.select() } },[state])
  return <div className="atlas-share">
    <button type="button" aria-live="polite" onClick={async () => {
      try { await navigator.clipboard.writeText(url); setState('copied') }
      catch { setState('select') }
    }}>{state === 'copied' ? t('Link copied','已复制链接') : t('Copy map link','复制图谱链接')}</button>
    {state === 'select' && <input ref={textField} aria-label={t('Map link', '图谱链接')} readOnly value={url}/>}
  </div>
}

export default function KnowledgeMap() {
  const { locale, t } = useLanguage()
  const lang = locale === 'en' ? 0 : 1
  const [id,setId] = useState(() => mapSelection(location.hash))
  const heading = useRef<HTMLHeadingElement>(null)
  const entry = graph.byId.get(id)
  const outgoing = graph.outgoing.get(id) ?? []
  const incoming = graph.incoming.get(id) ?? []
  function focusEntry() {
    requestAnimationFrame(() => {
      heading.current?.focus({preventScroll:true})
      heading.current?.scrollIntoView({block:'nearest'})
    })
  }
  useEffect(() => {
    const sync = () => {
      const next = mapSelection(location.hash)
      if (next) { setId(next); focusEntry() }
    }
    window.addEventListener('hashchange',sync)
    window.addEventListener('popstate',sync)
    return () => { window.removeEventListener('hashchange',sync); window.removeEventListener('popstate',sync) }
  }, [])
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      document.title = [entry?.title[lang], t('Knowledge map','知识图谱'), t('How It Runs','原理现场')].filter(Boolean).join(' · ')
    })
    return () => cancelAnimationFrame(frame)
  },[entry,lang,t])
  return <main className="atlas">
    <header className="atlas-heading">
      <h1>{t('Knowledge map','知识图谱')}</h1>
      <p>{t('Choose a question to explore its foundations, then follow the connections to see where the answer is used.',
        '选一个问题，沿着连线补齐它的前置知识，也可以反向查看哪些实验用到了这个答案。')}</p>
    </header>
    <FindEntry activeId={id} choose={focusEntry}/>
    {entry ? <div className="atlas-workspace" data-has-dependencies={outgoing.length>0} data-has-applications={incoming.length>0}>
      <article key={entry.id} className="atlas-focus">
        <div className="atlas-focus-meta"><Icon name={entry.kind === 'lesson' ? 'book' : 'lab'} size={16}/>{entry.group[lang]}</div>
        <h2 ref={heading} tabIndex={-1}>{entry.title[lang]}</h2>
        <p>{entry.summary[lang]}</p>
        <a href={entry.href} className="atlas-open">{entry.kind==='lesson' ? t('Open lesson','打开实验') : t('Run this experiment','动手验证')} <Icon name="arrow" size={16}/></a>
        <ShareMapLink entry={entry}/>
      </article>
      <Branch key={id+'/needs'} center={entry} neighbors={outgoing}/>
      <Branch key={id+'/uses'} center={entry} neighbors={incoming} incoming/>
    </div> : <section className="atlas-missing">
      <h2 ref={heading} tabIndex={-1}>{t('This map entry could not be found','找不到这个图谱节点')}</h2>
      <a href={mapHref(firstMapEntry)}>{t('Explore vector search','从向量检索开始浏览')} →</a>
    </section>}
  </main>
}

