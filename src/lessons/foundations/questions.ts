import { defineLessonQuestions } from '../../knowledge/lesson-questions'
import type { LiveQuestion } from '../../knowledge/types'
import { fmt, list, percent, check, same, text } from '../../knowledge/language-check'
import { examples, embeddings, endings, nouns, predict, trainOne } from './predict'
import {
  ALIGNMENT_SOURCE_TOKENS,
  RECURRENT_SENTENCES,
  SEQ2SEQ_TARGET_CANDIDATES,
  runAlignment,
  runRecurrent,
  runTranslation,
} from './history'

export type FoundationInputs = { step: number; params: number[]; memoryPosition: number }
const defineQuestions = defineLessonQuestions<FoundationInputs>

export const foundationQuestionSets: Record<string, ReturnType<typeof defineQuestions>> = {
  examples: defineQuestions([
    {
      id: 'lang-count',
      ask: text(
        'Which records count for this prefix, and what happens when none match?',
        '对这个开头要数哪些记录？一条都没有时怎么算？',
      ),
      when: () => true,
      resolve({ params: [a, b], step }) {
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
        return check(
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
        )
      },
    },
  ]),
  coordinates: defineQuestions([
    {
      id: 'lookup',
      ask: text('How does this ID point to a row of coordinates?', '这个编号怎样指向一行坐标？'),
      when: ({ step }) => step < 2,
      resolve({ params: [a] }) {
        const x = embeddings[a]
        return check(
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
        )
      },
    },
    {
      id: 'dot',
      ask: text(
        'How do these two selected word rows produce one comparison score?',
        '这两个选中的词行怎样得到一个比较分数？',
      ),
      when: ({ step }) => step >= 2,
      resolve({ params: [a, b] }) {
        const x = embeddings[a],
          y = embeddings[b]
        const result = x[0] * y[0] + x[1] * y[1]
        return check(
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
        )
      },
    },
  ]),
  network: defineQuestions([
    {
      id: 'affine',
      ask: text(
        'How do the selected weight and bias set this neuron’s total?',
        '当前权重和偏置怎样确定这个神经元的总分？',
      ),
      when: ({ step }) => step === 0,
      resolve({ params: [a, b, c] }) {
        const m = predict(a, b, c)
        return check(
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
        )
      },
    },
    {
      id: 'lang-gate',
      ask: text(
        'Which part of this neuron’s input passes its gate?',
        '当前神经元的输入有多少能通过门？',
      ),
      when: ({ step }) => step === 1 || step === 2,
      resolve({ params: [a, b, c] }) {
        const m = predict(a, b, c)
        return check(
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
        )
      },
    },
    {
      id: 'probability',
      ask: text('How do the two ending scores become probabilities?', '两个句尾分数怎样变成概率？'),
      when: ({ step }) => step >= 3,
      resolve({ params: [a, b, c] }) {
        const m = predict(a, b, c)
        return check(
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
        )
      },
    },
  ]),
  learning: defineQuestions([
    {
      id: 'lang-log-loss',
      ask: text(
        'How much does the probability of this observed ending cost?',
        '给实际句尾的这个概率带来多少损失？',
      ),
      when: ({ step }) => step < 2,
      resolve({ params: [a, b, c] }) {
        const m = trainOne(0, b, a, c)
        return check(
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
        )
      },
    },
    {
      id: 'gradient',
      ask: text('Which direction should this one weight move?', '这个权重应该往哪边移动？'),
      when: ({ step }) => step >= 2 && step < 5,
      resolve({ params: [a, b, c] }) {
        const m = trainOne(0, b, a, c)
        return check(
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
        )
      },
    },
    {
      id: 'book-heldout',
      ask: text(
        'Does a changed prediction for kitten show that learning helped kitten?',
        'kitten 的预测变了，就说明学到的东西对 kitten 有用吗？',
      ),
      when: ({ step }) => step === 5,
      resolve({ params: [a, b, c] }) {
        const m = trainOne(0, b, a, c)
        const before = predict(2, b, 0).p[a],
          after = predict(2, m.nextWeight, 0).p[a]
        return check(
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
        )
      },
    },
    {
      id: 'lookup',
      ask: text(
        'Which word row gets to change on this training example?',
        '用这条样本训练，哪一个词行可以改变？',
      ),
      when: ({ step }) => step >= 6,
      resolve({ params: [a, b, c] }) {
        const m = trainOne(0, b, a, c)
        return check(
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
        )
      },
    },
  ]),
  recurrent: defineQuestions([
    {
      id: 'lstm-memory',
      ask: text(
        'If this memory had a separate output gate, how much could it reveal?',
        '如果为这份记忆单独加一个输出门，能读出多少？',
      ),
      when: ({ step }) => step === 1,
      order: () => 1,
      resolve({ params: [a, b, c], memoryPosition }) {
        const words = RECURRENT_SENTENCES[a],
          trace = runRecurrent(words, b, c)
        const index = Math.max(1, Math.min(words.length, memoryPosition))
        const stored = trace.states[index][0]
        const exposed = 0.25 * Math.tanh(stored)
        return check(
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
        )
      },
    },
    {
      id: 'lang-squash',
      ask: text(
        'How does this reader squeeze an unbounded sum into one memory coordinate?',
        '这个读者怎样把一个没有上下界的和压进一个记忆坐标？',
      ),
      when: ({ step }) => step === 1,
      resolve({ params: [a, b, c], memoryPosition }) {
        const words = RECURRENT_SENTENCES[a],
          trace = runRecurrent(words, b, c)
        const index = Math.max(1, Math.min(words.length, memoryPosition))
        const input = trace.sums[index - 1][0],
          stored = trace.states[index][0]
        return check(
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
        )
      },
    },
    {
      id: 'lang-carry',
      ask: text(
        'How can changing word order change the last memory?',
        '改变词序为什么能改变最终记忆？',
      ),
      when: ({ step }) => step === 0 || step === 2,
      resolve({ params: [a, b, c] }) {
        const words = RECURRENT_SENTENCES[a],
          trace = runRecurrent(words, b, c)
        const last = trace.states.at(-1)!
        return check(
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
        )
      },
    },
    {
      id: 'book-chain',
      ask: text(
        'Why does a change to the first word shrink along the path?',
        '一个词的改动沿路径传播，为什么会逐步缩小？',
      ),
      when: ({ step }) => step >= 3,
      resolve({ params: [a, b, c] }) {
        const words = RECURRENT_SENTENCES[a],
          trace = runRecurrent(words, b, c)
        return check(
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
        )
      },
    },
  ]),
  translation: defineQuestions([
    {
      id: 'seq2seq-chain',
      ask: text(
        'What probability does this decoder assign to the words it just followed?',
        '沿当前解码路径走过的这些词，联合概率是多少？',
      ),
      when: ({ step }) => step === 1,
      resolve({ params: [a, b, c] }) {
        const run = runTranslation(a, c)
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
        return check(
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
        )
      },
    },
    {
      id: 'lang-carry',
      ask: text(
        'How many coordinates are available to remember the whole source?',
        '模型用多少个坐标记住整句原文？',
      ),
      when: ({ step }) => step === 0 || step === 3,
      resolve({ params: [a, , c] }) {
        const run = runTranslation(a, c)
        return check(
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
        )
      },
    },
    {
      id: 'lang-feedback',
      ask: text(
        'What previous word actually enters the second decoding step?',
        '第二次解码实际读入的是哪个上一词？',
      ),
      when: ({ step }) => step === 2,
      resolve({ params: [a, b, c] }) {
        const run = runTranslation(a, c)
        const second = run.steps[1],
          fed = b === 0 ? second.fedTeacher : second.fedFree
        return check(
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
              (b === 0
                ? 'Teacher forcing takes the reference'
                : 'Free generation takes its guess') +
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
        )
      },
    },
  ]),
  alignment: defineQuestions([
    {
      id: 'bahdanau-credit',
      ask: text(
        'If the score for noir rises, how does this mixed context change?',
        '只提高 noir 的得分，这一步混出的上下文会怎样变化？',
      ),
      when: ({ step }) => step === 2,
      resolve({ params: [a, b, c] }) {
        const run = runAlignment(b, c),
          current = run.steps[a]
        const noirShare = current.weights[2],
          noirValue = run.annotations[2][0]
        const mixture = current.readout[0],
          sensitivity = noirShare * (noirValue - mixture)
        return check(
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
        )
      },
    },
    {
      id: 'luong-global',
      ask: text(
        'If this state used a dot score, how well would it match noir?',
        '如果改用点积评分，这个状态与 noir 的匹配分数是多少？',
      ),
      when: ({ step }) => step === 0,
      resolve({ params: [a, b, c] }) {
        const run = runAlignment(b, c),
          current = run.steps[a]
        const q = current.decoderState,
          k = run.annotations[2],
          score = q[0] * k[0] + q[1] * k[1]
        return check(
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
        )
      },
    },
    {
      id: 'probability',
      ask: text(
        'Which source word gets the biggest share in this alignment row?',
        '当前对齐行里哪个原词分到的份额最多？',
      ),
      when: ({ step }) => step === 1,
      resolve({ params: [a, b, c] }) {
        const run = runAlignment(b, c),
          current = run.steps[a],
          highest = current.weights.indexOf(Math.max(...current.weights))
        return check(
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
        )
      },
    },
    {
      id: 'mix',
      ask: text(
        'How do all three source notes contribute to this readout?',
        '三个原文笔记分别怎样参与这次读出？',
      ),
      when: ({ step }) => step === 2,
      resolve({ params: [a, b, c] }) {
        const run = runAlignment(b, c),
          current = run.steps[a],
          highest = current.weights.indexOf(Math.max(...current.weights))
        return check(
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
        )
      },
    },
    {
      id: 'cross-attention',
      ask: text(
        'Which sentence supplies the values when the target looks back?',
        '译文回看时，提供值的是哪一句？',
      ),
      when: ({ step }) => step >= 3,
      resolve({ params: [a, b, c] }) {
        const run = runAlignment(b, c),
          current = run.steps[a]
        return check(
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
        )
      },
    },
  ]),
}
export function foundationQuestions(
  slug: string,
  step: number,
  params: number[],
  memoryPosition = 0,
): LiveQuestion[] {
  return foundationQuestionSets[slug].at({ step, params, memoryPosition })
}
