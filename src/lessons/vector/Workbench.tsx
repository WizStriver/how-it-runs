import { useState } from 'react'
import { Playback, usePlayback } from '../../player/Playback'
import { Icon } from '../../ui/Icon'
import { chapters, countTerms, fmt, pair } from './scene'
import type { Experiment, Phase, Scene } from './scene'
import type { LessonInfo } from '../registry'
import { Space } from './Space'
import { tokenize, vocabulary } from './lessonData'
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
function Inspector({ frame, run }: { frame: Scene; run: Experiment }) {
  const active = run.docs.find((d) => d.id === frame.active)
  const [qx, qy] = run.queryPoint
  const terms = countTerms(frame.terms ?? [])
  return (
    <div className="inspector-body" data-phase={frame.phase}>
      <h3>{frame.title}</h3>
      <p className="frame-detail">{frame.detail}</p>
      {frame.phase === 'encode' && (
        <>
          <div className="small-label">输入文本</div>
          <div className="input-quote">“{run.query}”</div>
          <div className="small-label">
            命中的风味词{' '}
            <code>
              {(frame.terms ?? []).length} / {run.terms.length}
            </code>
          </div>
          <div className="tokens">
            {(frame.terms ?? []).length ? (
              terms.map((t) => (
                <div key={t.word}>
                  <strong>
                    {t.word}
                    {t.count > 1 && ' × ' + t.count}
                  </strong>
                  <code>{pair(t.point)}</code>
                </div>
              ))
            ) : (
              <p>下一步查看词表匹配。</p>
            )}
          </div>
          {frame.mean && (
            <div className="formula">
              <span>分别对两个维度取均值</span>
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
          <div className="small-label">参与比较的向量</div>
          <div className="data-row">
            查询 Q <code>{pair(run.queryPoint)}</code>
          </div>
          <div className="data-row">
            {active.name} <code>{pair(active.point)}</code>
          </div>
          <div className="formula">
            <span>欧氏距离</span>
            <code>
              √(({fmt(qx)} − {fmt(active.point[0])})² + ({fmt(qy)} −{' '}
              {fmt(active.point[1])})²)
            </code>
            <strong>
              ≈ {fmt(Math.hypot(qx - active.point[0], qy - active.point[1]))}
            </strong>
          </div>
        </>
      )}
      {(frame.phase === 'exact' || frame.phase === 'graph') && (
        <>
          <div className="small-label">
            当前前三名 <code>距离 ↑</code>
          </div>
          {frame.best.length ? (
            <RankList rank={frame.best} run={run} />
          ) : (
            <p className="empty-rank">等待比较第一条记录</p>
          )}
          <div className="data-row">
            已算距离{' '}
            <strong>
              {frame.visited.length} / {run.docs.length}
            </strong>
          </div>
          {frame.frontier && (
            <p className="frontier">
              待展开 ·{' '}
              {frame.frontier
                .map((id) => run.docs.find((d) => d.id === id)?.name ?? id)
                .join('、') || '无'}
            </p>
          )}
        </>
      )}
      {frame.phase === 'compare' && (
        <>
          <div className="small-label">
            图搜索返回 <code>距离 ↑</code>
          </div>
          <RankList rank={run.approx} run={run} />
          <div className="small-label">精确搜索前三名</div>
          <RankList rank={run.exact} run={run} />
        </>
      )}
    </div>
  )
}
const notes: Record<Phase, { title: string; body: string; extra: string }> = {
  encode: {
    title: '为什么先要向量化？',
    body: '数据库需要一种能计算的表示。这里给每个风味词分配两个数，查询和资料库都用同一张词表，分别对两个维度求均值。两个向量因此可以放进同一个空间。',
    extra:
      '教学词表让每个数字都能追溯。以常见的句向量模型为例，分词器先把文本转为 token ID，模型查出初始词向量，再用 Transformer 结合上下文更新表示。池化把多个 token 的表示合成定长向量，有些模型还会归一化。各维含义由训练学习，通常没有可直接命名的坐标轴。',
  },
  distance: {
    title: '怎样衡量两个点有多近？',
    body: '从查询点到资料点，先分别求两个坐标的差，再把差平方、相加、开根号。图上的直线就是这段欧氏距离，数值越小，排名越靠前。',
    extra:
      '这里的图直接使用参与计算的二维坐标，横纵单位长度相同。实际系统也可以使用余弦相似度或点积，具体选择要与向量模型匹配。',
  },
  exact: {
    title: '为什么要与每条资料比较？',
    body: '精确扫描依次读取文档向量，每算出一个距离，就把它与暂存的前三名比较。新的候选足够近时插入并移除末位。处理完最后一条，才得到这组数据的真实前三名。',
    extra:
      '入库时已经保存了每条资料的向量。查询只需要编码一次。同样的向量维数下，逐条扫描做的距离计算次数随资料数线性增加。',
  },
  graph: {
    title: '图索引为什么可能漏掉近邻？',
    body: '索引提前把资料点连成图。查询从入口开始，沿连边发现节点，并优先展开更靠近查询的候选。搜索预算决定最多给多少个不同的资料点计算距离。',
    extra:
      '虚线是课件预先给定的无向边，亮起的实线是这次发现新节点实际经过的边。入口固定，查询点没有索引边。本实验演示单层图上的有界搜索；完整 HNSW 还包含多层结构、建图及终止策略。',
  },
  compare: {
    title: '少算几次，代价是什么？',
    body: '精确检索给出对照答案。把图检索返回的三个 ID 与它求交集，再除以 3，就是 Recall@3。增加预算可以探索更多资料，也会增加距离计算次数。',
    extra:
      '用相同输入与相同距离函数重跑才能公平比较。这里统计计算次数，每一次都有对应记录；生产延迟还受维度、数据规模、内存与并发等因素影响。',
  },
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
  const first = (phase: Phase) => run.frames.findIndex((f) => f.phase === phase)
  const player = usePlayback(run.frames.length)
  const f = run.frames[player.index]
  const ch = chapters.find((c) => c.id === f.phase)!
  const ix = chapters.indexOf(ch)
  const note = notes[f.phase]
  const [mobileNav, setMobileNav] = useState(false)
  const [tab, setTab] = useState<'step' | 'params'>('step')
  const [draft, setDraft] = useState(parameters.query)
  const [inputError, setInputError] = useState('')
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
      <aside className="sidebar" aria-label="本篇导航">
        <div className="side-lab">
          <span className="mini-icon">
            <Icon name="lab" size={19} />
          </span>
          <strong>原理实验室</strong>
          <button
            aria-expanded={mobileNav}
            aria-label="展开或收起章节"
            className="mobile-nav"
            onClick={() => setMobileNav(!mobileNav)}
          >
            <span>{ch.label}</span>
            <Icon name="down" size={15} />
          </button>
        </div>
        <div className={'side-content ' + (mobileNav ? 'expanded' : '')}>
          <div className="side-label">实验章节</div>
          <nav className="chapters" aria-label="实验章节">
            {chapters.map((c, i) => (
              <button
                key={c.id}
                aria-current={c.id === f.phase ? 'step' : undefined}
                onClick={() => setPhase(c.id)}
              >
                <span className="chapter-no">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span>{c.label}</span>
                {c.id === f.phase && <Icon name="chevron" size={13} />}
              </button>
            ))}
          </nav>
          <div className="side-meta">
            <span className="side-label">本篇数据</span>
            <div>
              <Icon name="layers" size={16} />
              咖啡风味资料库
            </div>
            <small>{run.docs.length} 条文档 · 2 个维度</small>
            <div>
              <Icon name="target" size={16} />
              欧氏距离
            </div>
            <small>返回最近的 3 条记录</small>
          </div>
        </div>
      </aside>
      <main className="workbench">
        <div className="breadcrumb">
          <Icon name="book" size={14} /> 实验手册{' '}
          <Icon name="chevron" size={11} /> {lesson.category}{' '}
          <Icon name="chevron" size={11} />
          <span>{lesson.topic}</span>
        </div>
        <div className="intro">
          <div className="topic-tag">
            <i /> 向量检索实验
          </div>
          <h1>{lesson.title}</h1>
          <p>{lesson.summary}</p>
        </div>
        <div className="studio">
          <section className="canvas-card" aria-label="动画画布">
            <div className="panel-head">
              <h2>
                <Icon name="scan" size={19} /> 向量空间
              </h2>
              <span className={'ready ' + (player.playing ? 'running' : '')}>
                <i />
                {player.playing
                  ? '播放中'
                  : player.index === 0
                    ? '就绪'
                    : '已暂停'}
              </span>
            </div>
            <Space frame={f} run={run} />
            <div className="legend">
              <span>
                <i className="dot-doc" />
                文档
              </span>
              {f.phase === 'encode' && (
                <span>
                  <i className="square-term" />
                  词向量
                </span>
              )}
              <span>
                <i className="diamond" />
                查询
              </span>
              {f.phase !== 'encode' && (
                <span>
                  <i className="dot-hit" />
                  当前候选
                </span>
              )}
              {(f.phase === 'graph' || f.phase === 'compare') && (
                <>
                  <span>
                    <i className="dot-seen" />
                    已算距离
                  </span>
                  <span>
                    <i className="queue-ring" />
                    待展开
                  </span>
                  <span>
                    <i className="edge index-edge" />
                    索引边
                  </span>
                  <span>
                    <i className="edge walked-edge" />
                    已走边
                  </span>
                  {f.nextEdge && (
                    <span>
                      <i className="edge next-edge" />
                      加一次预算
                    </span>
                  )}
                </>
              )}
              {f.phase === 'compare' && (
                <span>
                  <i className="dot-miss" />
                  漏召回
                </span>
              )}
            </div>
            <Playback player={player} />
          </section>
          <section className="inspector">
            <div className="panel-head">
              <h2>
                <Icon name="terminal" size={18} /> 运行观察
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
                当前步骤
              </button>
              <button
                aria-pressed={tab === 'params'}
                onClick={() => {
                  player.seek(player.index)
                  setTab('params')
                }}
              >
                <Icon name="sliders" size={14} />
                实验参数
              </button>
            </div>
            {tab === 'step' ? (
              <Inspector frame={f} run={run} />
            ) : (
              <div className="inspector-body parameters">
                <h3>改变这次查询</h3>
                <label>
                  示例查询
                  <select
                    value={
                      parameters.queries.includes(parameters.query)
                        ? parameters.query
                        : ''
                    }
                    onChange={(e) => {
                      setDraft(e.target.value)
                      setInputError('')
                      change(e.target.value, parameters.budget)
                    }}
                  >
                    {!parameters.queries.includes(parameters.query) && (
                      <option value="">自定义查询</option>
                    )}
                    {parameters.queries.map((q) => (
                      <option key={q}>{q}</option>
                    ))}
                  </select>
                </label>
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    const value = draft.trim()
                    if (!tokenize(value).length) {
                      setInputError('没有匹配到风味词，请从下方词表选一个。')
                      return
                    }
                    setInputError('')
                    change(value, parameters.budget)
                    setTab('step')
                  }}
                >
                  <label>
                    自定义文本
                    <input
                      type="text"
                      maxLength={100}
                      value={draft}
                      onChange={(e) => {
                        setDraft(e.target.value)
                        setInputError('')
                      }}
                      aria-invalid={!!inputError}
                    />
                  </label>
                  <details>
                    <summary>可识别的风味词</summary>
                    <p>
                      {vocabulary.join('、')}
                      。词表外的字词跳过，重复出现的词按次数计入均值。
                    </p>
                  </details>
                  {inputError && <p role="alert">{inputError}</p>}
                  <button className="apply-query" type="submit">
                    运行此查询 <Icon name="arrow" size={13} />
                  </button>
                </form>
                <label htmlFor="budget">
                  图搜索预算{' '}
                  <output htmlFor="budget">{parameters.budget} 个节点</output>
                  <input
                    id="budget"
                    aria-label="图搜索预算"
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
                  每个新文档的距离只计算一次。预算越大，搜索能探索的节点越多。
                </p>
                <div className="budget-summary" aria-live="polite">
                  <strong>本次命中 {matches} / 3</strong>
                  <span>
                    距离计算 {run.visits} 次，精确扫描 {run.docs.length} 次
                  </span>
                  <span>
                    漏召回 ·{' '}
                    {run.frames
                      .at(-1)
                      ?.missed?.map(
                        (id) => run.docs.find((d) => d.id === id)!.name,
                      )
                      .join('、') || '无'}
                  </span>
                </div>
                <button className="text-action" onClick={() => setTab('step')}>
                  查看当前步骤 <Icon name="arrow" size={14} />
                </button>
              </div>
            )}
          </section>
        </div>
        <div className="below">
          <section className="notebook">
            <h2>
              <Icon name="book" size={17} /> 原理手记
            </h2>
            <h3>{note.title}</h3>
            <p>{note.body}</p>
            <details key={f.phase}>
              <summary>展开技术细节</summary>
              <p>{note.extra}</p>
            </details>
          </section>
          <section className="experiment">
            <h2>
              <Icon name="sliders" size={17} /> 动手实验
            </h2>
            {f.phase === 'compare' ? (
              <>
                <h3>图索引命中 {matches} / 3</h3>
                <p>
                  精确扫描计算 {run.docs.length} 次距离，图搜索计算 {run.visits}{' '}
                  次。调整预算，观察哪条记录被找回。
                </p>
              </>
            ) : (
              <>
                <h3>同一查询，换一种找法</h3>
                <p>
                  用精确扫描作基准，检查图索引省下几次比较，又漏掉了哪条记录。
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
              {f.phase === 'compare' ? '调整搜索预算' : '查看结果对照'}{' '}
              <Icon name="arrow" size={15} />
            </button>
          </section>
        </div>
        <details className="corpus">
          <summary>
            <span>
              <Icon name="layers" size={16} /> 查看资料库与文档向量
            </span>
            <span>{run.docs.length} 条</span>
          </summary>
          <table>
            <caption>
              每条资料将风味描述与向量一起入库。名称用于展示，风味描述参与编码。
            </caption>
            <thead>
              <tr>
                <th>文档</th>
                <th>风味描述</th>
                <th>坐标 · {run.axes.join(' / ')}</th>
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
