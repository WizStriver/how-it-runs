// @Author: XieBaoBin

import { useLanguage } from '../../i18n/Language'
import { notes } from './notes'
import { FirstGuess } from '../../ui/FirstGuess'
import { lessonLooks } from '../../content/vector/firstLook'
import { useCallback, useMemo, useState } from 'react'
import { KnowledgeLinks } from '../../knowledge/KnowledgeLinks'
import { useLessonState } from '../../knowledge/useLessonState'
import { liveVectorQuestions, vectorQuestionFrame } from '../../knowledge/vector'
import { Playback, usePlayback } from '../../player/Playback'
import { Icon } from '../../ui/Icon'
import { chapters, countTerms, fmt, pair } from './scene'
import type { Experiment, Phase, Scene } from './scene'
import type { LessonInfo } from '../registry'
import { Measure, MissedCups, Shortlist, type Leg } from './Measure'
import { Space } from './Space'
import { queriesFor, tokenize, vocabularyFor } from './lessonData'
import './workbench.css'

export interface Parameters {
  queries: string[]
  query: string
  budget: number
  min: number
  max: number
  change: (query: string, budget: number) => Experiment
}
function RankList({ rank, run }: { rank: Scene['best']; run: Experiment }) {
  return (
    <ol className="ranks">
      {rank.map((item, i) => (
        <li key={item.id}>
          <span>{String(i + 1).padStart(2, '0')}</span>
          <strong>
            {run.docs.find((d) => d.id === item.id)?.name ?? item.id}
          </strong>
          <code>{fmt(item.distance)}</code>
        </li>
      ))}
    </ol>
  )
}
function Inspector({ frame, run, sample, choose, leg, select }: {
  frame: Scene
  run: Experiment
  sample?: Experiment['docs'][number]
  leg: Leg
  select: (leg: Leg) => void
  choose: (id: string) => void
}) {
  const { t, locale } = useLanguage()
  const custom = !queriesFor(locale).includes(run.query)
  const flavors = sample && tokenize(sample.text)
  const active = run.docs.find((d) => d.id === frame.active)
  const terms = countTerms(frame.terms ?? [])
  return (
    <div className="inspector-body" data-phase={frame.phase}>
      <h3>{frame.title}</h3>
      <p className="frame-detail" data-step-cue>{frame.detail}</p>
      {frame.phase === 'encode' && (
        <>
          <div className="small-label">{custom ? t('Your original text', '你输入的原文') : t('Input text', '输入文本')}</div>
          <div className="input-quote">“{run.query}”</div>
          {custom && <p className="frontier">
            {t('Recognized terms', '识别到的词')} · {run.terms.map(term => term.word).join(t(', ', '、'))}
          </p>}
          {sample && flavors ? (
            <div className="cup-example">
              <label>{t('How did this cup get its dot?', '这杯咖啡的点是怎么标的？')}
                <select value={sample.id} onChange={event => choose(event.target.value)}>
                  {run.docs.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </label>
              <div className="tokens">
                {flavors.map((flavor, i) => (
                  <div key={i}><strong>{flavor.word}</strong><code>{pair(flavor.point)}</code></div>
                ))}
              </div>
              <div className="formula" aria-live="polite">
                <span>{t('Average each score', '两项分数各算一次平均')}</span>
                {sample.point.map((score, i) => (
                  <code key={i}>{i === 0 ? t('Fruit', '果香') : t('Roast', '烘焙')} ({flavors.map(f => fmt(f.point[i])).join(' + ')}) ÷ {flavors.length} = {fmt(score)}</code>
                ))}
                <strong>{sample.name} → {pair(sample.point)}</strong>
              </div>
            </div>
          ) : <>
          <div className="small-label">
            {t('Matched flavor terms', '命中的风味词')}{' '}
            <code>
              {(frame.terms ?? []).length} / {run.terms.length}
            </code>
          </div>
          <div className="tokens">
            {terms.map((t) => (
                <div key={t.word}>
                  <strong>
                    {t.word}
                    {t.count > 1 && ' × ' + t.count}
                  </strong>
                  <code>{pair(t.point)}</code>
                </div>
              ))}
          </div>
          </>}
          {frame.mean && (
            <div className="formula">
              <span>{t('Average each dimension', '分别对两个维度取均值')}</span>
              {[0, 1].map((i) => (
                <code key={i}>
                  {i === 0 ? 'x' : 'y'} = (
                  {terms
                    .map(
                      (t) =>
                        fmt(t.point[i]) + (t.count > 1 ? '×' + t.count : ''),
                    )
                    .join(' + ')}
                  ) / {run.terms.length} ≈ {fmt(frame.mean![i])}
                </code>
              ))}
            </div>
          )}
        </>
      )}
      {frame.phase === 'distance' && active && (
        <>
          <div className="small-label">
            {t('Vectors in this comparison', '参与比较的向量')}
          </div>
          <div className="data-row">
            {t('Query Q', '查询 Q')} <code>{pair(run.queryPoint)}</code>
          </div>
          <div className="data-row">
            {active.name} <code>{pair(active.point)}</code>
          </div>
          <Measure run={run} cup={active} leg={leg} select={select} />
        </>
      )}
      {(frame.phase === 'exact' || frame.phase === 'graph') && (
        <>
          <div className="small-label">
            {t('Current top three', '当前前三名')}{' '}
            <code>{t('Distance ↑', '距离 ↑')}</code>
          </div>
          {frame.best.length ? (
            <RankList rank={frame.best} run={run} />
          ) : (
            <p className="empty-rank">
              {t('Waiting for the first record', '等待比较第一条记录')}
            </p>
          )}
          <Shortlist key={frame.title} run={run} frame={frame} />
          <div className="data-row">
            {t('Scored', '已算距离')}{' '}
            <strong>
              {frame.visited.length} / {run.docs.length}
            </strong>
          </div>
          {frame.frontier && (
            <p className="frontier">
              {t('Waiting list ·', '等候名单 ·')}{' '}
              {frame.frontier
                .map((id) => run.docs.find((d) => d.id === id)?.name ?? id)
                .join(t(', ', '、')) || t('None', '无')}
            </p>
          )}
        </>
      )}
      {frame.phase === 'compare' && (
        <>
          <div className="small-label">
            {t('Graph results', '图搜索返回')}{' '}
            <code>{t('Distance ↑', '距离 ↑')}</code>
          </div>
          <RankList rank={run.approx} run={run} />
          <div className="small-label">
            {t('Exact top three', '精确搜索前三名')}
          </div>
          <RankList rank={run.exact} run={run} />
          <MissedCups run={run} />
        </>
      )}
    </div>
  )
}
export function Workbench({
  lesson,
  run,
  parameters,
}: {
  lesson: LessonInfo
  run: Experiment
  parameters: Parameters
}) {
  const { t, locale } = useLanguage()
  const first = (phase: Phase) => run.frames.findIndex((f) => f.phase === phase)
  const player = usePlayback(run.frames.length)
  const f = run.frames[player.index]
  const [measure, setMeasure] = useState<{ frame: Scene; leg: Leg }>()
  const leg = measure?.frame === f ? measure.leg : 'line'
  const [cup, chooseCup] = useState('B')
  const sample = player.index === 0 ? run.docs.find(d => d.id === cup) : undefined
  const ch = chapters.find((c) => c.id === f.phase)!
  const ix = chapters.indexOf(ch)
  const note = notes[locale][f.phase]
  const [mobileNav, setMobileNav] = useState(false)
  const [tab, setTab] = useLessonState<'step' | 'params'>('tab', 'step')
  const [draft, setDraft] = useState<string | null>(null)
  const [inputError, setInputError] = useState(false)
  const liveQuestions = useMemo(
    () => liveVectorQuestions(run, f),
    [run, f],
  )
  const seek = player.seek
  const locateQuestion = useCallback(
    (id: string) => {
      const idx = vectorQuestionFrame(run, id)
      if (idx !== -1) seek(idx)
    },
    [run, seek],
  )
  const setPhase = (ph: Phase) => {
    player.seek(first(ph))
    setTab('step')
    setMobileNav(false)
  }
  const matches = run.approx.filter((r) =>
    run.exact.some((e) => e.id === r.id),
  ).length
  const change = (value: string, budget: number) => {
    const atGraphStop =
      f.phase === 'graph' && run.frames[player.index + 1]?.phase === 'compare'
    const next = parameters.change(value, budget)
    const target = atGraphStop
      ? next.frames.length - 2
      : next.frames.findIndex((step) => step.phase === f.phase)
    player.seek(target, next.frames.length)
  }
  return (
    <div className="layout">
      <aside
        className="sidebar"
        aria-label={t('Lesson navigation', '本篇导航')}
      >
        <div className="side-lab">
          <span className="mini-icon">
            <Icon name="lab" size={19} />
          </span>
          <strong>{t('Principles lab', '原理实验室')}</strong>
          <button
            aria-expanded={mobileNav}
            aria-label={t('Toggle chapters', '展开或收起章节')}
            className="mobile-nav"
            onClick={() => setMobileNav(!mobileNav)}
          >
            <span>{ch.label[locale]}</span>
            <Icon name="down" size={15} />
          </button>
        </div>
        <div className={'side-content ' + (mobileNav ? 'expanded' : '')}>
          <div className="side-label">{t('Chapters', '实验章节')}</div>
          <nav className="chapters" aria-label={t('Chapters', '实验章节')}>
            {chapters.map((c, i) => (
              <button
                key={c.id}
                aria-current={c.id === f.phase ? 'step' : undefined}
                onClick={() => setPhase(c.id)}
              >
                <span className="chapter-no">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span>{c.label[locale]}</span>
                {c.id === f.phase && <Icon name="chevron" size={13} />}
              </button>
            ))}
          </nav>
          <div className="side-meta">
            <span className="side-label">{t('Dataset', '本篇数据')}</span>
            <div>
              <Icon name="layers" size={16} />
              {t('Coffee flavor collection', '咖啡风味资料库')}
            </div>
            <small>
              {t(
                `${run.docs.length} records · 2 dimensions`,
                `${run.docs.length} 条文档 · 2 个维度`,
              )}
            </small>
            <div>
              <Icon name="target" size={16} />
              {t('Euclidean distance', '欧氏距离')}
            </div>
            <small>
              {t('Return the three nearest records', '返回最近的 3 条记录')}
            </small>
          </div>
        </div>
      </aside>
      <main className="workbench">
        <div className="breadcrumb">
          <Icon name="book" size={14} /> {t('Field guide', '实验手册')}{' '}
          <Icon name="chevron" size={11} /> {lesson.category}{' '}
          <Icon name="chevron" size={11} />
          <span>{lesson.topic}</span>
        </div>
        <div className="intro">
          <div className="topic-tag">
            <i /> {t('Vector search lab', '向量检索实验')}
          </div>
          <h1>{lesson.title}</h1>
          <p>{lesson.summary}</p>
        </div>
        <FirstGuess item={lessonLooks[lesson.id]} />
        <div className="studio" data-experiment>
          <section
            className="canvas-card"
            aria-label={t('Animation canvas', '动画画布')}
          >
            <div className="panel-head">
              <h2>
                <Icon name="scan" size={19} /> {t('Vector space', '向量空间')}
              </h2>
              <span className={'ready ' + (player.playing ? 'running' : '')}>
                <i />
                {player.playing
                  ? t('Playing', '播放中')
                  : player.index === 0
                    ? t('Ready', '就绪')
                    : t('Paused', '已暂停')}
              </span>
            </div>
            <Space leg={leg} frame={f} run={run} sample={sample} />
            <div className="legend">
              <span>
                <i className="dot-doc" />
                {t('Record', '文档')}
              </span>
              {f.phase === 'encode' && (
                <span>
                  <i className="square-term" />
                  {t('Term vector', '词向量')}
                </span>
              )}
              <span>
                <i className="diamond" />
                {t('Query', '查询')}
              </span>
              {f.phase !== 'encode' && (
                <span>
                  <i className="dot-hit" />
                  {t('Current candidate', '当前候选')}
                </span>
              )}
              {(f.phase === 'graph' || f.phase === 'compare') && (
                <>
                  <span>
                    <i className="dot-seen" />
                    {t('Scored', '已算距离')}
                  </span>
                  <span>
                    <i className="queue-ring" />
                    {t('Queued', '待展开')}
                  </span>
                  <span>
                    <i className="edge index-edge" />
                    {t('Index edge', '索引边')}
                  </span>
                  <span>
                    <i className="edge walked-edge" />
                    {t('Traversed edge', '已走边')}
                  </span>
                  {f.nextEdge && (
                    <span>
                      <i className="edge next-edge" />
                      {t('Next with +1', '加一次预算')}
                    </span>
                  )}
                </>
              )}
              {f.phase === 'compare' && (
                <span>
                  <i className="dot-miss" />
                  {t('Missed neighbor', '漏召回')}
                </span>
              )}
            </div>
            <Playback player={player} />
          </section>
          <section className="inspector">
            <div className="panel-head">
              <h2>
                <Icon name="terminal" size={18} />{' '}
                {t('Run inspector', '运行观察')}
              </h2>
              <span className="phase-no">
                {String(ix + 1).padStart(2, '0')} / 05
              </span>
            </div>
            <div className="inspector-tabs">
              <button
                aria-pressed={tab === 'step'}
                onClick={() => setTab('step')}
              >
                {t('Current step', '当前步骤')}
              </button>
              <button
                aria-pressed={tab === 'params'}
                onClick={() => {
                  player.seek(player.index)
                  setTab('params')
                }}
              >
                <Icon name="sliders" size={14} />
                {t('Parameters', '实验参数')}
              </button>
            </div>
            {tab === 'step' ? (
              <Inspector leg={leg} select={leg => setMeasure({ frame: f, leg })} frame={f} run={run} sample={sample} choose={chooseCup} />
            ) : (
              <div className="inspector-body parameters">
                <h3>{t('Change the query', '改变这次查询')}</h3>
                <label>
                  {t('Preset query', '示例查询')}
                  <select
                    value={
                      parameters.queries.includes(parameters.query)
                        ? parameters.query
                        : ''
                    }
                    onChange={(e) => {
                      setDraft(null)
                      setInputError(false)
                      change(e.target.value, parameters.budget)
                    }}
                  >
                    {!parameters.queries.includes(parameters.query) && (
                      <option value="">
                        {t('Custom query', '自定义查询')}
                      </option>
                    )}
                    {parameters.queries.map((q) => (
                      <option key={q}>{q}</option>
                    ))}
                  </select>
                </label>
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    const value = (draft ?? parameters.query).trim()
                    if (!tokenize(value).length) {
                      setInputError(true)
                      return
                    }
                    setInputError(false)
                    setDraft(null)
                    change(value, parameters.budget)
                    setTab('step')
                  }}
                >
                  <label>
                    {t('Custom text', '自定义文本')}
                    <input
                      type="text"
                      maxLength={100}
                      value={draft ?? parameters.query}
                      onChange={(e) => {
                        setDraft(e.target.value)
                        setInputError(false)
                      }}
                      aria-invalid={!!inputError}
                    />
                  </label>
                  <details>
                    <summary>
                      {t('Recognized flavor terms', '可识别的风味词')}
                    </summary>
                    <p>
                      {vocabularyFor(locale).join(t(', ', '、'))}
                      {t(
                        '. Other words are skipped. Repeated terms contribute once per occurrence.',
                        '。词表外的字词跳过，重复出现的词按次数计入均值。',
                      )}
                    </p>
                  </details>
                  {inputError && (
                    <p role="alert">
                      {t(
                        'No flavor terms matched. Choose one from the vocabulary below.',
                        '没有匹配到风味词，请从下方词表选一个。',
                      )}
                    </p>
                  )}
                  <button className="apply-query" type="submit">
                    {t('Run query', '运行此查询')}{' '}
                    <Icon name="arrow" size={13} />
                  </button>
                </form>
                <label htmlFor="budget">
                  {t('Graph search budget', '图搜索预算')}{' '}
                  <output htmlFor="budget">
                    {t(
                      `${parameters.budget} nodes`,
                      `${parameters.budget} 个节点`,
                    )}
                  </output>
                  <input
                    id="budget"
                    aria-label={t('Graph search budget', '图搜索预算')}
                    type="range"
                    min={parameters.min}
                    max={parameters.max}
                    value={parameters.budget}
                    onChange={(e) =>
                      change(parameters.query, Number(e.target.value))
                    }
                  />
                </label>
                <p>
                  {t(
                    'Each new record is scored once. A larger budget lets the search explore more nodes.',
                    '每个新文档的距离只计算一次。预算越大，搜索能探索的节点越多。',
                  )}
                </p>
                <div className="budget-summary" aria-live="polite">
                  <strong>
                    {t(`Recall: ${matches} / 3`, `本次命中 ${matches} / 3`)}
                  </strong>
                  <span>
                    {t(
                      `Graph: ${run.visits} distances · Full scan: ${run.docs.length}`,
                      `距离计算 ${run.visits} 次，精确扫描 ${run.docs.length} 次`,
                    )}
                  </span>
                  <span>
                    {t('Missed ·', '漏召回 ·')}{' '}
                    {run.frames
                      .at(-1)
                      ?.missed?.map(
                        (id) => run.docs.find((d) => d.id === id)!.name,
                      )
                      .join(t(', ', '、')) || t('None', '无')}
                  </span>
                </div>
                <button className="text-action" onClick={() => setTab('step')}>
                  {t('View current step', '查看当前步骤')}{' '}
                  <Icon name="arrow" size={14} />
                </button>
              </div>
            )}
          </section>
        </div>
        <KnowledgeLinks
          origin="vector-search"
          questions={liveQuestions}
          locate={locateQuestion}
        />
        <div className="below">
          <section className="notebook">
            <h2>
              <Icon name="book" size={17} /> {t('Field notes', '原理手记')}
            </h2>
            <h3>{note.title}</h3>
            <p>{note.body}</p>
            <details key={f.phase}>
              <summary>{t('Show technical details', '展开技术细节')}</summary>
              <p>{note.extra}</p>
            </details>
          </section>
          <section className="experiment">
            <h2>
              <Icon name="sliders" size={17} /> {t('Try it', '动手实验')}
            </h2>
            {f.phase === 'compare' ? (
              <>
                <h3>
                  {t(
                    `Graph recall: ${matches} / 3`,
                    `图索引命中 ${matches} / 3`,
                  )}
                </h3>
                <p>
                  {t(
                    `The full scan scored ${run.docs.length} records and the graph scored ${run.visits}. Adjust the budget to see which neighbor is recovered.`,
                    `精确扫描计算 ${run.docs.length} 次距离，图搜索计算 ${run.visits} 次。调整预算，观察哪条记录被找回。`,
                  )}
                </p>
              </>
            ) : (
              <>
                <h3>
                  {t('One query, two search paths', '同一查询，换一种找法')}
                </h3>
                <p>
                  {t(
                    'Use the exact scan as a baseline. How many comparisons did the graph save, and which neighbor did it miss?',
                    '用精确扫描作基准，检查图索引省下几次比较，又漏掉了哪条记录。',
                  )}
                </p>
              </>
            )}
            <button
              className="text-action"
              onClick={() => {
                if (f.phase === 'compare') {
                  setTab('params')
                  requestAnimationFrame(() =>
                    document.getElementById('budget')?.focus(),
                  )
                } else {
                  setPhase('compare')
                  requestAnimationFrame(() =>
                    document
                      .querySelector('.inspector')
                      ?.scrollIntoView({ block: 'nearest' }),
                  )
                }
              }}
            >
              {f.phase === 'compare'
                ? t('Adjust search budget', '调整搜索预算')
                : t('Compare results', '查看结果对照')}{' '}
              <Icon name="arrow" size={15} />
            </button>
          </section>
        </div>
        <details className="corpus">
          <summary>
            <span>
              <Icon name="layers" size={16} />{' '}
              {t('Explore the records and vectors', '查看资料库与文档向量')}
            </span>
            <span>
              {t(`${run.docs.length} records`, `${run.docs.length} 条`)}
            </span>
          </summary>
          <table>
            <caption>
              {t(
                'Each record stores a flavor description and its vector. The name is for display; the description is encoded.',
                '每条资料将风味描述与向量一起入库。名称用于展示，风味描述参与编码。',
              )}
            </caption>
            <thead>
              <tr>
                <th>{t('Record', '文档')}</th>
                <th>{t('Flavor description', '风味描述')}</th>
                <th>
                  {t('Coordinates ·', '坐标 ·')} {run.axes.join(' / ')}
                </th>
              </tr>
            </thead>
            <tbody>
              {run.docs.map((d) => (
                <tr key={d.id}>
                  <td>{d.name}</td>
                  <td>{d.text}</td>
                  <td>{pair(d.point)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </main>
    </div>
  )
}
