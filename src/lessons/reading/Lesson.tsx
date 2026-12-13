import { FirstGuess } from '../../ui/FirstGuess'
import { lessonLooks } from '../../content/reading/firstLook'
import { useLanguage } from '../../i18n/Language'
import { KnowledgeLinks } from '../../knowledge/KnowledgeLinks'
import { useLessonState } from '../../knowledge/useLessonState'
import { Playback, usePlayback } from '../../player/Playback'
import { Icon } from '../../ui/Icon'
import {
  courseName,
  outline,
  paperReadings,
  routeFor,
  transformerSections,
  transformerSeriesCount,
} from '../transformer/outline'
import { TransformerMobileOutline, TransformerOutline } from '../transformer/SeriesNav'
import type { LessonInfo } from '../registry'
import {
  papers,
  readingFrame,
  readingId,
  readingQuestions,
  samples,
  stopForQuestion,
  stops,
} from './route'
import './reading.css'

function SourceLink({ paper }: { paper: (typeof papers)[keyof typeof papers] }) {
  const { t } = useLanguage()
  return (
    <a className="reading-source" href={paper.href} target="_blank" rel="noreferrer">
      <span>{paper.title}</span>
      <small>
        {paper.name} · {t(...paper.section)} ↗
      </small>
    </a>
  )
}

function Tokens({ values }: { values: readonly string[] }) {
  return (
    <span className="reading-tokens">
      {values.map((v, i) => (
        <span key={i}>{v}</span>
      ))}
    </span>
  )
}

export default function PaperReading({ lesson }: { lesson: LessonInfo }) {
  const { t, locale } = useLanguage()
  const lang = locale === 'en' ? 0 : 1
  const [stop, setStop] = useLessonState('paper-stop', 0)
  const [sample, setSample] = useLessonState('translation', 0)
  const player = usePlayback(samples[sample].target.length + 1)
  const active = stops[stop]
  const { source, target, next, decoderInputs, step } = readingFrame(sample, player.index)
  const questions = readingQuestions(stop, sample, player.index)
  function selectStop(i: number) {
    player.seek(player.index)
    setStop(i)
  }
  const reference = [...target, 'EOS']
  const lastCore = outline[outline.length - 1]
  return (
    <div className="tf-layout">
      <TransformerOutline currentId={readingId} />
      <main className="reading-path">
        <TransformerMobileOutline currentValue="reading-path" />
        <div className="tf-crumb">
          <Icon name="book" size={16} />
          {courseName[locale]}
          <i /> {transformerSections.paper.name[locale]} ·{' '}
          {t(
            `Part ${outline.length + 1} of ${transformerSeriesCount}`,
            `第 ${outline.length + 1} 篇，共 ${transformerSeriesCount} 篇`,
          )}
        </div>
        <header className="reading-intro">
          <h1>{lesson.title}</h1>
          <p>{lesson.summary}</p>
        </header>
        <FirstGuess item={lessonLooks[lesson.id]} />
        <p className="reading-prereq">
          <a href="#before-transformer-examples">
            {t('New to sequence models? Start with word counts', '第一次接触序列模型？从词频开始补基础')} →
          </a>
        </p>
      <nav className="reading-stops" aria-label={t('Choose a paper', '选择论文')}>
        {stops.map((s, i) => (
          <button
            type="button"
            key={s.label}
            aria-pressed={stop === i}
            onClick={() => selectStop(i)}
          >
            <small>{s.year}</small>
            <strong>{s.label}</strong>
            <Icon name="arrow" size={16} />
          </button>
        ))}
      </nav>
      <section
        className="reading-work" data-experiment
        aria-label={t('Compare translation models', '对照翻译模型')}
      >
        <div className="reading-lab">
          <div className="reading-caption">
            <h2>{active.question[lang]}</h2>
            <label>
              {t('Sentence pair', '双语句对')}
              <select
                value={sample}
                onChange={(e) => {
                  player.seek(0)
                  setSample(Number(e.target.value))
                }}
              >
                {samples.map((s, i) => (
                  <option key={i} value={i}>
                    {s.source.join(' ')} → {s.target.join(' ')}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <figure className="reading-diagram">
            <figcaption data-step-cue>
              {active.label}
              <span>
                {t('Target step', '译文步骤')} {step} / {reference.length}
              </span>
            </figcaption>
            <div className="reading-track">
              <div className="reading-operation">
                {stop === 0 ? t('Encoder reads', '编码器读取') : t('Source positions', '原文位置')}
              </div>
              <Tokens values={stop === 0 ? [...source].reverse().concat('EOS') : source} />
              <small>
                {stop === 0
                  ? t(
                      'Read the original backwards, as in the 2014 experiment. EOS is a sign saying “end of sentence”.',
                      '和 2014 年的实验一样，从最后一个词倒着读。EOS 是“这句话结束了”的标记。',
                    )
                  : stop === 1
                    ? t(
                        'Read once from each end. At every word, staple the two notes together so it can keep clues from both sides.',
                        '从两头各读一遍。每个词都把两趟的笔记订在一起，这样就能保留左右两边的线索。',
                      )
                    : t(
                        'Every source word can look directly at every other source word. That exchange is encoder self-attention.',
                        '每个原词都能直接参考原句里的其他词。这种互相看就是编码器里的自注意力。',
                      )}
              </small>
            </div>
            <div className="reading-track">
              <div className="reading-operation">
                {t('Source information at the decoder', '解码器能读取的原文信息')}
              </div>
              <Tokens
                values={
                  stop === 0
                    ? ['v']
                    : source.map((_, i) => (stop === 1 ? 'h' : 'H') + '[' + (i + 1) + ']')
                }
              />
              <small>
                {stop === 0
                  ? t(
                      `The reader packs all ${source.length} words into one note, v. The writer (decoder) gets this note at the start. It stays the same size even for a longer sentence.`,
                      `读原文的人把 ${source.length} 个词压进一份笔记 v，交给负责写译文的解码器作为起点。换更长的句子，笔记容量也一样。`,
                    )
                  : stop === 1
                    ? t(
                        `The last writing step left a memory. Use it to score all ${source.length} notes. Give more of the blend to notes with higher scores. The shares can change at every step.`,
                        `拿上一步写译文时留下的记忆给这 ${source.length} 份笔记打分。混合时，得分高的多取一些。每写一个词都可以重新分配份额。`,
                      )
                    : t(
                        'The writer asks a question (query). Each source note offers a label to match (key) and information to pass on (value). Reading across the two languages is cross-attention.',
                        '写译文时提出问题（查询），原文每份笔记提供可匹配的标签（键）和可取用的内容（值）。这样从译文回看原文叫交叉注意力。',
                      )}
              </small>
            </div>
            <div className="reading-track reading-step" key={stop + '/' + sample + '/' + step}>
              <div className="reading-operation">
                {t('Visible target prefix', '能看到的译文前缀')}
              </div>
              <div className="reading-predict">
                <Tokens values={decoderInputs} />
                <span aria-hidden="true">→</span>
                <b>{next}</b>
              </div>
              <small>
                {next === 'EOS'
                  ? t(
                      `${target.length} French words + one stop sign = ${step} choices. The writer stops when it chooses EOS.`,
                      `${target.length} 个法语词，再加 1 个停止信号，共做 ${step} 次选择。选中 EOS，翻译器才停笔。`,
                    )
                  : t(
                      `BOS means start. Only ${step - 1} French words are visible so far. “${next}” is the answer on the sheet. Advance one step to move it into view.`,
                      `BOS 表示开始。现在只露出 ${step - 1} 个法语词。右边的 ${next} 是这一步的参考答案。往前走一步，它才会移到左边成为提示。`,
                    )}
              </small>
            </div>
          </figure>
          <Playback player={player} />
          <p className="reading-reference">
            {t('Reference translation', '参考译文')} <strong>{target.join(' ')}</strong>
          </p>
        </div>
        <aside className="reading-notes">
          <h2>{t('In the paper', '回到原论文')}</h2>
          <SourceLink paper={active.paper} />
          <p>{active.task[lang]}</p>
          <h3>{t('Check your understanding', '读完怎样自测')}</h3>
          <p>{active.next[lang]}</p>
          {stop === 0 && (
            <a className="reading-inline" href="#before-transformer-translation">
              {t('Run the fixed-state translator', '运行定长状态翻译器')} →
            </a>
          )}
          {stop === 1 && (
            <a className="reading-inline" href="#before-transformer-alignment">
              {t('Calculate three alignment weights', '计算三个位置的对齐权重')} →
            </a>
          )}
          {stop === 2 && (
            <a className="reading-inline" href="#transformer-paper">
              {t(
                'Trace a word through the original Transformer',
                '跟着一个译词走过原版 Transformer',
              )}{' '}
              →
            </a>
          )}
        </aside>
      </section>
      <KnowledgeLinks
        origin={readingId}
        questions={questions}
        locate={(id) => {
          const i = stopForQuestion(id, sample, player.index)
          if (i >= 0) selectStop(i)
        }}
      />
      {stop === 1 && (
        <section className="reading-extra">
          <h2>{t('Optional bridge · Luong global attention', '按需选读 · Luong 全局注意力')}</h2>
          <p>
            {t(
              'If dot-product scoring is unfamiliar, compare dot and general with the same source states. Bahdanau queries with the previous decoder state. In Luong’s global model the current decoder state queries all source positions.',
              '同样是给每个原词打分，拿哪份笔记去比？Bahdanau 用译文上一步的记忆，Luong 用当前这一步的记忆。再对照 dot 和 general，看看换一种打分办法会怎样。',
            )}
          </p>
          <SourceLink paper={papers.luong} />
        </section>
      )}
      {stop === 2 && (
        <section className="reading-extra">
          <h2>{t('Read the rest of the Transformer', '继续读 Transformer 原论文')}</h2>
          <ol className="reading-sections">
            {[
              [
                '#transformer-paper/architecture/self-attention',
                '§3.2',
                'Track Q, K and V',
                '追踪 Q、K、V 的来源',
              ],
              [
                '#transformer-paper/architecture/blueprint',
                '§3.1–3.5',
                'Put attention back into the stacks',
                '把注意力装回编码器与解码器',
              ],
              [
                '#transformer-paper/complexity',
                '§4',
                'Compare path length and parallel work',
                '比较信息路径长度与并行计算',
              ],
              ['#transformer-paper/training', '§5', 'Follow one training update', '跟一次训练更新'],
              ['#transformer-paper/evidence', '§6', 'Interpret the experiments', '读懂实验结果'],
            ].map(([href, section, en, zh]) => (
              <li key={href}>
                <a href={href}>
                  <small>{section}</small>
                  {t(en, zh)} →
                </a>
              </li>
            ))}
          </ol>
          <a
            className="reading-inline"
            href="https://github.com/WizStriver/how-it-runs/blob/main/src/knowledge/attention-probe.ts"
            target="_blank"
            rel="noreferrer"
          >
            {t(
              'Inspect the two-head calculation behind the mask test',
              '查看遮罩实验里两个头的计算源码',
            )}{' '}
            ↗
          </a>
          <details>
            <summary>
              {t('When you reach Add & Norm or the annotated code', '读到 Add & Norm 或对照代码时')}
            </summary>
            <p>
              {t(
                'Trace one shared input through both orders. The paper normalizes after adding the branch. Harvard’s SublayerConnection normalizes the branch input before the addition.',
                '用同一行输入对照两种次序。原论文先把子层输出加回输入再归一化；Harvard 的 SublayerConnection 先归一化分支输入，再做残差相加。',
              )}
            </p>
            <a className="reading-inline" href="#transformer-paper/norm-order">
              {t('Compare the two computations', '运行两种次序的对照实验')} →
            </a>
            <SourceLink paper={papers.resnet} />
            <SourceLink paper={papers.layerNorm} />
            <SourceLink paper={papers.annotated} />
          </details>
        </section>
      )}
      <footer className="reading-foot">
        <a href={'#' + routeFor(lastCore.slug)}>
          ← {t('Previous lesson', '上一篇')} · {lastCore.short[locale]}
        </a>
        {stop < 2 ? (
          <button
            type="button"
            onClick={() => {
              selectStop(stop + 1)
              document.querySelector('.reading-stops')?.scrollIntoView({ block: 'start' })
            }}
          >
            {t('Continue to', '继续读')} {stops[stop + 1].label} →
          </button>
        ) : (
          <a href={'#' + paperReadings[1].id}>
            {t('Next lesson', '下一篇')} · {paperReadings[1].short[locale]} →
          </a>
        )}
      </footer>
      </main>
    </div>
  )
}
