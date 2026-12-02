import { useCallback, useId, useState } from 'react'
import { useLanguage } from '../../i18n/Language'
import { Playback, usePlayback } from '../../player/Playback'
import type { Pair } from './types'
import {
  adjectives, prefix, sourcePhrases, traceJourney,
  type Coordinates, type JourneyChoice, type JourneyProgress,
} from './journey-model'
import './journey.css'

type Trace = ReturnType<typeof traceJourney>
type Translate = (english: string, chinese: string) => string
type Mark = { name: string; value: string; dim?: boolean }
type Wire = { from: number; to: number; weight: number; blocked?: boolean }
type Scene = {
  title: string; detail: string; left: string; right: string
  inputs: Mark[]; outputs: Mark[]; wires: Wire[]; application: Pair
}

const num = (n: number) => n.toFixed(2).replace(/\.00$/, '')
const vec = (v: Coordinates) => '[' + v.map(num).join(', ') + ']'
const pct = (n: number) => (100 * n).toFixed(1) + '%'
const coordinate = (name: string, v: Coordinates) => ({ name, value: vec(v) })

export const journeyQuestions: readonly { id: string; ask: Pair }[] = [
  { id: 'lookup', ask: ['How does a word select one row of numbers?', '一个词怎样选中一行数字？'] },
  { id: 'mix', ask: ['How can two input rows make one memory row?', '两行输入怎样混成一行记忆？'] },
  { id: 'dot', ask: ['How does the decoder compare two visible rows, coordinate by coordinate?', '解码器怎样逐个坐标比较可见的两行？'] },
  { id: 'mix', ask: ['How do weights turn the two source rows into one answer?', '权重怎样把源句的两行合成一个回答？'] },
  { id: 'probability', ask: ['How do raw scores become probabilities that add to one?', '两个原始分数怎样变成总和为一的概率？'] },
  { id: 'architecture', ask: ['Where does the chosen word go before the next prediction?', '预测下一个词前，刚选出的词会送到哪里？'] },
]

const steps: readonly Pair[] = [
  ['Look up', '查表'], ['Encode', '编码'], ['Mask', '遮挡'],
  ['Read source', '读源句'], ['Predict', '预测'], ['Append', '接词'],
]

function describe(run: Trace, t: Translate): Scene[] {
  const [color, ink] = run.source
  const [first, second] = run.encoded
  const memory = t('Memory', '记忆')
  const weights = run.cross.weights.map(pct)
  const encoderRow = first.weights.map(pct)
  const score = num(4 / Math.SQRT2)
  const chance = run.chances.map(pct)
  const finalWord = 'encre ' + run.word
  return [
    {
      title: t('Give each word two numbers', '给每个词查出两个数'),
      detail: t('Each word selects its own row in a small table. Switch the English color above and watch which row changes.', '每个词都在一张小表里选中自己的一行。切换上方的英文颜色词，看看哪一行变了。'),
      left: t('English input', '英文输入'), right: t('Input coordinates', '输入坐标'),
      inputs: run.source.map(name => ({ name, value: t('source word', '源词') })),
      outputs: run.inputs.map((v, i) => coordinate(run.source[i], v)),
      wires: [{ from: 0, to: 0, weight: 1 }, { from: 1, to: 1, weight: 1 }],
      application: [`The lookup table maps “${color}” to ${vec(run.inputs[0])} and “ink” to ${vec(run.inputs[1])}.`, `查表后，“${color}”对应 ${vec(run.inputs[0])}，“ink”对应 ${vec(run.inputs[1])}。`],
    },
    {
      title: t('Let each English word read both words', '让每个英文词都读一遍源句'),
      detail: t(`For the first memory row, take ${encoderRow[0]} of “${color}” and ${encoderRow[1]} of “ink”. The second row computes its own blend. Thicker lines carry more weight.`, `第一行记忆取“${color}”的 ${encoderRow[0]} 和“ink”的 ${encoderRow[1]}。第二行自己计算比例。线越粗，权重越大。`),
      left: t('Input coordinates', '输入坐标'), right: t('Encoder memory', '编码器记忆'),
      inputs: run.inputs.map((v, i) => coordinate(run.source[i], v)),
      outputs: run.encoded.map((row, i) => coordinate(memory + ' ' + (i + 1), row.value)),
      wires: run.encoded.flatMap((row, to) => row.weights.map((weight, from) => ({ from, to, weight }))),
      application: [`Multiply the two input rows by ${encoderRow[0]} and ${encoderRow[1]} and add each coordinate. Memory 1 becomes ${vec(first.value)}.`, `两行输入分别乘 ${encoderRow[0]} 和 ${encoderRow[1]}，再逐坐标相加，得到记忆 1 的 ${vec(first.value)}。`],
    },
    {
      title: t('Hide the answer from the decoder', '把要猜的词挡在解码器外面'),
      detail: t('The given French prefix is “encre” (ink). While training, the target is shifted one slot right and future slots are masked. Here the decoder may read the start marker and “encre”. At generation, the later word does not exist yet.', '给定的法文开头是 encre（墨水）。训练时，目标词序列右移一格，后面的位置被遮住。这里能读到起始标记和 encre。真正生成时，后一个词还没出现。'),
      left: t('Target positions', '目标词位置'), right: t('Decoder state', '解码器状态'),
      inputs: [
        { name: prefix[0], value: vec([0, 0]) }, { name: prefix[1], value: vec([0, 2]) },
        { name: t('Future slot', '未来位置'), value: t('× masked', '× 已遮挡'), dim: true },
      ],
      outputs: [coordinate(t('Query', '查询'), run.decoder.value)],
      wires: [...run.decoder.weights.map((weight, from) => ({ from, to: 0, weight })), { from: 2, to: 0, weight: 0, blocked: true }],
      application: [`The active row [0, 2] gives dot products 0 and 4 with the start marker and “encre”. Dividing by √2 gives 0 and ${score}. The future slot gets zero weight.`, `当前行 [0, 2] 与起始标记、encre 分别点乘得到 0 和 4。除以 √2 得 0 和 ${score}，未来位置权重为零。`],
    },
    {
      title: t('Ask the encoder what the color was', '向编码器询问颜色'),
      detail: t(`The decoder supplies the query ${vec(run.decoder.value)}. The two encoder rows supply both keys for matching and values to mix. Their shares are ${weights[0]} and ${weights[1]}.`, `查询 ${vec(run.decoder.value)} 来自解码器。编码器的两行分别提供用于匹配的键和用于混合的值，两行所占权重为 ${weights[0]} 和 ${weights[1]}。`),
      left: t('Source keys and values', '源句的键和值'), right: t('Cross-attention output', '跨注意力输出'),
      inputs: [coordinate(memory + ' 1', first.value), coordinate(memory + ' 2', second.value)],
      outputs: [coordinate(t('Source mix', '源句混合值'), run.cross.value)],
      wires: run.cross.weights.map((weight, from) => ({ from, to: 0, weight })),
      application: [`Take ${weights[0]} of ${vec(first.value)} and ${weights[1]} of ${vec(second.value)}. Adding coordinate by coordinate gives ${vec(run.cross.value)}.`, `取 ${vec(first.value)} 的 ${weights[0]} 和 ${vec(second.value)} 的 ${weights[1]}，按坐标相加得到 ${vec(run.cross.value)}。`],
    },
    {
      title: t('Turn the color signal into a prediction', '把颜色信号换算成预测'),
      detail: t(`Call the first coordinate c = ${num(run.cross.value[0])}. Our two output scores are 3c and −3c. Softmax turns them into shares of one total. Try the other English color at this step.`, `令第一个坐标 c = ${num(run.cross.value[0])}。两个输出分数分别是 3c 和 −3c。Softmax 把它们变成总和为一的份额。试试在这一步切换英文颜色词。`),
      left: t('Source signal', '源句信号'), right: t('French candidates', '法文候选'),
      inputs: [coordinate(t('Source mix', '源句混合值'), run.cross.value)],
      outputs: adjectives.map((name, i) => ({ name, value: num(run.logits[i]) + ' → ' + chance[i] })),
      wires: run.chances.map((weight, to) => ({ from: 0, to, weight })),
      application: [`Softmax exponentiates scores ${num(run.logits[0])} and ${num(run.logits[1])} and divides each by the sum. After rounding, rouge gets ${chance[0]} and bleue gets ${chance[1]}.`, `把 ${num(run.logits[0])} 和 ${num(run.logits[1])} 分别取指数，再各自除以指数的总和。舍入后 rouge 为 ${chance[0]}，bleue 为 ${chance[1]}。`],
    },
    {
      title: t('Add the winning word to the prefix', '把选中的词接到译文后面'),
      detail: t(`Of the two allowed adjectives, “${run.word}” has the higher probability. Append it to the supplied prefix. A full decoder repeats this process until it emits its stop token.`, `在两个候选形容词中，“${run.word}”的概率更高。把它接到给定开头之后。完整解码器会重复这个过程，直到生成结束标记。`),
      left: t('Available words', '已有的词'), right: t('Updated prefix', '新的译文开头'),
      inputs: [{ name: prefix[1], value: t('given', '已给定') }, { name: run.word, value: chance[run.winner] }],
      outputs: [{ name: finalWord, value: t('next decoder input', '下一轮解码输入') }],
      wires: [{ from: 0, to: 0, weight: 1 }, { from: 1, to: 0, weight: 1 }],
      application: [`The decoder appends “${run.word}”. Its next target prefix will be “${finalWord}”, with the same encoded English input.`, `解码器接上“${run.word}”。下一轮目标输入就是“${finalWord}”，英文源句的编码保持相同。`],
    },
  ]
}

function SignalDiagram({ scene }: { scene: Scene }) {
  const y = (i: number, n: number) => 100 * (i + 0.5) / n
  function column(label: string, marks: Mark[]) {
    return <div className="journey-column">
      <div className="journey-lane-title">{label}</div>
      <div className="journey-marks">{marks.map(mark => <div key={mark.name} className={'journey-mark' + (mark.dim ? ' is-masked' : '')}>
        <strong>{mark.name}</strong><span>{mark.value}</span>
      </div>)}</div>
    </div>
  }
  return <div className="journey-diagram">
    {column(scene.left, scene.inputs)}
    <div className="journey-wiring" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        {scene.wires.map(w => {
          const a = y(w.from, scene.inputs.length), b = y(w.to, scene.outputs.length)
          const path = `M 0 ${a} C 48 ${a}, 52 ${b}, 100 ${b}`
          return <g key={w.from + '-' + w.to} className={w.blocked ? 'is-blocked' : undefined}>
            <path className="journey-line" d={path} strokeWidth={1 + 5 * w.weight} />
            {!w.blocked && <path className="journey-pulse" d={path} pathLength="100" />}
          </g>
        })}
      </svg>
    </div>
    {column(scene.right, scene.outputs)}
  </div>
}

interface Props {
  progress?: JourneyProgress
  onProgress?(progress: JourneyProgress): void
  onExplore(id: string, ask: Pair, application: Pair): void
}

export function Journey({ onExplore, progress, onProgress }: Props) {
  const { t } = useLanguage()
  const [local, setLocal] = useState<JourneyProgress>(progress ?? { choice: 0, frame: 0 })
  const controlled = progress !== undefined && onProgress !== undefined
  const { choice, frame } = controlled ? progress : local
  const save = useCallback((next: JourneyProgress) => {
    if (!controlled) setLocal(next)
    onProgress?.(next)
  }, [controlled, onProgress])
  const seek = useCallback((next: number) => save({ choice, frame: next }), [choice, save])
  const player = usePlayback(steps.length, 0, { index: frame, seek })
  const run = traceJourney(choice)
  const scene = describe(run, t)[player.index]
  const question = journeyQuestions[player.index]
  const heading = useId()
  return <section className="paper-journey" aria-labelledby={heading}>
    <div className="journey-head">
      <h3 id={heading}>{t('Where did the French adjective come from?', '法文译句里的颜色词是从哪里来的？')}</h3>
      <p>{t('Start with “encre” (ink) already written. Follow one adjective through a hand-set, two-coordinate model with one attention head and two possible outputs.', '假设法文译句已写出 encre（墨水）。在这个手工设定的微型模型中，每个词有两个坐标、注意力只有一个头，接下来有两个候选形容词。')}</p>
      <div className="journey-switch" role="group" aria-label={t('English source phrase', '英文源句')}>
        <span>{t('English input', '英文输入')}</span>
        {sourcePhrases.map((phrase, i) => <button key={phrase} type="button" aria-pressed={i === choice} onClick={() => { player.seek(player.index); save({ choice: i as JourneyChoice, frame }) }}>{phrase}</button>)}
      </div>
    </div>
    <div className="journey-board">
      <div className="journey-track" role="group" aria-label={t('Translation steps', '翻译步骤')}>
        {steps.map((pair, i) => <button key={pair[0]} type="button" aria-current={i === player.index ? 'step' : undefined} onClick={() => player.seek(i)}>
          <span className="journey-number">{i + 1}</span>{t(...pair)}
        </button>)}
      </div>
      <div key={player.index + '-' + choice} className="journey-scene">
        <h4>{scene.title}</h4>
        <SignalDiagram scene={scene} />
        <p>{scene.detail}</p>
        {player.index > 0 && player.index < 5 && <details className="journey-weights">
          <summary>{t('Inspect each connection', '查看每条连线的数值')}</summary>
          <ul>{scene.wires.map(wire => <li key={wire.from + '-' + wire.to}>
            <span>{scene.inputs[wire.from].name} → {scene.outputs[wire.to].name}</span>
            <b>{pct(wire.weight)}</b>
          </li>)}</ul>
        </details>}
      </div>
    </div>
    <Playback player={player} />
    <button className="journey-ask" type="button" onClick={() => {
      player.seek(player.index)
      onExplore(question.id, question.ask, scene.application)
    }}><span aria-hidden="true">↳</span>{t(...question.ask)}</button>
  </section>
}

export default Journey

