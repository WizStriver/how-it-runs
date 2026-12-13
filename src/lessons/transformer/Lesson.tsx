import { Derivation } from './Derivation'
import { FirstGuess } from '../../ui/FirstGuess'
import { lessonLooks } from '../../content/language/firstLook'
import { useMemo } from 'react'
import { KnowledgeLinks } from '../../knowledge/KnowledgeLinks'
import { useLessonState } from '../../knowledge/useLessonState'
import { transformerQuestionSets } from './questions'
import { useLanguage } from '../../i18n/Language'
import { Playback, usePlayback } from '../../player/Playback'
import { Icon } from '../../ui/Icon'
import type { LessonInfo } from '../registry'
import { AttentionScene, BlockScene } from './AttentionScenes'
import { ArchitectureScene } from './ArchitectureScene'
import { EmbeddingScene, projectionCells, QueryScene, TokenScene } from './InputScenes'
import { GenerationScene, LearningScene } from './OutputScenes'
import { defaultPrompts, forward, vocab } from './model'
import { ReadingNote, Recap } from './ReadingNote'
import {
  courseName,
  outline,
  paperReadings,
  routeFor,
  transformerSections,
  transformerSeriesCount,
} from './outline'
import { TransformerMobileOutline, TransformerOutline } from './SeriesNav'
import { stories } from './story'
import './course.css'

const examples = [
  ...defaultPrompts.map((tokens) => tokens.join(' ')),
  'the dog sat',
]
const exampleKey = 'how-it-runs.transformer.example'
function initialExample() {
  try {
    const saved = sessionStorage.getItem(exampleKey)
    if (saved && examples.includes(saved)) return saved
  } catch {
    /* Examples also work without browser storage. */
  }
  return examples[0]
}

export default function TransformerLesson({ lesson }: { lesson: LessonInfo }) {
  const { locale, t } = useLanguage()
  const part = outline.findIndex((entry) => routeFor(entry.slug) === lesson.id)
  const chapter = outline[part],
    topic = chapter.slug,
    story = stories[topic]
  const player = usePlayback(story.steps.length)
  const [example, setExample] = useLessonState('example', initialExample)
  const [row, setRow] = useLessonState('row', 1),
    [keyIndex, setKeyIndex] = useLessonState('keyIndex', 0),
    [head, setHead] = useLessonState('head', 0)
  const [selected, setSelected] = useLessonState(topic === 'queries' ? 'projection-cell' : null, 0)
  const [positions, setPositions] = useLessonState('positions', true)
  const [temperature, setTemperature] = useLessonState('temperature', 1),
    [sampling, setSampling] = useLessonState('sampling', false),
    [draw, setDraw] = useLessonState('draw', 0.5)
  const [target, setTarget] = useLessonState('target', 5),
    [rate, setRate] = useLessonState('rate', 1)
  const tokens = useMemo(() => example.split(' '), [example])
  const run = useMemo(() => forward(tokens, positions), [tokens, positions])
  const step = player.index,
    current = story.steps[step]
  // Keep one source for the operation, its operands and the selected figure cell.
  const [operations, setOperations] = useLessonState<Record<number, number>>('operations', {})
  const inspected = operations[step] ?? (topic === 'learning' && step !== 1 ? target : 0)
  const props = {
    run, tokens, step, row, head, inspected,
    keyIndex: topic === 'attention' && step === 2 ? Math.min(row, keyIndex) : keyIndex,
  }
  const cells = topic === 'queries' && step <= 1 ? projectionCells(props) : []
  const cell = cells[selected]
  const questions = transformerQuestionSets[topic]
  const contextAt = (index: number) => ({
    ...props, topic, step: index, temperature, sampling, draw, target, rate,
  })
  function locateConcept(id: string) {
    const match = questions.locate(id, story.steps.length, contextAt)
    if (match >= 0) player.seek(match)
  }
  const scenes = {
    tokens: <TokenScene {...props} />,
    embeddings: <EmbeddingScene {...props} />,
    queries: <QueryScene {...props} cells={cells} selected={selected} choose={setSelected} />,
    attention: <AttentionScene {...props} selectRow={setRow} />,
    block: <BlockScene {...props} />,
    generation: (
      <GenerationScene
        {...props}
        temperature={temperature}
        sampling={sampling}
        draw={draw}
      />
    ),
    learning: <LearningScene {...props} target={target} rate={rate} />,
    architectures: <ArchitectureScene {...props} />,
  }
  function changeExample(value: string) {
    setExample(value)
    try {
      sessionStorage.setItem(exampleKey, value)
    } catch {
      /* Keep the in-memory selection. */
    }
  }
  const rowOptions = tokens.map((word, i) => (
    <option key={i} value={i}>
      {i} ·{' '}
      {topic === 'architectures' && step >= 2
        ? ['⟨start⟩', 'le', tokens.includes('dog') ? 'chien' : 'chat'][i]
        : word}
    </option>
  ))
  const next = outline[part + 1],
    prev = outline[part - 1]
  const hasReader = topic !== 'generation' && topic !== 'learning'
  const sources =
    topic === 'learning' || topic === 'generation'
      ? {
          url: 'https://huggingface.co/docs/transformers/en/tasks/language_modeling',
          label: t('Causal language modeling', '因果语言建模'),
        }
      : {
          url: 'https://arxiv.org/html/1706.03762',
          label: t(
            'Attention Is All You Need · original paper',
            '《Attention Is All You Need》原始论文',
          ),
        }
  return (
    <div className="tf-layout">
      <TransformerOutline currentId={lesson.id} />
      <main className="tf-main">
        <TransformerMobileOutline currentValue={topic} />
        <div className="tf-crumb">
          <Icon name="layers" size={16} />
          {courseName[locale]}
          <i /> {transformerSections.core.name[locale]} ·{' '}
          {t(
            `Part ${part + 1} of ${transformerSeriesCount}`,
            `第 ${part + 1} 篇，共 ${transformerSeriesCount} 篇`,
          )}
        </div>
        <h1>{lesson.title}</h1>
        <p className="tf-intro">{lesson.summary}</p>
        <FirstGuess item={lessonLooks[lesson.id]} />
        {part === 0 && (
          <p className="tf-prerequisite">
            <a href="#before-transformer-examples">
              {t(
                'New to deep learning? Start with seven prerequisite experiments →',
                '第一次接触深度学习？从七篇前置实验开始 →',
              )}
            </a>
          </p>
        )}
        <div className="tf-workbench" data-experiment>
          <section
            className="tf-lab"
            aria-label={t('Interactive diagram', '交互演示')}
          >
            <div className="tf-lab-head">
              <span>
                <Icon name="lab" />
                {chapter.short[locale]}
              </span>
              <small>
                {player.playing
                  ? t('Playing', '播放中')
                  : t('Paused', '已暂停')}
              </small>
            </div>
            <div className="tf-stage">
              <div className="tf-stage-heading">
                <span>
                  {String(step + 1).padStart(2, '0')} /{' '}
                  {String(story.steps.length).padStart(2, '0')}
                </span>
                <h2>{current.title[locale]}</h2>
              </div>
              <div className="tf-scene" key={step} onClickCapture={() => player.playing && player.seek(step)}>
                <Derivation {...props} {...{ topic, positions, draw, temperature, sampling, target, rate }}
                  setRow={setRow} setKeyIndex={setKeyIndex}
                  inspect={index => setOperations(prev => ({ ...prev, [step]: index }))} />
                {scenes[topic]}
              </div>
            </div>
            <Playback player={player} />
            <nav
              className="tf-steps"
              aria-label={t('Steps in this lesson', '本篇步骤')}
            >
              {story.steps.map((frame, i) => (
                <button
                  key={i}
                  aria-current={i === step ? 'step' : undefined}
                  onClick={() => player.seek(i)}
                >
                  <span>{i + 1}</span>
                  {frame.title[locale]}
                </button>
              ))}
            </nav>
          </section>
          <aside
            className="tf-inspector"
            aria-label={t('Step inspector', '步骤观察栏')}
          >
            <h2>
              <Icon name="scan" />
              {t('What just happened?', '这一步发生了什么？')}
            </h2>
            <p className="tf-explanation" data-step-cue>
              {current.body[locale]}
              {cell && <strong className="tf-cell-note">
                {t(
                  `Head ${head + 1} · “${cell.word}” at position ${cell.source}. The four products give ${cell.name} ≈ ${cell.value}.`,
                  `头 ${head + 1} · 位置 ${cell.source} 的 ${cell.word}。四个乘积相加，得到 ${cell.name} ≈ ${cell.value}。`,
                )}
              </strong>}
            </p>
            <fieldset onChangeCapture={() => player.playing && player.seek(step)}>
              <legend>
                <Icon name="sliders" size={16} />
                {t('Run the experiment', '动手试一试')}
              </legend>
              <label>
                {t('Example sentence', '示例句子')}
                <select
                  value={example}
                  onChange={(e) => changeExample(e.target.value)}
                >
                  {examples.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              {hasReader && (topic !== 'tokens' || step > 0) && (
                <label>
                  {topic === 'architectures' && step >= 2
                    ? t('Target reader', '译文读取位置')
                    : t('Reading position', '读取位置')}
                  <select
                    value={row}
                    onChange={(e) => setRow(Number(e.target.value))}
                  >
                    {rowOptions}
                  </select>
                </label>
              )}
              {topic === 'embeddings' && step > 0 && (
                <label className="tf-check">
                  <input
                    type="checkbox"
                    checked={positions}
                    onChange={(e) => setPositions(e.target.checked)}
                  />
                  {t('Include position signal', '加入位置信号')}
                </label>
              )}
              {(topic === 'queries' || topic === 'attention') && (
                <label>
                  {t('Attention head', '注意力头')}
                  <select
                    value={head}
                    onChange={(e) => setHead(Number(e.target.value))}
                  >
                    <option value="0">{t('Head 1', '头 1')}</option>
                    <option value="1">{t('Head 2', '头 2')}</option>
                  </select>
                </label>
              )}
              {topic === 'queries' && step > 0 && (
                <label>
                  {t('Candidate key', '候选键的位置')}
                  <select
                    value={keyIndex}
                    onChange={(e) => setKeyIndex(Number(e.target.value))}
                  >
                    {rowOptions}
                  </select>
                </label>
              )}
              {topic === 'generation' && step > 0 && (
                <>
                  <label>
                    {t('Temperature', '温度')}{' '}
                    <span className="tf-setting-value" aria-hidden="true">
                      {temperature}
                    </span>
                    <input
                      type="range"
                      aria-label={t('Temperature', '温度')}
                      min=".25"
                      max="2"
                      step=".25"
                      value={temperature}
                      onChange={(e) => setTemperature(Number(e.target.value))}
                    />
                  </label>
                  {step >= 2 && (
                    <label>
                      {t('Decoding rule', '解码规则')}
                      <select
                        value={sampling ? 'sample' : 'greedy'}
                        onChange={(e) =>
                          setSampling(e.target.value === 'sample')
                        }
                      >
                        <option value="greedy">{t('Greedy', '贪心')}</option>
                        <option value="sample">{t('Sample', '采样')}</option>
                      </select>
                    </label>
                  )}
                  {step >= 2 && sampling && (
                    <label>
                      {t('Sampling draw', '抽样数')}{' '}
                      <span className="tf-setting-value" aria-hidden="true">
                        {draw.toFixed(2)}
                      </span>
                      <input
                        type="range"
                        aria-label={t('Sampling draw', '抽样数')}
                        min="0"
                        max=".99"
                        step=".01"
                        value={draw}
                        onChange={(e) => setDraw(Number(e.target.value))}
                      />
                    </label>
                  )}
                </>
              )}
              {topic === 'learning' && (
                <>
                  <label>
                    {t('Observed target', '实际目标词元')}
                    <select
                      value={target}
                      onChange={(e) => {
                      setOperations({})
                      setTarget(Number(e.target.value))
                    }}
                    >
                      {vocab.map((w, i) => (
                        <option value={i} key={w}>
                          {w}
                        </option>
                      ))}
                    </select>
                  </label>
                  {step >= 2 && (
                    <label>
                      {t('Learning rate', '学习率')}{' '}
                      <span className="tf-setting-value" aria-hidden="true">
                        {rate}
                      </span>
                      <input
                        type="range"
                        aria-label={t('Learning rate', '学习率')}
                        min="0"
                        max="2"
                        step=".25"
                        value={rate}
                        onChange={(e) => setRate(Number(e.target.value))}
                      />
                    </label>
                  )}
                </>
              )}
            </fieldset>
            <ReadingNote topic={topic} />
          </aside>
        </div>
        <KnowledgeLinks origin={lesson.id} questions={questions.at(contextAt(step))} locate={locateConcept} />
        <section className="tf-checkpoint">
          <div>
            <Icon name="target" />
            <h2>{t('Check your understanding', '检验你的理解')}</h2>
          </div>
          <p>{story.question[locale]}</p>
          <details>
            <summary>{t('Reveal the explanation', '查看答案与原因')}</summary>
            <p>{story.answer[locale]}</p>
          </details>
        </section>
        {topic === 'architectures' && step === story.steps.length - 1 && (
          <Recap run={run} tokens={tokens} />
        )}
        <p className="tf-model-note">
          {t(
            'Model notes: six vocabulary entries, four coordinates, two heads and one decoder block with fixed teaching weights. Displayed numbers are rounded.',
            '模型说明：词表有六项，每个词元四个坐标，两个头、一个解码器层，使用固定的教学权重。界面数字经过四舍五入。',
          )}{' '}
          <a href={sources.url} target="_blank" rel="noreferrer">
            {sources.label} ↗
          </a>
        </p>
        <nav
          className="tf-chapter-links"
          aria-label={t('Continue the series', '系列翻篇')}
        >
          {prev && (
            <a href={'#' + routeFor(prev.slug)}>
              ← {t('Previous lesson', '上一篇')} · {prev.short[locale]}
            </a>
          )}
          {next ? (
            <a href={'#' + routeFor(next.slug)}>
              {t('Next lesson', '下一篇')} · {next.short[locale]} →
            </a>
          ) : (
            <a href={'#' + paperReadings[0].id}>
              {t(
                `Continue to ${transformerSections.paper.name.en}`,
                `进入${transformerSections.paper.name['zh-CN']}`,
              )}{' '}
              · {paperReadings[0].short[locale]} →
            </a>
          )}
        </nav>
      </main>
    </div>
  )
}
