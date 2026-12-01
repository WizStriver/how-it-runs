import { bookCard } from './catalog'
import { n, sigmoid, type Unit } from './types'

const domain = Array.from({ length: 101 }, (_, i) => i / 100)
const target = (x: number) => 0.5 + 0.28 * Math.sin(2 * Math.PI * x)
const inverse = (y: number) => Math.log(y / (1 - y))

export function staircase(x: number, bins: number, steep: number, offset = 0) {
  // The first and last plateaus extend beyond the interval so endpoints also have full height.
  const midpoint = (j: number) =>
    Math.max(0, Math.min(1, (j + 0.5 + offset) / bins))
  let sum = inverse(target(midpoint(0)))
  for (let j = 1; j < bins; j++) {
    sum +=
      (inverse(target(midpoint(j))) - inverse(target(midpoint(j - 1)))) *
      sigmoid(steep * (x - (j + offset) / bins))
  }
  return sigmoid(sum)
}
export function tower(x: number, y: number, steep: number) {
  const strip = (v: number) =>
    sigmoid(steep * (v - 0.25)) - sigmoid(steep * (v - 0.75))
  return sigmoid(12 * (strip(x) + strip(y) - 1.5))
}

export const ch4: Unit[] = [
  {
    ...bookCard('bumps'),
    sections: [
      'two_caveats',
      'universality_with_one_input_and_one_output',
      'extension_beyond_sigmoid_neurons',
    ],
    controls: [
      {
        label: ['Steepness k', '陡度 k'],
        min: 2,
        max: 80,
        step: 2,
        initial: 24,
      },
      {
        label: ['Left boundary', '左边界'],
        min: 0.1,
        max: 0.5,
        step: 0.05,
        initial: 0.25,
      },
      {
        label: ['Probe x', '采样点 x'],
        min: 0,
        max: 1,
        step: 0.05,
        initial: 0.5,
      },
    ],
    frames: ([k, left, x], t) => {
      const right = 0.75,
        a = (v: number) => sigmoid(k * (v - left)),
        b = (v: number) => sigmoid(k * (v - right)),
        bump = (v: number) => a(v) - b(v)
      return [
        {
          title: t('Place the first edge', '放置第一条边'),
          body: t(
            'Increasing the input weight steepens the curve. To keep the crossing at the chosen left boundary, adjust the bias at the same time. At the crossing the activation is exactly one half.',
            '增大输入权重可以让曲线更陡。要让交点留在选中的左边界，需要同步调整偏置。在交点处激活值恰好是二分之一。',
          ),
          formula: `σ(kx+b), b = −kL = ${n(-k * left)}  ·  σ(k(x−L)) ≈ ${n(a(x))}`,
          figure: {
            kind: 'lines',
            xLabel: 'x',
            yLabel: t('Activation', '激活值'),
            x: domain,
            series: [{ name: 'σ(k(x−L))', values: domain.map(a) }],
            focus: Math.round(100 * x),
          },
        },
        {
          title: t(
            'Cancel the response after a second edge',
            '用第二条边抵消右侧响应',
          ),
          body: t(
            'Both gates eventually approach one. Subtract the later gate. Between the edges only the first has turned on, so a localized bump remains.',
            '两个门最终都会趋近 1。减去靠右的门，两条边之间只剩前一个门在响应，因此留下一个局部凸台。',
          ),
          formula: `B(x) = ${n(a(x))} − ${n(b(x))} ≈ ${n(bump(x))}`,
          figure: {
            kind: 'lines',
            xLabel: 'x',
            yLabel: t('Response', '响应'),
            x: domain,
            series: [
              { name: 'L', values: domain.map(a) },
              { name: 'R', values: domain.map(b) },
              { name: 'L − R', values: domain.map(bump) },
            ],
            focus: Math.round(100 * x),
          },
        },
        {
          title: t('Scale its contribution', '调整这块凸台的贡献'),
          body: t(
            'An outgoing weight sets the height of the bump. Positive and negative contributions can be added to approximate a curve from local pieces. Change the probe to check values outside and inside the interval.',
            '输出权重决定凸台高度。正的、负的局部贡献可以叠加，拼成曲线。移动采样点，对照区间内外的响应。',
          ),
          formula: `2B(x) ≈ ${n(2 * bump(x))}  ·  −B(x) ≈ ${n(-bump(x))}`,
          figure: {
            kind: 'bars',
            label: t(
              'Same bump, different output weights',
              '同一凸台，不同输出权重',
            ),
            labels: ['B', '2B', '−B'],
            values: [bump(x), 2 * bump(x), -bump(x)],
          },
        },
        {
          title: t('Change the activation', '更换激活函数'),
          body: t(
            'A function with distinct finite limits at the two ends can also supply a normalized step. Here tanh is rescaled from [−1,1] to [0,1]. Linear layers alone compose to another linear map. ReLU has a different construction using piecewise linear segments.',
            '如果两端有不同的有限极限，就能归一化成一道台阶。这里把 tanh 从 [−1,1] 缩放到 [0,1]。纯线性层叠起来仍是线性映射。ReLU 则可用分段线性折线走另一条构造路线。',
          ),
          formula: 'g(x) = (1 + tanh(k(x−L))) / 2',
          figure: {
            kind: 'lines',
            xLabel: 'x',
            yLabel: t('Soft edge', '平滑边缘'),
            x: domain,
            series: [
              { name: 'sigmoid', values: domain.map(a) },
              {
                name: 'tanh',
                values: domain.map((v) => (1 + Math.tanh(k * (v - left))) / 2),
              },
            ],
            focus: Math.round(100 * x),
          },
        },
      ]
    },
    challenge: [
      'If you double k, must the location of the left edge change?',
      '把 k 加倍，左边界一定会跟着移动吗？',
    ],
    answer: [
      'Keep b = −kL. The slope increases while the crossing stays at L. At the boundary the smooth sigmoid remains 0.5 for every finite k.',
      '保持 b = −kL 即可。斜率变大而交点仍在 L；在边界上，有限 k 的 sigmoid 始终为 0.5。',
    ],
  },
  {
    ...bookCard('approximation'),
    sections: [
      'universality_with_one_input_and_one_output',
      'fixing_up_the_step_functions',
      'conclusion',
      'two_caveats',
    ],
    controls: [
      { label: ['Intervals', '区间数'], min: 2, max: 14, step: 1, initial: 5 },
      {
        label: ['Edge steepness', '边缘陡度'],
        min: 10,
        max: 150,
        step: 10,
        initial: 70,
      },
    ],
    frames: ([bins, k], t) => {
      const ideal = domain.map(target),
        predicted = domain.map((x) => staircase(x, bins, k))
      const levels = domain.map((x) =>
        target((Math.min(bins - 1, Math.floor(x * bins)) + 0.5) / bins),
      )
      const shifted = domain.map((x) =>
        sigmoid(
          [-0.3, 0, 0.3].reduce(
            (s, o) => s + inverse(staircase(x, bins, k, o)) / 3,
            0,
          ),
        ),
      )
      const err = (values: number[]) =>
        values.map((v, i) => Math.abs(v - ideal[i]))
      return [
        {
          title: t('Pick one height per interval', '为每段选取高度'),
          body: t(
            'On a closed, bounded interval a continuous target varies only a little over sufficiently short distances. Divide the domain into bins and sample the midpoint of each. More bins shorten the distance to a representative point.',
            '闭区间上的连续目标，在足够短的距离内变化也足够小。把定义域切成若干段，取各段中点的值作代表。段数增加时，各点离代表点更近。',
          ),
          formula: `Δx = 1 / ${bins} ≈ ${n(1 / bins)}`,
          figure: {
            kind: 'lines',
            xLabel: 'x',
            yLabel: 'f(x)',
            x: domain,
            series: [
              { name: t('Target', '目标'), values: ideal },
              { name: t('Midpoints', '中点平台'), values: levels },
            ],
          },
        },
        {
          title: t('Account for the output sigmoid', '计入输出端的 sigmoid'),
          body: t(
            'The final neuron also applies a sigmoid. For a target strictly between zero and one, build plateaus for log(y/(1−y)), then apply sigmoid to recover y. A general bounded range can first be rescaled.',
            '最后一个神经元也会做 sigmoid。因此对介于 0 与 1 之间的目标，先为 log(y/(1−y)) 搭平台，最后做一次 sigmoid 把 y 还原。其他有界范围可以先缩放。',
          ),
          formula: 'logit(y) = ln(y/(1−y))   ·   σ(logit(y)) = y',
          figure: {
            kind: 'lines',
            xLabel: 'x',
            yLabel: t('Before output activation', '输出激活之前'),
            x: domain,
            series: [
              { name: 'logit(f)', values: ideal.map(inverse) },
              { name: t('Plateaus', '平台'), values: levels.map(inverse) },
            ],
          },
        },
        {
          title: t('Build with finite slopes', '用有限斜率实际拼接'),
          body: t(
            'Start at the first height and add each change in height through a sigmoid edge. The sloping transitions are visible near bin boundaries. The largest error shown is measured on 101 points; that measurement alone cannot prove a bound everywhere.',
            '从第一段高度出发，每到一道 sigmoid 边界就加上相邻高度差。平台交界处可以看到平滑过渡。这里的最大误差来自 101 个采样点，单靠采样无法证明区间上的误差上界。',
          ),
          formula: `${t('Maximum sampled error', '采样点的最大误差')} |ŷ−y| ≈ ${n(Math.max(...err(predicted)))}`,
          figure: {
            kind: 'lines',
            xLabel: 'x',
            yLabel: t('Output', '输出'),
            x: domain,
            series: [
              { name: t('Target', '目标'), values: ideal },
              { name: t('Constructed net', '构造的网络'), values: predicted },
            ],
          },
        },
        {
          title: t('Stagger the boundaries', '把几组边界错开'),
          body: t(
            'Build three grids with displaced boundaries and average their contributions before the final sigmoid. With narrow transition windows, their worst edge effects occur at different positions. Compare the error traces. With 14 intervals and steepness 70 the three-grid maximum is slightly higher. Existence of approximating weights says nothing about how easily SGD finds them.',
            '将三套网格的边界错开，在输出 sigmoid 之前平均它们的贡献。过渡窗口足够窄时，最严重的边界偏差出现在不同位置。对照两条误差曲线。设 14 个区间、陡度 70 时，三组错位的最大采样误差反而略高。知道权重存在，还需要另外解释 SGD 能否找到它。',
          ),
          formula: `max₁ = ${n(Math.max(...err(predicted)))}  ·  max₃ = ${n(Math.max(...err(shifted)))}`,
          figure: {
            kind: 'lines',
            xLabel: 'x',
            yLabel: '|ŷ−y|',
            x: domain,
            series: [
              { name: t('One grid', '单组网格'), values: err(predicted) },
              {
                name: t('Three shifted grids', '三组错位网格'),
                values: err(shifted),
              },
            ],
          },
        },
      ]
    },
    challenge: [
      'Does a smaller sampled error establish exact equality over the entire interval?',
      '采样误差变小，能说明整个区间上完全相等吗？',
    ],
    answer: [
      'The construction targets arbitrary accuracy for continuous functions on a compact domain. A finite grid checks examples; the proof additionally controls variation inside each bin and the finite-width transitions.',
      '构造要说明的是紧致区域上连续函数可以达到任意指定精度。网格检验有限样本，证明还要控制每段内部的变化和有限宽度的过渡区。',
    ],
  },
  {
    ...bookCard('towers'),
    sections: ['many_input_variables', 'conclusion'],
    controls: [
      {
        label: ['Probe x', '采样点 x'],
        min: 0,
        max: 1,
        step: 0.1,
        initial: 0.5,
      },
      {
        label: ['Probe y', '采样点 y'],
        min: 0,
        max: 1,
        step: 0.1,
        initial: 0.5,
      },
      {
        label: ['Edge steepness', '边缘陡度'],
        min: 4,
        max: 64,
        step: 4,
        initial: 24,
      },
    ],
    frames: ([x, y, k], t) => {
      const strip = (v: number) =>
        sigmoid(k * (v - 0.25)) - sigmoid(k * (v - 0.75))
      const grid = (fn: (x: number, y: number) => number) =>
        Array.from({ length: 11 }, (_, i) =>
          Array.from({ length: 11 }, (_, j) => fn(j / 10, i / 10)),
        )
      const active: [number, number][] = [
        [Math.round(y * 10), Math.round(x * 10)],
      ]
      return [
        {
          title: t('Select x regardless of y', '先只看横坐标'),
          body: t(
            'A bump in x selects the same column band for every y. Each cell samples a point; column indices increase with x and row indices increase with y.',
            '对 x 做凸台选择，与 y 无关，所以每行得到相同的竖带。每格是一个采样点，列随 x 增大，行随 y 增大。',
          ),
          formula: `B(x) ≈ ${n(strip(x))}`,
          figure: {
            kind: 'grid',
            label: t('Vertical band', '竖向条带'),
            values: grid((a) => strip(a)),
            active,
          },
        },
        {
          title: t('Select y independently', '再单独筛选纵坐标'),
          body: t(
            'The second pair of hidden units selects a horizontal band. At a point inside the desired rectangle, both band activations are near one.',
            '第二对隐藏单元为 y 选出横带。在目标矩形内，两条带的激活值都接近 1。',
          ),
          formula: `B(y) ≈ ${n(strip(y))}`,
          figure: {
            kind: 'grid',
            label: t('Horizontal band', '横向条带'),
            values: grid((_, b) => strip(b)),
            active,
          },
        },
        {
          title: t('Open the gate at the intersection', '在交集处打开门'),
          body: t(
            'Add the two band responses. A second-layer neuron compares their sum with 1.5: a single active band is insufficient. Inspect the center and a corner.',
            '把两条带的响应相加。第二层神经元将其与阈值 1.5 比较，只有一条带亮起时还不够。分别观察中心和角落。',
          ),
          formula: `T = σ(12 × (${n(strip(x))} + ${n(strip(y))} − 1.5)) ≈ ${n(tower(x, y, k))}`,
          figure: {
            kind: 'grid',
            label: t('Tile activation', '小块激活值'),
            values: grid((a, b) => tower(a, b, k)),
            active,
          },
        },
        {
          title: t('Assign height to tiles', '给小块赋上高度'),
          body: t(
            'Place tiles next to each other and scale each by a local target height. Their weighted sum builds a surface. With d inputs, intersect d strips; with several outputs, assemble one surface per output. Finer tiling can require many more units as dimension grows.',
            '把小块并排摆好，每块乘以局部目标高度，加和即可拼成曲面。d 个输入就取 d 条带的交集；多个输出则分别拼接曲面。维度增加时，细网格需要的小块数可能急剧上升。',
          ),
          formula: 'S = 0.8T(x,y) − 0.4T(x−0.4,y−0.4)',
          figure: {
            kind: 'grid',
            label: t('Weighted tiles', '加权叠加的小块'),
            values: grid(
              (a, b) => 0.8 * tower(a, b, k) - 0.4 * tower(a - 0.4, b - 0.4, k),
            ),
            active,
          },
        },
      ]
    },
    challenge: [
      'What happens when x is inside its band but y is near zero?',
      '若 x 在带内、y 却接近零，交集会怎样？',
    ],
    answer: [
      'One band alone gives a sum near one, below the 1.5 gate. Increasing steepness sharpens the edges but does not remove the need for both inputs.',
      '仅一条带提供接近 1 的总分，低于门槛 1.5。增大陡度只会让边缘更清晰，两个输入仍须同时满足条件。',
    ],
  },
]
