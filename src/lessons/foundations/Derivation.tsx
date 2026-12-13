import { useLanguage } from '../../i18n/Language'
import { Operations, op, n, times, vec, sum, runningDot, shareSteps } from './Operations'
import { examples, endings, nouns, embeddings, predict, trainOne } from './predict'

import {
  runRecurrent, RECURRENT_SENTENCES, RECURRENT_VOCAB,
  runTranslation, SEQ2SEQ_SOURCE_VECS, SEQ2SEQ_TARGET_CANDIDATES, decodeStep,
  runAlignment, ALIGNMENT_SOURCE_TOKENS, alignmentTerms, ALIGNMENT_WA, ALIGNMENT_UA, ALIGNMENT_BA,
} from './history'

interface Props {
  slug: string
  params: number[]
  step: number
  position: number
  active?: number
  inspect: (index: number) => void
  selectWord: (index: number) => void
  pause: () => void
}

export function Derivation({ slug, params, step, position, active, inspect, selectWord, pause }: Props) {
  const { t } = useLanguage()
  const picked = { active: active ?? 0, onInspect: inspect }
  if (slug === 'examples') {
    const [noun, extra] = params
    const { samples, counts } = examples(noun, extra)
    const prefix = 'the ' + nouns[noun]
    const N = samples.length
    if (step < 2) {
      if (!N) return <Operations label={prefix + ' · ' + t('No matching cards', '没有匹配的句子')}
        steps={[op('', 'naps 0 + runs 0', t('0 cards, no fraction', '共 0 张，不能算比例'))]} />
      return <Operations label={t('Count the cards in order', '按顺序翻开句子计票')}
        {...picked}
        steps={samples.map((word, i) => {
          const naps = samples.slice(0, i + 1).filter(w => w === endings[0]).length
          return op(String(i + 1), `${prefix} ${word} · ${word} +1`,
            `naps ${naps} + runs ${i + 1 - naps} = ${i + 1}`)
        })}
        render={index => <div className="lang-op-scale" aria-hidden="true">
          {samples.map((word, i) => <i key={i} style={{ flex: 1 }}
            data-active={i <= index && word === endings[0] || undefined} data-empty={i > index || undefined} />)}
        </div>} />
    }
    const add = Number(step === 3)
    const total = N + 2 * add
    return <Operations label={add ? t('Give each ending one extra vote', '两种结尾各添一票') : t('Use the same total for both endings', '两种结尾共用同一个总票数')}
      {...picked}
      steps={counts.map((count, i) => op(endings[i],
        add ? `(${count} + 1) ÷ (${N} + 1 + 1)` : `${count} ÷ (${counts.join(' + ')})`,
        total ? `${count + add}/${total} ≈ ${n(100 * (count + add) / total, 2)}%` : t('Cannot divide by 0', '不能除以 0')))}
      render={index => <div className="lang-op-scale" aria-hidden="true">
        {[...samples, ...(add ? endings : [])].map((word, i) =>
          <i key={i} style={{ flex: 1, borderStyle: i >= N ? 'dashed' : undefined }} data-active={word === endings[index] || undefined} />)}
      </div>} />
  }

  if (slug === 'coordinates') {
    const [a, b] = params
    const x = embeddings[a], y = embeddings[b]
    if (step < 2) return <Operations label={t('The ID picks a row. We filled the numbers in by hand.', '编号只用来选行，行里的数是事先手填的。')}
      active={a} onInspect={selectWord}
      steps={nouns.map((word, i) => op(word, `${word} → ID ${i}`, vec(embeddings[i])))} />
    if (step === 2) return <Operations label={t('Add one product at a time', '从 0 开始，每次加上一项乘积')}
      steps={runningDot(['x₁', 'x₂'], x, y)} onInspect={pause} />
    return <Operations label={t('Compare each row with ', '逐行比较同一个词 ') + nouns[b]}
      steps={embeddings.map((row, i) => op(nouns[i], row.map((v, j) => times(v, y[j])).join(' + '),
        n(sum(row.map((v, j) => v * y[j])))))} active={a} onInspect={selectWord} />
  }
  if (slug === 'network') {
    const [word, w, b] = params
    const m = predict(word, w, b)
    const title = `${nouns[word]} → ${vec([m.x, m.y])}`
    const operations = [
      [op('×', times(w, m.x), n(w * m.x)),
      op('−', `${n(w * m.x)} − ${m.y}`, n(w * m.x - m.y)),
      op('+ b', `${n(w * m.x - m.y)} + (${b})`, 'z = ' + n(m.sum))],
      [op('', `max(0, ${n(m.sum)})`, 'h = ' + n(m.hidden))],
      endings.map((word, i) => op(word, times(i ? -1 : 1, m.hidden), n(m.scores[i]))),
      endings.map((word, i) => op(word, `exp(${n(m.scores[i])}) ≈ ${n(m.mass[i])}`,
        `${n(m.mass[i])} ÷ ${n(sum(m.mass))} ≈ ${n(100 * m.p[i], 2)}%`)),
    ]
    return <Operations {...picked} steps={operations[step]} label={step === 3 ? t('exp(x) means 2.718… raised to x. Add both values for the vote total.', 'exp(x) 是 2.718… 的 x 次方。两项相加是总票数。') : title} />
  }
  if (slug === 'learning') {
    const [target, w, rate] = params
    const m = trainOne(0, w, target, rate)
    const answer = endings[target]
    const loss = (weight: number) => {
      const p = predict(0, weight, 0).p[target]
      return op('w=' + n(weight), `P(${answer}) ≈ ${n(p, 6)}`, `−ln(${n(p, 6)}) ≈ ${n(-Math.log(p), 6)}`)
    }
    const pushedLoss = -Math.log(predict(0, w + 0.001, 0).p[target])
    const drift = m.readoutSlope * m.gateSlope
    function retrace(word: number, weight: number, prediction = predict(word, weight, 0)) {
      const p = prediction.p[target]
      return op(nouns[word], `z ≈ ${times(weight, prediction.x)} − (${n(prediction.y)}) ≈ ${n(prediction.sum)} · h = max(0, z) ≈ ${n(prediction.hidden)}`, `P(${answer}) ≈ exp(${n(prediction.scores[target])}) ÷ (${prediction.mass.map(v => n(v)).join(" + ")}) ≈ ${n(p)}`)
    }
    const operations = [
      endings.map((name, i) => op(name, `${name} ${i === target ? '=' : '≠'} ${answer}`, 'y = ' + Number(i === target))),
      [op('p', `${n(m.before.mass[target])} ÷ (${m.before.mass.map(x => n(x)).join(' + ')})`, n(m.before.p[target])),
      loss(w)],
      [loss(w), loss(w + 0.001), op('÷', `(${n(pushedLoss, 6)} − ${n(m.lossBefore, 6)}) ÷ 0.001`,
        n((pushedLoss - m.lossBefore) / 0.001))],
      [...endings.map((word, i) => op(word, `${n(m.before.p[i])} − ${Number(i === target)}`, n(m.error[i]))),
      op('h', `${n(m.error[0])} − (${n(m.error[1])})`, n(m.readoutSlope)),
      op('z', times(m.readoutSlope, m.gateSlope), n(drift)), op('w', times(drift, m.before.x), n(m.gradient))],
      [op('Δw', times(-rate, m.gradient), n(m.nextWeight - w)), op('w′', `${w} + (${n(m.nextWeight - w)})`, n(m.nextWeight)), retrace(0, m.nextWeight), loss(m.nextWeight)],
      nouns.flatMap((noun, i) => [w, m.nextWeight].map((weight, k) => ({
        ...retrace(i, weight), label: noun + (k ? '′' : '')
      }))),
      [op('x₁', `${m.before.x} − ${times(rate, drift)} × (${w})`, n(m.rowAfter[0])),
      op('x₂', `${m.before.y} + ${times(rate, drift)}`, n(m.rowAfter[1])),
      op('z′', `${times(w, m.rowAfter[0])} − (${n(m.rowAfter[1])})`, n(m.rowPrediction.sum)), retrace(0, w, m.rowPrediction)],
    ]
    const labels = [
      t('Give 1 only to the recorded answer', '只给记录中的答案标 1'),
      t('Divide the votes, then score the guess', '先算份额，再算扣分'),
      t('Use both penalties to measure the change', '两次扣分相减，再除以改变量'),
      t('Trace the error through the gate to w', '从两个词的误差沿着门反推到 w'),
      t('Move w, leave the input unchanged', '改动 w，保持输入不变'),
      t('Compare each word before and after (′) updating w', '同一词对照更新前后，′ 表示新权重'),
      t('Start over with the old w and move the row instead', '回到旧的 w，单独改动词表行'),
    ]
    return <Operations label={labels[step]} steps={operations[step]}
      active={active ?? (step === 0 ? target : step === 5 ? 4 : 0)} onInspect={inspect} />
  }
  if (slug === 'recurrent') {
    const [sentence, carry, delta] = params
    const words = RECURRENT_SENTENCES[sentence]
    const run = runRecurrent(words, carry, delta)
    const i = step === 1 ? Math.min(position, words.length) : words.length
    if (step === 0) return <Operations label={t('Add the hand-set word rows without looking at order', '只加手填的词表行，暂时忽略顺序')}
      steps={[0, 1].map(j => op('x' + j, words.map(w => `${w} (${RECURRENT_VOCAB[w][j]})`).join(' + '), n(run.bagSum[j])))}
      onInspect={pause} />
    if (step === 3) {
      const final = run.states.at(-1)![0]
      const observed = final + run.perturbedDeltaH0
      return <Operations label={t('Actual change vs a local estimate. Curvature makes them differ.', '实测变化与局部估计。曲线弯曲，两者会有差别。')}
        steps={[...words.map((word, j) => {
          const prev = j === words.length - 1 ? '1' : times(run.sensitivityPath[j + 1], carry)
          return op(word, `${prev} × (1 − (${n(run.states[j + 1][0])})²)`, n(run.sensitivityPath[j]))
        }).reverse(),
        op(t('Estimate', '估计'), times(run.analyticGradX1, delta), n(run.analyticGradX1 * delta, 6)),
        op(t('Measure', '实测'), `${n(observed, 7)} − (${n(final, 7)})`, n(run.perturbedDeltaH0, 6)),
        ]} onInspect={pause} />
    }
    const wh = `W = [[${carry}, 0.15], [0, ${carry}]]`
    if (!i) return <Operations label={wh + ' · ' + t('Choose a word below', '点图下的词查算式')}
      steps={[op('', '∅', 'h₀ = [0, 0]')]} />
    const x = RECURRENT_VOCAB[words[i - 1]], old = run.states[i - 1]
    return <Operations label={`${wh} · ${words[i - 1]} ${vec(x)} · h${i - 1} = ${vec(old)}`}
      steps={[0, 1].map(j => op('h' + i + '[' + j + ']', `${x[j]} + ${times(carry, old[j])}${j === 0 ? ' + ' + times(0.15, old[1]) : ''}`,
        `tanh(${n(run.sums[i - 1][j])}) ≈ ${n(run.states[i][j])}`))} {...(step === 2 ? picked : { onInspect: pause })} />
  }
  if (slug === 'translation') {
    const [src, mode, carry] = params
    const trace = runTranslation(src, carry)
    if (step === 0) {
      const i = Math.min(position, trace.source.length)
      if (!i) return <Operations label={t('Choose a word below to read the note at that point', '点图下的词，回看当时的笔记')}
        steps={[op('', '∅', 'h₀ = [0, 0]')]} />
      const word = trace.source[i - 1], x = SEQ2SEQ_SOURCE_VECS[word]
      return <Operations label={word + ' ' + vec(x)}
        steps={[0, 1].map(j => op('h' + i + '[' + j + ']', `tanh(${x[j]} + ${times(carry, trace.encoderStates[i - 1][j])})`,
          n(trace.encoderStates[i][j])))} onInspect={pause} />
    }
    if (step === 1) {
      const c = trace.fixedContext
      const first = decodeStep(c, '<start>', c)
      const previous = mode ? trace.steps[1].fedFree : trace.steps[1].fedTeacher
      const second = decodeStep(first.nextState, previous, c)
      const names = SEQ2SEQ_TARGET_CANDIDATES
      const scoreTerms = second.scoreTerms.map(terms => terms.map(([w, x]) => times(w, x)))
      const shares = shareSteps(names, second.logits)
      const pick = active ?? 0
      const label = pick === 0
        ? t(`Start with s₀ = c and <start> = ${vec(first.previousWord)}.`, `第一步用 s₀ = c，输入起始符 <start> = ${vec(first.previousWord)}。`)
        : t(`Turn 2 reads ${previous} = ${vec(second.previousWord)} from ${mode ? 'the first guess' : 'the reference'}.`,
          `第二步读入${mode ? '第一次猜的词' : '参考词'} ${previous} = ${vec(second.previousWord)}。`)
      return <div className="fd-decoder">
        <Operations label={t('Final note ', '原句最后的笔记 ') + `c = h_${trace.source.length} ≈ ${vec(c)} · ${label}`}
          steps={[
            op('s₁', `tanh(0.45 × ${vec(c)} + 0.75 × ${vec(first.previousWord)} + 0.65 × ${vec(c)})`, vec(first.nextState)),
            op('s₂', `tanh(0.45 × ${vec(first.nextState)} + 0.75 × ${vec(second.previousWord)} + 0.65 × ${vec(c)})`, vec(second.nextState)),
            op(t('All scores', '原始分'), vec(second.logits), 'max = ' + n(Math.max(...second.logits))),
            ...names.flatMap((word, i) => [
              op(word, scoreTerms[i].join(' + '), n(second.logits[i])),
              { ...shares[i], label: word + ' %' },
            ])
          ]} {...picked} />
        <small>{pick < 2
          ? t('The fixed multipliers 0.45, 0.75 and 0.65 apply to the old memory, the input word and c, one coordinate at a time.',
            '依次给旧记忆、输入词、笔记 c 乘上预设的 0.45、0.75 和 0.65。两列各自相加，再分别用 tanh 压缩。')
          : t(`Dot product for each word. In order, take both numbers of c, both of s₂, both of ${previous}, then 1. Multiply by that word’s fixed weights and add. A zero skips a number. The last weight adds a fixed offset.`,
            `每个词都按这个顺序算点积。依次取 c 的两个数、s₂ 的两个数、${previous} 的两个数，最后添 1。逐项乘这个词的预设权重再相加。权重为 0 就跳过该项，最后一项加上固定偏置。`)}
        </small>
      </div>
    }
    if (step === 2) return <Operations label={t('Compare the same turn with two different inputs', '对照同一步的两种输入')}
      steps={trace.steps.map(s => op(String(s.step), `${s.fedTeacher} → ${s.predTeacher}`, `${s.fedFree} → ${s.predFree}`))}
      active={active ?? 1} onInspect={inspect} />
    return <Operations label={t('Nudge the first word by 0.0001, then compare the last note', '首词改动 0.0001，再比较末尾笔记')}
      steps={trace.retentionByLength.map(({ base, nudged, length, firstWordRetention }) =>
        op(String(length), `(${n(nudged, 9)} − (${n(base, 9)})) ÷ 0.0001`, n(firstWordRetention, 6)))}
      initial={src} key={src} onInspect={pause} />
  }
  if (slug === 'alignment') {
    const [target, g, modifier] = params
    const trace = runAlignment(g, modifier)
    const cur = trace.steps[target]
    const words = ALIGNMENT_SOURCE_TOKENS
    if (step === 0) return <Operations label={`s = ${vec(cur.decoderState)} · ${t('Fixed multipliers for s, then for each note', '先乘记忆的两个数，再乘笔记的两个数，乘数固定')}`}
      steps={words.flatMap((word, i) => {
        const terms = alignmentTerms(cur.decoderState, trace.annotations[i])
        const x = [...cur.decoderState, ...trace.annotations[i]]
        return [...terms.map((v, k) => {
          const weights = [...ALIGNMENT_WA[k], ...ALIGNMENT_UA[k]]
          const products = x.map((num, j) => times(weights[j], num))
          return op(word + (k + 1), products.join(' + ') + ' + (' + ALIGNMENT_BA[k] + ')', `tanh(${n(v)}) ≈ ${n(Math.tanh(v))}`)
        }), op(word + ' Σ', `${g} × (${terms.map(x => n(Math.tanh(x))).join(' + ')})`, n(cur.scores[i]))]
      })} {...picked} />
    if (step === 1) {
      const tickets = cur.scores.map(Math.exp)
      return <Operations label={t('Convert each score into votes. Add all three for the denominator.', '把每个得分换成票数。三项相加是分母。')}
        steps={words.map((word, i) => op(word, `exp(${n(cur.scores[i])}) ≈ ${n(tickets[i])}`,
          `${n(tickets[i])} ÷ ${n(sum(tickets))} ≈ ${n(100 * cur.weights[i], 2)}%`))} {...picked} />
    }
    if (step === 2) return <Operations label={t('Keep the shares. Switch the column you read.', '份额保持不变，换列取数。')}
      steps={[0, 1].map(j => op('c[' + j + ']', cur.weights.map((w, i) => times(w, trace.annotations[i][j])).join(' + '), n(cur.readout[j])))}
      {...picked} />
    return <Operations label={t('Read the largest share in each row', '逐行找出最大份额')}
      steps={trace.steps.map(s => {
        const peak = Math.max(...s.weights)
        return op(s.targetWord, vec(s.weights), words.filter((_, i) => s.weights[i] === peak).join(' / ') + ' · ' + n(100 * peak, 1) + '%')
      })} active={target} onInspect={selectWord} />
  }
  return null
}
