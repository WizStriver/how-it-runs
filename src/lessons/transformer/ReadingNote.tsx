import { useLanguage } from '../../i18n/Language'
import { text, type Topic } from './outline'
import { probabilities, vocab } from './model'
import { num, pct, type Run } from './Figures'

const notes = {
  tokens: [
    text('Can a token be smaller than a word?', '一个词元可以比单词更小吗？'),
    text(
      'Yes. A vocabulary could store play and ing separately, so playing would use two IDs. The exact split depends on the tokenizer paired with the model. Our six-word vocabulary keeps the lookup small enough to see in full.',
      '可以。例如一个词表若分别收录 play 和 ing，playing 就可能对应两个 ID。实际怎么切，取决于模型配套的分词器。这里用六个整词，让你能看见整张查询表。',
    ),
  ],
  embeddings: [
    text('Where do these numbers come from?', '这些坐标是怎么来的？'),
    text(
      'The embeddings here are chosen for inspection. During real training, the loss sends an update back to the embedding rows used in the example. In this lab the position signal is generated separately by two pairs of sine and cosine waves, so moving a token changes the signal while keeping the lookup row fixed.',
      '这里的嵌入数值是为了便于观察而选取的。在实际训练中，损失会把更新信号传回本次用到的嵌入行。实验里的位置信号单独由两对正弦、余弦波生成，所以移动一个词元会改变位置信号，而它查到的嵌入行保持固定。',
    ),
  ],
  queries: [
    text('Why call this self-attention?', '为什么叫「自」注意力？'),
    text(
      'The reader and all its candidates come from the same sequence. Q and K determine how strongly two positions match. Later, those matches set the shares of V that travel between them. In cross-attention the keys and values come from a second sequence.',
      '发问的位置和所有候选都来自同一条序列，这就是「自」的含义。Q 和 K 决定一对位置的匹配分数，之后这些分数会决定 V 按多少份额传递。交叉注意力则从另一条序列取得键和值。',
    ),
  ],
  attention: [
    text('What does 100% mean here?', '这里的 100% 指什么？'),
    text(
      'Each row divides one head’s incoming information among positions. For two scores of 0 and ln(3), exponentiation gives 1 and 3. Dividing by 4 gives weights of 25% and 75%. The next-token probabilities in part 6 divide a different total among vocabulary entries.',
      '一行表示一个头怎样在各位置之间分配信息份额。假设两个分数是 0 和 ln(3)，取指数得到 1 和 3，分别除以 4，就得到 25% 与 75%。第六篇的下一词元概率分配给词表里的候选项，两者的分配对象不同。',
    ),
  ],
  block: [
    text('Normalize one row by hand', '怎样手算一次归一化？'),
    text(
      'Take [1, 3]. Its mean is 2. The centered row is [−1, 1] and the mean squared deviation is 1. Divide by √(1 + ε) to get approximately [−1, 1]. The tiny constant ε = 0.00001 keeps division defined even if all coordinates are equal. Here gain is one and offset is zero. The same operation applies to each four-number row.',
      '拿 [1, 3] 为例。均值为 2，减去均值得到 [−1, 1]，这两个偏差的平方平均为 1。再除以 √(1 + ε)，结果约为 [−1, 1]。ε 是一个很小的常数（这里为 0.00001），即使各项都相等，分母也不会变成零。实验取增益为 1、偏移为 0。界面里的每个四维词元都独立进行同样的计算。',
    ),
  ],
  generation: [
    text(
      'What happens to a candidate during sampling?',
      '采样怎样选中一个候选？',
    ),
    text(
      'Imagine three tokens with shares of 20%, 50% and 30%. Their intervals are [0, 0.2), [0.2, 0.7) and [0.7, 1). A draw of 0.65 picks the second token. In the experiment, move the draw to 0 to select the first vocabulary entry and then inspect round two.',
      '假设三个候选的份额是 20%、50%、30%，对应的区间就是 [0, 0.2)、[0.2, 0.7)、[0.7, 1)。抽到 0.65 会选中第二项。在实验里把抽样数移到 0，可以选中词表第一项，再观察第二轮。',
    ),
  ],
  learning: [
    text(
      'How can a gradient reach an earlier weight?',
      '梯度怎样传到更早的权重？',
    ),
    text(
      'Take a single connection with score s = 2w. Increasing w by a tiny amount changes s twice as much. If loss currently changes by −0.3 per unit of s, its local slope with respect to w is −0.3 × 2 = −0.6. Backpropagation repeats this chain rule along the operations and adds contributions where paths meet.',
      '假设有一条连接，分数 s = 2w。把权重 w 调大一丁点，s 的变化就是两倍。若此刻损失对 s 的局部斜率为 −0.3，那么损失对 w 的斜率就是 −0.3 × 2 = −0.6。反向传播沿计算路径重复这种链式运算，在多条路径汇合处加起各自的贡献。',
    ),
  ],
  architectures: [
    text(
      'Which parts vary in a modern language model?',
      '现代语言模型会改动哪些部件？',
    ),
    text(
      'The LLaMA architecture places RMS normalization before its sublayers, uses a SwiGLU feed-forward network and encodes positions with rotary embeddings. You can recognize the same larger decisions: what a token can read, how its row is transformed, and how the model scores the next token.',
      '例如 LLaMA 在子层之前做 RMS 归一化，前馈网络使用 SwiGLU，位置信息采用旋转嵌入。仍然可以用三个问题读懂它：一个词元能看到哪里，这一行怎样被更新，模型如何给下一项打分。',
    ),
  ],
}

export function ReadingNote({ topic }: { topic: Topic }) {
  const { locale, t } = useLanguage()
  const [title, body] = notes[topic]
  return (
    <details className="tf-reading">
      <summary>{title[locale]}</summary>
      <p>
        {body[locale]}
        {topic === 'architectures' && (
          <>
            {' '}
            <a
              href="https://arxiv.org/html/2302.13971"
              target="_blank"
              rel="noreferrer"
            >
              {t('LLaMA paper, §2.2', 'LLaMA 论文，第 2.2 节')} ↗
            </a>
          </>
        )}
      </p>
    </details>
  )
}

export function Recap({ run, tokens }: { run: Run; tokens: string[] }) {
  const { t } = useLanguage()
  const last = tokens.length - 1
  const chances = probabilities(run.logits, 1)
  const chosen = chances.indexOf(Math.max(...chances))
  const head = run.heads[0].weights[last],
    source = head.indexOf(Math.max(...head))
  return (
    <section className="tf-recap">
      <h2>
        {t(
          'Trace one prediction from beginning to end',
          '从头到尾复盘一次预测',
        )}
      </h2>
      <p>
        {t(
          'Use the fixed decoder from parts 1–7. Change the example sentence above to rerun this entire trace.',
          '这里回到前七篇的固定解码器。改变上方的示例句子，可以重新跑完整条路径。',
        )}
      </p>
      <ol>
        <li>
          <b>
            {tokens.join(' ')} → [{run.ids.join(', ')}]
          </b>
          <span>{t('Look up the input IDs.', '查出所有输入词元的编号。')}</span>
        </li>
        <li>
          <b>
            {tokens[last]} ← {tokens[source]} · {pct(head[source])}
          </b>
          <span>
            {t(
              'Largest share in head 1 at the last position.',
              '末位置在头 1 中收到的最大份额。',
            )}
          </span>
        </li>
        <li>
          <b>[{run.output[last].map((v) => num(v)).join(', ')}]</b>
          <span>
            {t(
              'Last row after both heads, shortcuts and the feed-forward network.',
              '两个头、残差与前馈网络共同得到的末位置输出。',
            )}
          </span>
        </li>
        <li>
          <b>
            → {vocab[chosen]} · {pct(chances[chosen])}
          </b>
          <span>
            {t(
              'Most probable next token at temperature 1.',
              '温度为 1 时，概率最大的下一词元。',
            )}
          </span>
        </li>
      </ol>
    </section>
  )
}
