import { useState } from 'react'
import { useLanguage } from '../../i18n/Language'
import { routeFor } from './catalog'
import type { Pair } from './types'

interface Check {
  prompt: Pair
  choices: Pair[]
  correct: number
  why: Pair
  revisit: string
}
const checks: Check[] = [
  {
    prompt: [
      'A paper describes five words with two coordinates per word. What is stored in one row of its 5 × 2 input matrix?',
      '一段方法说明把五个词写成 5 × 2 的输入矩阵。其中一行装的是什么？',
    ],
    choices: [
      ['Five probabilities', '五个概率'],
      ['Two numbers for one word', '一个词的两个坐标'],
      ['Two whole sentences', '两个完整句子'],
    ],
    correct: 1,
    why: [
      'Positions index rows. The second dimension counts coordinates per row. You can multiply each row by the same compatible weight matrix.',
      '行对应位置，第二个维度是每个位置的坐标数。各行都可以乘同一张尺寸匹配的权重矩阵。',
    ],
    revisit: 'coordinates',
  },
  {
    prompt: [
      'A translator gives the correct next word probability 0.2. Which action uses the answer for training?',
      '译文中下一个正确词的预测概率是 0.2。哪个操作用到了答案来训练模型？',
    ],
    choices: [
      ['Emit the most likely word', '输出概率最高的词'],
      ['Print 0.2 on the screen', '显示这个 0.2'],
      [
        'Use its loss and gradient to update a weight',
        '用它的损失和梯度更新权重',
      ],
    ],
    correct: 2,
    why: [
      'Prediction supplies probabilities. The known target defines the loss, and backpropagation supplies the slopes for an update.',
      '预测提供概率；已知目标确定损失，再由反向传播算出更新用的斜率。',
    ],
    revisit: 'learning',
  },
  {
    prompt: [
      'Two different source sentences give exactly the same final state. A deterministic decoder starts with the same start symbol. What happens to its first distribution?',
      '两句不同原文得到完全相同的最终状态。确定性的解码器用同一个起始符开始，第一次输出的概率分布怎样？',
    ],
    choices: [
      ['It is identical for both sentences', '两句完全相同'],
      ['It knows which sentence was longer', '能知道哪句更长'],
      [
        'It recovers the missing words from the start symbol',
        '能从起始符找回丢失信息',
      ],
    ],
    correct: 0,
    why: [
      'In the fixed-state experiment the decoder only receives that state and its previous input. With both identical, every first-step score is identical.',
      '固定状态实验里的解码器只收到这份状态和上一步输入。两者都相同时，第一步算出的所有分数也相同。',
    ],
    revisit: 'translation',
  },
  {
    prompt: [
      'Two saved source notes have values 2 and 8. At this writing step their shares are ¼ and ¾. What does the decoder read?',
      '原句两份笔记的一个坐标分别为 2 和 8。本步的份额为 ¼ 和 ¾，解码器读到多少？',
    ],
    choices: [
      ['8', '8'],
      ['6.5', '6.5'],
      ['10', '10'],
    ],
    correct: 1,
    why: [
      '¼ × 2 + ¾ × 8 = 6.5. At the next writing step the notes may stay fixed while their shares change.',
      '¼ × 2 + ¾ × 8 = 6.5。下一步原文笔记可以保持原样，取用它们的份额却可以不同。',
    ],
    revisit: 'alignment',
  },
]

export function ReadingCheck() {
  const { t } = useLanguage()
  const [answers, setAnswers] = useState<(number | null)[]>(
    checks.map(() => null),
  )
  const solved = checks.filter((c, i) => answers[i] === c.correct).length
  return (
    <section className="fd-check" aria-labelledby="fd-check-title">
      <h2 id="fd-check-title">
        {t('Can you read a methods paragraph?', '现在能读懂一段方法说明了吗？')}
      </h2>
      <p>
        {t(
          '“The encoder reads a sequence into a state. The decoder predicts the next word from the preceding word and a weighted sum of source states.” Work through four small cases before continuing.',
          '「编码器将序列读入状态；解码器根据上一个词和源状态的加权和预测下一个词。」用下面四个小例子检验自己能否把这句话算出来。',
        )}
      </p>
      {checks.map((c, i) => (
        <fieldset key={i}>
          <legend>{t(...c.prompt)}</legend>
          <div className="fd-choices">
            {c.choices.map((choice, j) => (
              <button
                key={j}
                aria-pressed={answers[i] === j}
                onClick={() =>
                  setAnswers((a) => a.map((v, k) => (k === i ? j : v)))
                }
              >
                {t(...choice)}
              </button>
            ))}
          </div>
          {answers[i] !== null && (
            <p role="status">
              <strong>
                {answers[i] === c.correct
                  ? t('Correct. ', '答对了。')
                  : t('Try again. ', '再试一次。')}
              </strong>
              {t(...c.why)}{' '}
              {answers[i] !== c.correct && (
                <a href={'#' + routeFor(c.revisit)}>
                  {t('Revisit the experiment', '回到对应实验')} ↗
                </a>
              )}
            </p>
          )}
        </fieldset>
      ))}
      <p className="fd-progress">
        {t('Solved', '已答对')} {solved} / {checks.length}
      </p>
      <details className="fd-note">
        <summary>
          {t('Try this on your first paper', '下一步，怎样开始读论文？')}
        </summary>
        <p>
          {t(
            'Start with one source sentence and its reference translation. In the method figure, label the rows and columns, then trace one output word backward to everything needed to produce it. Mark each place where one computation has to wait for another. You can now ask precisely which dependency a new method changes.',
            '先找一条原句和它的参考译文。在方法图上写明行和列各代表什么，选一个输出词，沿箭头往回找它依赖哪些量。标出哪些计算必须等待上一步。读到作者提出新方法时，就能具体追问：哪一处等待发生了变化？',
          )}
        </p>
        <p>
          {t(
            'In a results table, find the test set, the rule for choosing output words and the quality measure. A smaller training loss on “runs” describes one model prediction. A comparison of translated sentences on unseen data answers a different question.',
            '看结果表时，先找测试集、选择译词的规则，以及衡量译文质量的指标。在 runs 这个训练词上损失变小，说明这一次预测变了。要判断译文质量，还得比较模型在没见过的句子上写出了什么。',
          )}
        </p>
      </details>
    </section>
  )
}
