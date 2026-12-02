import type { LiveQuestion } from '../../knowledge/types'
import { fmt, list, percent, question, same, text } from '../../knowledge/language-check'
import { examples, embeddings, endings, nouns, predict, trainOne } from './predict'
import {
  ALIGNMENT_SOURCE_TOKENS,
  RECURRENT_SENTENCES,
  SEQ2SEQ_TARGET_CANDIDATES,
  runAlignment,
  runRecurrent,
  runTranslation,
} from './history'
import { routeFor } from './catalog'

export function foundationQuestions(
  slug: string,
  step: number,
  params: number[],
  memoryPosition = 0,
): LiveQuestion[] {
  const origin = routeFor(slug)
  const [a, b, c] = params
  if (slug === 'examples') {
    const { samples, counts } = examples(a, b)
    const total = samples.length
    const raw = total ? same(percent(counts[0] / total)) : text('No estimate', '无法估计')
    const smoothing = step === 3
    const value = smoothing ? same(percent((counts[0] + 1) / (total + 2))) : raw
    const why = smoothing
      ? text(
          'Adding one count for each ending gives (' +
            counts[0] +
            ' + 1) / (' +
            total +
            ' + 2) = ' +
            value[0] +
            '.',
          '给每种结尾各加一次，得到 (' +
            counts[0] +
            ' + 1) / (' +
            total +
            ' + 2) = ' +
            value[1] +
            '。',
        )
      : total
        ? text(
            counts[0] +
              ' of the ' +
              total +
              ' “the ' +
              nouns[a] +
              '” records end in naps. Divide within that subset.',
            '以 the ' +
              nouns[a] +
              ' 开头的 ' +
              total +
              ' 条记录里，有 ' +
              counts[0] +
              ' 条以 naps 结尾。分母只数这个子集。',
          )
        : text(
            'The prefix “the kitten” matches zero records. Both ending counts are zero, so the observed fraction is 0/0.',
            '开头 the kitten 没有匹配记录。两种句尾的计数都是零，观察份额成了 0/0。',
          )
    return [
      question(
        origin,
        'lang-count',
        smoothing
          ? text(
              'After adding one count per ending, what is P(naps | the ' + nouns[a] + ')?',
              '每种结尾加一次计数后，P(naps | the ' + nouns[a] + ') 是多少？',
            )
          : text(
              'Among the matching records, what fraction ends in naps after “the ' +
                nouns[a] +
                '”?',
              '在匹配 the ' + nouns[a] + ' 的记录中，以 naps 结尾的占多少？',
            ),
        value,
        [same('0%'), same('50%'), same('100%'), raw].slice(0, 3),
        why,
        a,
      ),
    ]
  }
  if (slug === 'coordinates') {
    const x = embeddings[a],
      y = embeddings[b]
    if (step < 2)
      return [
        question(
          origin,
          'lookup',
          text(
            'What does this table return for “' + nouns[a] + '”?',
            '这张表为 ' + nouns[a] + ' 取出哪一行？',
          ),
          same(list(x)),
          embeddings.map((v) => same(list(v))),
          text(
            'ID ' +
              a +
              ' selects ' +
              nouns[a] +
              '’s stored row ' +
              list(x) +
              '. The position of this word in a sentence never enters this lookup.',
            '编号 ' +
              a +
              ' 选中 ' +
              nouns[a] +
              ' 的存储行 ' +
              list(x) +
              '。查表时无需使用词在句中的位置。',
          ),
        ),
      ]
    const result = x[0] * y[0] + x[1] * y[1]
    return [
      question(
        origin,
        'dot',
        text(
          'What score does “' + nouns[a] + '” get against “' + nouns[b] + '”?',
          nouns[a] + ' 与 ' + nouns[b] + ' 这两行的得分是多少？',
        ),
        same(fmt(result)),
        [same(fmt(x[0] * y[0])), same(fmt(x[1] * y[1])), same(fmt(x[0] + y[0]))],
        text(
          list(x) +
            ' · ' +
            list(y) +
            ' = ' +
            fmt(x[0] * y[0]) +
            ' + ' +
            fmt(x[1] * y[1]) +
            ' = ' +
            fmt(result) +
            '.',
          list(x) +
            ' 与 ' +
            list(y) +
            ' 对应相乘再相加，得到 ' +
            fmt(x[0] * y[0]) +
            ' + ' +
            fmt(x[1] * y[1]) +
            ' = ' +
            fmt(result) +
            '。',
        ),
      ),
    ]
  }
  if (slug === 'network') {
    const m = predict(a, b, c)
    if (step === 0)
      return [
        question(
          origin,
          'affine',
          text(
            'With this weight and bias, what reaches the gate?',
            '用当前的权重和偏置，进门之前的总数是多少？',
          ),
          same(fmt(m.sum)),
          [same(fmt(b * m.x - m.y)), same(fmt(m.x + m.y + c)), same(fmt(-m.y))],
          text(
            nouns[a] +
              ' supplies ' +
              list([m.x, m.y]) +
              '. The total is ' +
              b +
              ' × ' +
              m.x +
              ' − ' +
              m.y +
              ' + (' +
              c +
              ') = ' +
              fmt(m.sum) +
              '.',
            nouns[a] +
              ' 给出 ' +
              list([m.x, m.y]) +
              '，总和是 ' +
              b +
              ' × ' +
              m.x +
              ' − ' +
              m.y +
              ' + (' +
              c +
              ') = ' +
              fmt(m.sum) +
              '。',
          ),
        ),
      ]
    if (step < 3)
      return [
        question(
          origin,
          'lang-gate',
          text(
            'For a total of ' + fmt(m.sum) + ', what value leaves the gate?',
            '总和为 ' + fmt(m.sum) + ' 时，门传出多少？',
          ),
          same(fmt(m.hidden)),
          [same(fmt(m.sum)), same(fmt(-m.sum)), same(fmt(m.hidden + 1))],
          text(
            'ReLU chooses max(0, ' +
              fmt(m.sum) +
              ') = ' +
              fmt(m.hidden) +
              '. The two ending scores are ' +
              list(m.scores) +
              '.',
            'ReLU 取 max(0, ' +
              fmt(m.sum) +
              ') = ' +
              fmt(m.hidden) +
              '。两个末词的得分是 ' +
              list(m.scores) +
              '。',
          ),
          m.sum < 0 ? 0 : 1,
        ),
      ]
    return [
      question(
        origin,
        'probability',
        text('What share of this pair goes to naps?', '这两个候选词中，naps 分到多少？'),
        same(percent(m.p[0])),
        [same(percent(m.p[1])), same('0%'), same('100%')],
        text(
          'With scores ' +
            list(m.scores) +
            ', the positive masses are ' +
            list(m.mass) +
            '. Dividing the first by their sum gives ' +
            percent(m.p[0]) +
            '.',
          '分数 ' +
            list(m.scores) +
            ' 变成两个正数 ' +
            list(m.mass) +
            '。第一个数除以两者之和，得到 ' +
            percent(m.p[0]) +
            '。',
        ),
      ),
    ]
  }
  if (slug === 'learning') {
    const m = trainOne(0, b, a, c)
    if (step < 2)
      return [
        question(
          origin,
          'lang-log-loss',
          text(
            'What cost comes from observing “' + endings[a] + '”?',
            '观察到 ' + endings[a] + ' 时，这次预测损失是多少？',
          ),
          same(fmt(m.lossBefore)),
          [same(fmt(m.before.p[a])), same(fmt(-Math.log(m.before.p[1 - a]))), same('0')],
          text(
            'The model assigned ' +
              percent(m.before.p[a]) +
              ' to the known ending. Its cost is −ln(p) ≈ ' +
              fmt(m.lossBefore) +
              '.',
            '模型给已知末词分配了 ' +
              percent(m.before.p[a]) +
              ' 的概率，损失 −ln(p) 约为 ' +
              fmt(m.lossBefore) +
              '。',
          ),
        ),
      ]
    if (step === 5) {
      const before = predict(2, b, 0).p[a],
        after = predict(2, m.nextWeight, 0).p[a]
      return [
        question(
          origin,
          'book-heldout',
          text(
            'For kitten, does the change from ' +
              percent(before) +
              ' to ' +
              percent(after) +
              ' prove better predictions?',
            'kitten 的概率从 ' +
              percent(before) +
              ' 到 ' +
              percent(after) +
              '，能证明预测更准了吗？',
          ),
          text(
            'We need independent kitten examples with known endings',
            '还需有真实结尾的独立 kitten 样本',
          ),
          [
            text(
              'The single cat training example establishes kitten accuracy',
              '这条 cat 训练样本足以确定 kitten 的准确率',
            ),
          ],
          text(
            'Your update used only cat. Shared weight ' +
              fmt(m.nextWeight) +
              ' changes or preserves the kitten probability, but the record has no observed kitten ending to compare against.',
            '这次更新只见过 cat，共用权重变为 ' +
              fmt(m.nextWeight) +
              '。它会影响或保持 kitten 的预测概率，但本记录没有真实的 kitten 句尾可以核对。',
          ),
        ),
      ]
    }
    if (step < 5)
      return [
        question(
          origin,
          'gradient',
          text('Where does this step put the weight?', '按当前步长，这个权重更新到多少？'),
          same(fmt(m.nextWeight)),
          [same(fmt(b + c * m.gradient)), same(fmt(b + c)), same(fmt(b - c))],
          text(
            'Use the signed slope: ' +
              b +
              ' − ' +
              c +
              ' × (' +
              fmt(m.gradient) +
              ') ≈ ' +
              fmt(m.nextWeight) +
              '.',
            '用有正负号的斜率更新：' +
              b +
              ' − ' +
              c +
              ' × (' +
              fmt(m.gradient) +
              ') ≈ ' +
              fmt(m.nextWeight) +
              '。',
          ),
        ),
      ]
    return [
      question(
        origin,
        'lookup',
        text(
          'If the weight stays fixed, which row does cat retrieve after the row update?',
          '权重固定，只更新查表行后，cat 会取出哪一行？',
        ),
        same(list(m.rowAfter)),
        embeddings.map((v) => same(list(v))),
        text(
          'This example read the cat row ' +
            list(embeddings[0]) +
            '. Its row gradient and rate ' +
            c +
            ' yield ' +
            list(m.rowAfter) +
            '; dog and kitten keep their rows.',
          '本例读取 cat 行 ' +
            list(embeddings[0]) +
            '。用该行梯度和步长 ' +
            c +
            ' 得到 ' +
            list(m.rowAfter) +
            '；dog 与 kitten 的行保持原值。',
        ),
      ),
    ]
  }
  if (slug === 'recurrent') {
    const words = RECURRENT_SENTENCES[a],
      trace = runRecurrent(words, b, c)
    if (step === 1) {
      const index = Math.max(1, Math.min(words.length, memoryPosition))
      const input = trace.sums[index - 1][0],
        stored = trace.states[index][0]
      const exposed = 0.25 * Math.tanh(stored)
      return [
        question(
          origin,
          'lang-squash',
          text(
            'After reading “' +
              words[index - 1] +
              '” at step ' +
              index +
              ', what enters the first memory slot?',
            '第 ' + index + ' 步读到 ' + words[index - 1] + ' 后，第一个记忆坐标存入多少？',
          ),
          same(fmt(stored)),
          [same(fmt(input)), same('1'), same('−1')],
          text(
            'The incoming word and prior memory give ' +
              fmt(input) +
              ' before the gate. Applying tanh stores ' +
              fmt(stored) +
              ' for the next step.',
            '当前词与上一步记忆给出门前总和 ' +
              fmt(input) +
              '，经 tanh 存下 ' +
              fmt(stored) +
              '，传给下一步。',
          ),
          input < -0.5 ? 0 : input > 0.5 ? 2 : 1,
        ),
        question(
          origin,
          'lstm-memory',
          text(
            `Your reader stores ${fmt(stored)} after “${words[index - 1]}”. If that value were c in an LSTM with output gate 0.25, what would h be?`,
            `读到 ${words[index - 1]} 后，当前读者存下 ${fmt(stored)}。若用它作为 LSTM 的 c，并设输出门为 0.25，h 应是多少？`,
          ),
          same(fmt(exposed)),
          [same(fmt(stored)), same(fmt(Math.tanh(stored))), same('0.25')],
          text(
            `This reader passes its own state ${fmt(stored)} forward. In the LSTM comparison, c keeps that number while h = 0.25 × tanh(c) ≈ ${fmt(exposed)}.`,
            `当前读者直接传递状态 ${fmt(stored)}。在假设的 LSTM 对照中，c 保留这个数，h = 0.25 × tanh(c) ≈ ${fmt(exposed)}。`,
          ),
          3,
        ),
      ]
    }
    if (step < 3) {
      const last = trace.states.at(-1)!
      return [
        question(
          origin,
          'lang-carry',
          text(
            'After “' + words.join(' ') + '”, what is the final memory?',
            '读完 ' + words.join(' ') + ' 后，最后的记忆是哪一行？',
          ),
          same(list(last)),
          [same(list(trace.bagSum)), same(list(trace.states[1])), same('[0, 0]')],
          text(
            'With carry ' +
              b +
              ', the states visit ' +
              trace.states.map(list).join(' → ') +
              '. Adding the word rows without recurrence would give ' +
              list(trace.bagSum) +
              '.',
            '延续权重为 ' +
              b +
              ' 时，状态依次是 ' +
              trace.states.map(list).join(' → ') +
              '。如果只把词行相加，得到 ' +
              list(trace.bagSum) +
              '。',
          ),
          a === 1 ? 1 : 0,
        ),
      ]
    }
    return [
      question(
        origin,
        'book-chain',
        text(
          'If the first word is nudged by ' +
            c +
            ', how much does the last memory’s first slot actually move?',
          '给首词加 ' + c + ' 的微扰，最后记忆的第一个坐标实际改变多少？',
        ),
        same(fmt(trace.perturbedDeltaH0)),
        [same(fmt(c)), same(fmt(trace.analyticGradX1)), same(fmt(c + b))],
        text(
          'Each carry and tanh gate passes along only part of a change. The local end-to-start slope is ' +
            fmt(trace.analyticGradX1) +
            '. Rerunning with the finite nudge gives Δh = ' +
            fmt(trace.perturbedDeltaH0) +
            '.',
          '每次延续乘法与 tanh 门都会改变传递比例，整条路径的局部斜率为 ' +
            fmt(trace.analyticGradX1) +
            '。真正加上这次有限微扰并重算，得到 Δh = ' +
            fmt(trace.perturbedDeltaH0) +
            '。',
        ),
      ),
    ]
  }
  if (slug === 'translation') {
    const run = runTranslation(a, c)
    if (step === 1) {
      const words: string[] = [],
        factors: number[] = []
      for (const s of run.steps) {
        const token = b === 0 ? s.goldToken : s.predFree
        const probs = b === 0 ? s.probsTeacher : s.probsFree
        words.push(token)
        factors.push(probs[SEQ2SEQ_TARGET_CANDIDATES.indexOf(token)])
        if (token === '<end>') break
      }
      const path = words.join(' '),
        product = factors.reduce((acc, x) => acc * x, 1)
      const factorsText = factors.map(fmt).join(' × ')
      const complete = words.at(-1) === '<end>'
      return [
        question(
          origin,
          'seq2seq-chain',
          text(
            `From “${run.source.join(' ')}”, your path follows “${path}” with factors ${factorsText}. What is the probability of reaching it?`,
            `原句为 ${run.source.join(' ')}，当前路径是 ${path}，逐步因子为 ${factorsText}。走到这里的概率是多少？`,
          ),
          same(fmt(product)),
          [same(fmt(factors.at(-1)!)), same(fmt(factors[0])), same('1')],
          text(
            `Multiply the unrounded factors to get ${fmt(product)}. ${complete ? 'This path includes its end token and is a complete sentence.' : 'The three displayed steps contain no end token, so this is the probability of a prefix that can still continue.'}`,
            `把未舍入的各步因子相乘得到 ${fmt(product)}。${complete ? '这条路径已包含结束符，得到完整句子的概率。' : '三步内还没读到结束符，这是仍可继续的前缀概率。'}`,
          ),
          b === 0 ? 0 : 1,
        ),
      ]
    }
    if (step === 0 || step === 3)
      return [
        question(
          origin,
          'lang-carry',
          text(
            'Which fixed note is passed to the decoder for “' + run.source.join(' ') + '”?',
            '对于 ' + run.source.join(' ') + '，传给解码器的固定笔记是哪一行？',
          ),
          same(list(run.fixedContext)),
          [same(list(run.encoderStates[1])), same('[0, 0]'), same(String(run.source.length))],
          text(
            'After ' +
              run.source.length +
              ' words at carry ' +
              c +
              ', the last two-coordinate state is ' +
              list(run.fixedContext) +
              '. The same note is reused for each output.',
            '延续率 ' +
              c +
              ' 下读完 ' +
              run.source.length +
              ' 个词，最后的二维状态是 ' +
              list(run.fixedContext) +
              '。每一步输出都再读取这同一份笔记。',
          ),
        ),
      ]
    const second = run.steps[1],
      fed = b === 0 ? second.fedTeacher : second.fedFree
    return [
      question(
        origin,
        'lang-feedback',
        text(
          'What word is fed into step 2 in your selected mode?',
          '当前选择的模式里，第二次解码实际喂入哪个词？',
        ),
        same(fed),
        ['big', 'red', 'cat', '<start>']
          .filter((w) => w !== fed)
          .slice(0, 2)
          .map(same),
        text(
          'Step 1 predicts “' +
            run.steps[0].predFree +
            '” and the record contains “' +
            run.steps[0].goldToken +
            '”. ' +
            (b === 0 ? 'Teacher forcing takes the reference' : 'Free generation takes its guess') +
            ', so the next input is “' +
            fed +
            '”.',
          '第一步猜 ' +
            run.steps[0].predFree +
            '，记录里是 ' +
            run.steps[0].goldToken +
            '。' +
            (b === 0 ? '教学强制取记录' : '自主生成取上一次猜测') +
            '，所以第二步喂入 ' +
            fed +
            '。',
        ),
        b,
      ),
    ]
  }
  const run = runAlignment(b, c),
    current = run.steps[a],
    highest = current.weights.indexOf(Math.max(...current.weights))
  if (step === 0) {
    const q = current.decoderState,
      k = run.annotations[2],
      score = q[0] * k[0] + q[1] * k[1]
    return [
      question(
        origin,
        'luong-global',
        text(
          `While writing “${current.targetWord}”, replace only the scorer with Luong dot. What raw score do ${list(q)} and noir’s ${list(k)} give?`,
          `写 ${current.targetWord} 时，仅把评分换成 Luong 点积。状态 ${list(q)} 与 noir 的 ${list(k)} 会给多少原始分？`,
        ),
        same(fmt(score)),
        [same(fmt(current.scores[2])), same(percent(current.weights[2])), same(fmt(score + 1))],
        text(
          `Multiply matching coordinates and add: ${fmt(q[0] * k[0])} + ${fmt(q[1] * k[1])} = ${fmt(score)}. The original additive scorer on this same frame yields ${fmt(current.scores[2])}.`,
          `对应坐标相乘相加，${fmt(q[0] * k[0])} + ${fmt(q[1] * k[1])} = ${fmt(score)}。本帧原本使用的加法评分为 ${fmt(current.scores[2])}。`,
        ),
      ),
    ]
  }
  if (step < 2)
    return [
      question(
        origin,
        'probability',
        text(
          'When writing “' + current.targetWord + '”, which source word gets the biggest share?',
          '写出 ' + current.targetWord + ' 时，哪个原词分到的份额最大？',
        ),
        same(ALIGNMENT_SOURCE_TOKENS[highest]),
        ALIGNMENT_SOURCE_TOKENS.map(same),
        text(
          'The scores ' +
            list(current.scores) +
            ' give shares ' +
            current.weights.map(percent).join(', ') +
            '. The largest belongs to ' +
            ALIGNMENT_SOURCE_TOKENS[highest] +
            '.',
          '分数 ' +
            list(current.scores) +
            ' 得到份额 ' +
            current.weights.map(percent).join('、') +
            '，其中 ' +
            ALIGNMENT_SOURCE_TOKENS[highest] +
            ' 分得最多。',
        ),
      ),
    ]
  if (step === 2) {
    const noirShare = current.weights[2],
      noirValue = run.annotations[2][0]
    const mixture = current.readout[0],
      sensitivity = noirShare * (noirValue - mixture)
    return [
      question(
        origin,
        'bahdanau-credit',
        text(
          `For “${current.targetWord}”, hold the source notes fixed. How sensitive is the first context coordinate to a small change in noir’s score?`,
          `写 ${current.targetWord} 时固定源笔记。对 noir 的得分作微小改动，上下文的第一坐标对它的局部斜率是多少？`,
        ),
        same(fmt(sensitivity)),
        [same(fmt(noirShare)), same(fmt(noirValue)), same(fmt(mixture + 1))],
        text(
          `A higher score shifts probability toward noir and away from the other notes. The slope is its share × (its coordinate − the current mixture): ${fmt(noirShare)} × (${fmt(noirValue)} − ${fmt(mixture)}) ≈ ${fmt(sensitivity)}.`,
          `得分升高会把别的词的一部分份额移给 noir。局部斜率等于它的份额 ×（它的坐标 − 当前混合坐标）：${fmt(noirShare)} × (${fmt(noirValue)} − ${fmt(mixture)}) ≈ ${fmt(sensitivity)}。`,
        ),
      ),
      question(
        origin,
        'mix',
        text(
          'Which two coordinates are read back for “' + current.targetWord + '”?',
          '为 ' + current.targetWord + ' 读回哪两个坐标？',
        ),
        same(list(current.readout)),
        [same(list(run.annotations[highest])), same(list(current.decoderState)), same('[0, 0]')],
        text(
          'Multiply each source row by its share (' +
            current.weights.map(percent).join(', ') +
            ') and add slot by slot. The result is ' +
            list(current.readout) +
            '.',
          '把各原文行乘以自己的份额（' +
            current.weights.map(percent).join('、') +
            '），再按坐标相加，得到 ' +
            list(current.readout) +
            '。',
        ),
      ),
    ]
  }
  return [
    question(
      origin,
      'cross-attention',
      text(
        'For “' + current.targetWord + '”, which side supplied the three notes being mixed?',
        '算 ' + current.targetWord + ' 时，参与混合的三份笔记来自哪里？',
      ),
      same(ALIGNMENT_SOURCE_TOKENS.join(' · ')),
      [same('the · black · cat')],
      text(
        'This additive alignment reads the source notes le, chat and noir. The target-side state asks for them. A Transformer uses the same direction of information flow with a different scoring rule. Here the result is ' +
          list(current.readout) +
          '.',
        '本例的加法对齐读取原文 le、chat、noir 的笔记，由译文状态发起查询。Transformer 的交叉注意力也按这个方向读取信息，但评分公式不同。本例读出 ' +
          list(current.readout) +
          '。',
      ),
    ),
  ]
}
