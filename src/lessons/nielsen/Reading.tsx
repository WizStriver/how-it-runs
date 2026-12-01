import { useLanguage } from '../../i18n/Language'
import en from '../../../docs/lessons/nielsen-practice.md?raw'
import zh from '../../../docs/lessons/nielsen-practice.zh-CN.md?raw'
import type { Pair, Unit } from './types'

const primers: Pair[] = [
  [
    'A weight changes how strongly an input votes. A bias sets a starting score. An activation transforms the total. In z = 2x − 1, increasing x from 0 to 1 moves z from −1 to 1. Training changes the weights and biases so predictions come closer to labels.',
    '权重决定输入有几票，偏置给出起始分，激活函数把总分变成输出。在 z = 2x − 1 中，x 从 0 变到 1，z 就从 −1 变到 1。训练通过改变权重和偏置，让预测更接近标签。',
  ],
  [
    'A derivative measures how much the output changes per tiny change in the input. If b adds directly to z, and z changes a and a changes C, multiply the three local slopes along that path. When two paths carry the effect, add their contributions. δ is the change in cost per unit change in z.',
    '导数描述输入轻微变化时，输出跟着变多少。偏置 b 加进 z，z 影响激活 a，a 再影响代价 C。沿一条路径把各段斜率相乘；如果变化沿两条路径传过来，就把两路贡献相加。δ 表示 z 每变化一个极小单位时，代价对它的变化率。',
  ],
  [
    'A training loss supplies a slope for updating weights. Accuracy counts correct predictions. Validation data help choose settings such as learning rate or stopping time. Test data are kept for a final estimate. A change can improve one of these measurements and leave another worse.',
    '训练损失提供更新权重的斜率，准确率统计猜对多少。验证集帮助选择学习率、停止时机等设置。测试集留到最后再估计表现。两个指标衡量的事情不同，一个变好时另一个也可能变差。',
  ],
  [
    'To approximate a function means to match its output within a chosen tolerance. On the closed interval [0,1], a continuous target varies little over sufficiently short intervals. Assign one height to each interval. Then replace ideal sharp boundaries with combinations of smooth neurons and control the added error.',
    '逼近一个函数，是让输出误差小于指定容差。在闭区间 [0,1] 上，连续目标在足够短的区间内变化很小。先给每个小区间一个高度，再用平滑神经元组合替代尖锐边界，并控制由此引入的误差。',
  ],
  [
    'Imagine five layers with local slope ½. A small disturbance is multiplied by (½)⁵ = 1/32 along that path. A slope of 2 repeated five times instead gives 32. With multiple neurons, a matrix sends different directions through different mixtures, so a single scalar cannot describe every gradient.',
    '假设五层的局部斜率都是 ½，小扰动沿这条路径传到末端会缩成 (½)⁵ = 1/32；每层都乘 2 则变成 32。每层有多个神经元时，矩阵对不同方向做不同的混合，单个数字无法描述所有梯度。',
  ],
  [
    'A filter is a small grid of learned weights. Apply it at many positions to get a feature map. Pooling summarizes nearby responses. A recurrent net reuses weights over time, while a generative model assigns probabilities to possible observations. Ask which operation is shared and what evidence trains it.',
    '滤波器是一小张可学习的权重表，在不同位置反复使用就得到特征图。池化汇总附近响应。循环网络沿时间复用权重，生成模型给可能的观测分配概率。读第六章时，可以反复问：哪些操作在复用，用什么证据训练？',
  ],
  [
    'Two mechanisms can give identical answers on the observations you have. To distinguish them, find an input on which their predictions differ. The same reasoning separates a claim about compact rules from evidence that a particular organism or model uses those rules.',
    '两种机制可以对已有观测给出完全一样的答案。要区分它们，得找一项两者预测不同的输入。这也让我们能分清两个问题：能否写出简洁规则，以及某个生物或模型是否真在使用那条规则。',
  ],
]

const workedExamples: Pair[] = [
  [
    'Try w = 2 with targets 0, 1, 3 and 4. The slopes of ½(w−y)² are 2, 1, −1 and −2. Their mean is zero. The first two examples still give a mean slope of 1.5, so that batch alone moves w downward.',
    '设 w = 2，目标依次为 0、1、3、4。四个 ½(w−y)² 的斜率依次是 2、1、−1、−2，全量平均为零。只取前两个样本时，平均斜率仍为 1.5，这个小批量会把 w 向下推。',
  ],
  [
    'Check one weight by hand. Take x = 2, w = 0, b = 0 and target y = 1. Then z = 0, a = σ(z) = ½, C = ½(a−1)² = ⅛. The backward factors are −½, ¼ and 2. Their product gives ∂C/∂w = −¼. With step size 0.4, the new weight is 0.1 if the bias stays fixed.',
    '手算一个权重。令 x = 2、w = 0、b = 0、目标 y = 1，那么 z = 0，a = σ(z) = ½，代价 C = ½(a−1)² = ⅛。反向的三段因子依次为 −½、¼ 和 2，乘起来得 ∂C/∂w = −¼。固定偏置，步长取 0.4，新权重就是 0.1。',
  ],
  [
    'Why logarithms? For a binary label, a model assigns probability p to y = 1 and 1−p to y = 0. Independent examples multiply their probabilities. Taking the negative log turns the product into a sum of costs. A wrong prediction with target probability 0.01 costs about 4.61, compared with 0.69 at probability 0.5.',
    '为什么取对数？对于二元标签，模型给 y = 1 的概率是 p，给 y = 0 的概率是 1−p。独立样本的概率本来要相乘，取负对数就变成代价相加。模型只给真实标签 0.01 的概率时，代价约为 4.61；给 0.5 时约为 0.69。',
  ],
  [
    'The existence argument starts by choosing an error tolerance, then choosing intervals narrow enough that the target changes little inside each. Far from the boundaries, sufficiently steep sigmoids approximate the chosen plateaus. Near a boundary, adjacent heights are close by continuity. Shifted grids give another way to control boundary contributions. A plot can probe this construction at finitely many points.',
    '存在性论证先指定容许误差，再把网格划到每个区间内目标只变化一点。远离边界时，足够陡的 sigmoid 能逼近选定的平台；靠近边界时，连续性保证相邻高度相差很小。错开多组网格也是控制边界贡献的办法。图上的有限采样点可以用来检验具体构造。',
  ],
  [
    'A diagonal matrix with diagonal entries 2 and ½ maps (1,0) to (2,0) and (0,1) to (0,½). Repeating it four times stretches the first direction by 16 and shrinks the second to 1/16. Inspecting only the largest gradient could hide the shrinking direction entirely.',
    '以 2 和 ½ 为对角元的矩阵，将 (1,0) 变成 (2,0)，将 (0,1) 变成 (0,½)。重复四次，第一个方向放大 16 倍，第二个方向只剩 1/16。只看最大的梯度，就可能完全漏掉正在衰减的方向。',
  ],
  [
    'To read the book’s Theano code, follow the shape before the API names. With B images, two 3 × 3 filters map B × 1 × 6 × 6 to B × 2 × 4 × 4. Pooling halves each spatial dimension. Flatten only the non-batch axes to obtain B × 8 for the dense layer. Theano built a symbolic graph that could compile batched operations for a CPU or GPU. The book’s later erratum flags fan-out in its dense initialization where the earlier argument uses fan-in.',
    '读原书 Theano 实现时，可以先忽略函数名，沿形状追踪。B 张图用两个 3 × 3 核，把 B × 1 × 6 × 6 变成 B × 2 × 4 × 4。池化将空间边长减半，只展开批次轴之外的维度，得到交给全连接层的 B × 8。Theano 构造符号图，再把批运算编译给 CPU 或 GPU。书中后加的勘误还指出，全连接层初始化误用了输出单元数，前文推导用的是输入单元数。',
  ],
  [
    'If rules A and B agree through position 6 but differ at 8, measuring position 7 cannot separate them. Measuring 8 can reject one of the two predictions. A third rule could still agree at every tested position and differ later.',
    '两条规则在前六项一致、在第八项不同，测第七项就区分不了它们。测第八项可以排除其中一个预测；但仍可能有第三种规则在所有已测位置都吻合，直到更晚才分歧。',
  ],
]

function readRows(markdown: string) {
  return markdown
    .split(/\r?\n/)
    .filter((line) => line.startsWith('| `chap'))
    .map((line) => {
      const [location, goal, hint, route] = line
        .slice(1, -1)
        .split('|')
        .map((cell) => cell.trim().replace(/^`|`$/g, ''))
      return { location, goal, hint, route }
    })
}
const practice = { en: readRows(en), 'zh-CN': readRows(zh) }

export function Reading({ unit }: { unit: Unit }) {
  const { t, locale } = useLanguage()
  const chapterRows = practice[locale].filter((r) =>
    r.location.startsWith('chap' + unit.chapter + '.'),
  )
  const localRows = chapterRows.filter(
    (r) => r.route === '/#nielsen-' + unit.slug,
  )
  const rows = localRows.length ? localRows : chapterRows
  return (
    <div className="nn-reading-notes">
      <details>
        <summary>
          {t('A starting point for this chapter', '本章读前提示')}
        </summary>
        <p>{t(...primers[unit.chapter - 1])}</p>
        <p>{t(...workedExamples[unit.chapter - 1])}</p>
      </details>
      {!!rows.length && (
        <details>
          <summary>
            {t('Try a book exercise', '动手做一道书中练习')} · {rows.length}
          </summary>
          <p>
            {t(
              'Look up the numbered group in your own offline copy. Each hint suggests how to start.',
              '在自己的离线书稿中按编号找到题组。每条提示给出一个可以动手的起点。',
            )}
          </p>
          <ul>
            {rows.map((r) => (
              <li key={r.location}>
                <strong>{r.goal}</strong>
                <p>{r.hint}</p>
                <code>{r.location}</code>
                {!localRows.length && (
                  <a href={r.route.slice(1)}>
                    {t('Open related experiment', '打开对应实验')} →
                  </a>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
