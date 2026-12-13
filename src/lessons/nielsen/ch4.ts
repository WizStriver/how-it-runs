import { op, fmt, sumTerms } from './working'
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
          title: t('When should the light turn on?', '走到哪里，灯才亮一半？'),
          body: t(
            `Slide x onto the left edge ${n(left)}. The gap x − L is zero, so even a steep switch gives σ(0) = 0.5. Move x right and watch it brighten. Turn up k to make the change quicker.`,
            `把采样点 x 移到左边界 ${n(left)}。两者相差 0，乘多大的陡度 k 还是 0。把 0 送进开关函数 σ，灯就亮一半。往右移，灯变亮。调大 k，明暗交替会更快。`,
          ),
          formula: `σ(kx+b), b = −kL = ${n(-k * left)}  ·  σ(k(x−L)) ≈ ${n(a(x))}`,
          work: [
            op(t('Distance to edge', '距左边界'), `${fmt(x)} − ${fmt(left)}`, x - left),
            op(t('Adjust steepness', '乘陡度'), `${k} × (${fmt(x-left)})`, k * (x-left)),
            op(t('Light level', '开关亮度'), `1 ÷ (1 + exp(${fmt(-k * (x-left))}))`, a(x)),
          ],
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
          title: t('Turn the light off again at 0.75', '过了 0.75，怎样让灯再暗下去？'),
          body: t(
            'Keep the first switch and subtract the brightness of another that turns on at 0.75. Between the edges, the first is brighter. Far to the right both approach 1, so almost nothing remains. Try x = 1.',
            '让第二盏灯到 0.75 才亮一半，用第一盏的亮度减去第二盏。两道边界之间，第一盏更亮。越往右，两盏都接近 1，相减就接近 0。把 x 移到 1 试试。',
          ),
          formula: `B(x) = ${n(a(x))} − ${n(b(x))} ≈ ${n(bump(x))}`,
          work: [
            op(t('First switch', '第一盏'), `σ(${k} × (${fmt(x)} − ${left}))`, a(x)),
            op(t('Second switch', '第二盏'), `σ(${k} × (${fmt(x)} − 0.75))`, b(x)),
            op(t('Difference', '两者相减'), `${fmt(a(x))} − ${fmt(b(x))}`, bump(x)),
          ],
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
          title: t('Raise a bump or dig a dip', '同一段凸起，能变成凹槽吗？'),
          body: t(
            `At x = ${n(x)} the difference is ${n(bump(x))}. Count it twice for a taller bump. Subtract it from zero for a dip. The two switches still set the edges, while the multiplier sets height and sign.`,
            `在 x = ${n(x)} 的地方，两盏灯亮度相差 ${n(bump(x))}。把差值加两次，凸起就高一倍。用 0 减去它，凸起就变成凹槽。两盏灯管位置，乘的数管高度和朝向。`,
          ),
          formula: `2B(x) ≈ ${n(2 * bump(x))}  ·  −B(x) ≈ ${n(-bump(x))}`,
          strip: [{name:t('At x = ', '当前位置 x = ')+fmt(x), cells:[[bump(x), 2*bump(x), -bump(x)]]}],
          work: [
            op(t('Higher', '加倍'), `${fmt(bump(x))} + ${fmt(bump(x))}`, 2 * bump(x)),
            op(t('Lower', '凹槽'), `0 − ${fmt(bump(x))}`, -bump(x)),
          ],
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
          title: t('Can a different switch do it?', '换一种开关，还能搭出台阶吗？'),
          body: t(
            'A tanh switch goes from −1 to 1. Add 1 to get 0 to 2, then halve it. The middle still lands at 0.5. The exact curves differ, but either can form a steep edge.',
            '另一种开关 tanh 从 −1 逐渐升到 1。先加 1，范围变成 0 到 2，再除以 2，中间仍是 0.5。两条曲线形状有差别，都能搭出很陡的台阶。',
          ),
          formula: 'g(x) = (1 + tanh(k(x−L))) / 2',
          work: [
            op(t('Other switch', '另一种开关'), `tanh(${fmt(k * (x - left))})`, Math.tanh(k * (x - left))),
            op(t('Shift and halve', '上移后减半'), `(1 + ${fmt(Math.tanh(k * (x - left)))}) ÷ 2`, (1 + Math.tanh(k * (x-left))) / 2),
            op(t('Old switch', '原来的开关'), `σ(${fmt(k * (x-left))})`, a(x)),
          ],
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
      'Double k and keep the left edge at 0.25. Does the first lamp still reach half brightness at 0.25?',
      '左边界固定在 0.25，把陡度翻倍，第一盏灯还会在 0.25 亮一半吗？',
    ],
    answer: [
      'At that point x − L is 0. Doubling the multiplier still gives 0, so the lamp stays half bright there. The change gets sharper on either side.',
      '这个位置上 x − L 等于 0，乘数翻倍还是 0，灯仍然亮一半。变化的是两旁亮起来的速度。',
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
      const gaps = err(predicted)
      const worst = gaps.indexOf(Math.max(...gaps))
      const offsetScores = [-0.3,0,0.3].map(offset => inverse(staircase(domain[worst],bins,k,offset)))
      const offsetMean = offsetScores.reduce((s,v) => s + v, 0) / 3
      return [
        {
          title: t('Copy the wave one step at a time', '只用平板，怎么拼出一条波浪？'),
          body: t(
            `Cut a strip of length 1 into ${bins} equal pieces. The first midpoint is 0.5 ÷ ${bins} ≈ ${n(0.5 / bins)}. Read the wave there and set the whole piece to ${n(levels[0])}. Try more pieces. The wave changes less within each short piece.`,
            `把长为 1 的纸条均分成 ${bins} 段。第一段的中点是 0.5 ÷ ${bins} ≈ ${n(0.5 / bins)}，在曲线上读出高度 ${n(levels[0])}，整段都照这个高度铺。试着多切几段，每段内的起伏会变小。`,
          ),
          formula: `Δx = 1 / ${bins} ≈ ${n(1 / bins)}`,
          work: [
            op(t('Width', '一段多宽'), `1 ÷ ${bins}`, 1 / bins),
            op(t('First midpoint', '第一段中点'), `${fmt(1 / bins)} ÷ 2`, 0.5 / bins),
            op(t('Read the wave', '代入示例波浪'), `0.5 + 0.28 × sin(2π × ${fmt(0.5 / bins)})`, levels[0]),
          ],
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
          title: t('Work backward from the height you want', '最后还要过一道开关，前面该填几？'),
          body: t(
            `To get 0.5 out of the last switch σ, feed it 0. To get ${n(levels[0])} out, feed it about ${n(inverse(levels[0]))}. This reverse lookup is called logit. It works for heights strictly between 0 and 1.`,
            `最后还要经过开关 σ。想让它输出 0.5，前面就填 0。想输出 ${n(levels[0])}，就要填约 ${n(inverse(levels[0]))}。把期望的高度倒推回输入，这步叫 logit，适用于大于 0 且小于 1 的高度。`,
          ),
          formula: 'logit(y) = ln(y/(1−y))   ·   σ(logit(y)) = y',
          work: [
            op(t('First height', '第一段的比值'), `${fmt(levels[0])} ÷ (1 − ${fmt(levels[0])})`, levels[0] / (1 - levels[0])),
            op(t('Reverse switch', '求出输入'), `ln(${fmt(levels[0] / (1 - levels[0]))})`, inverse(levels[0])),
            op(t('Check', '代回验证'), `σ(${fmt(inverse(levels[0]))})`, levels[0]),
          ],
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
          title: t('How far did the copy miss?', '哪一段和原来的曲线差得最多？'),
          body: t(
            'Start at the first input height. At each edge add the change to the next height, then apply σ at the end. Curved switches round the corners. Check the vertical gaps at 0, 0.01, …, 1. The biggest of those 101 gaps can miss a peak between samples.',
            '先铺第一段的输入高度，到每道边界就用开关加上相邻两段的高度差，最后再过 σ。开关有坡度，拐角会变圆。每隔 0.01 量一次两条线的竖直距离，共量 101 次。两次之间还可能藏着更大的误差。',
          ),
          formula: `${t('Maximum sampled error', '采样点的最大误差')} |ŷ−y| ≈ ${n(Math.max(...err(predicted)))}`,
          probe: {
            label: t('Adjacent steps','查看相邻台阶'),
            choices: Array.from({length:bins-1},(_,i) => {
              const left = inverse(target((i+0.5) / bins)), right = inverse(target((i+1.5) / bins))
              return {
                name: `${i+1} → ${i+2}`,
                rows: [
                  op(t('Midpoints','两个中点'), `(${i+0.5}, ${i+1.5}) ÷ ${bins}`, `${fmt((i+0.5)/bins)}, ${fmt((i+1.5)/bins)}`),
                  op(t('Change before σ','开关前的高度差'), `${fmt(right)} − (${fmt(left)})`, right-left),
                  op(t('Edge contribution','在最大差距处的贡献'), `${fmt(right-left)} × σ(${k} × (${domain[worst]} − ${fmt((i+1)/bins)}))`, (right-left) * sigmoid(k*(domain[worst]-(i+1)/bins))),
                ],
              }
            }),
          },
          work: [
            op(t('Largest gap', '最大差距的位置'), t('Sample '+worst+' of 0…100', '采样点编号 '+worst+'，从 0 起'), domain[worst]),
            op(t('Distance there', '在此处相减取绝对值'), `abs(${fmt(predicted[worst])} − ${fmt(ideal[worst])})`, gaps[worst]),
          ],
          figure: {
            kind: 'lines',
            xLabel: 'x',
            yLabel: t('Output', '输出'),
            x: domain,
            focus: worst,
            series: [
              { name: t('Target', '目标'), values: ideal },
              { name: t('Constructed net', '构造的网络'), values: predicted },
            ],
          },
        },
        {
          title: t('Will three copies beat one?', '三组台阶取平均，一定更准吗？'),
          body: t(
            'Slide two copies left and right by 0.3 of a step. Average all three inputs before the last switch. Compare the tallest errors. Try 14 pieces and k = 70 for a case where averaging does worse. We chose these settings by hand. Learning them is another problem.',
            '把两组台阶分别向左、向右错开 0.3 格，加上原来一组，在最后一道开关前取平均。比较两条误差线的最高点。试试 14 段、陡度 70，平均后反而略差。这些参数是我们搭出来的，怎样靠训练找到它们还得另想办法。',
          ),
          formula: `max₁ = ${n(Math.max(...err(predicted)))}  ·  max₃ = ${n(Math.max(...err(shifted)))}`,
          work: [
            op(t('Same sample', '同一个采样点'), `x = ${domain[worst]}`, offsetScores.map(v=>fmt(v)).join(', ')),
            op(t('Mean of three', '三套输入取平均'), `(${sumTerms(offsetScores)}) ÷ 3`, offsetMean),
            op(t('After switch', '最后过开关'), `σ(${fmt(offsetMean)})`, shifted[worst]),
            op(t('New gap here', '该点的新差距'), `abs(${fmt(shifted[worst])} − ${fmt(ideal[worst])})`, err(shifted)[worst]),
          ],
          figure: {
            kind: 'lines',
            xLabel: 'x',
            yLabel: '|ŷ−y|',
            x: domain,
            focus: worst,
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
      'If all 101 sampled heights match, have we proved the entire curves match?',
      '如果量到的 101 个点都一样，两条线就一定完全重合吗？',
    ],
    answer: [
      'There could be a bump between two marks. A proof needs to control the heights between marks and at the sloping edges too. For a continuous curve on this closed interval we aim to make every gap as small as requested.',
      '两次测量之间还可能藏着一个小凸起。要保证处处都够接近，还得限制每段内部和交界处的起伏。对这个闭区间上的连续曲线，目标是让每一处的误差都小到指定程度。',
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
          Array.from({ length: 11 }, (_, j) => fn(j / 10, (10 - i) / 10)),
        )
      const active: [number, number][] = [
        [10 - Math.round(y * 10), Math.round(x * 10)],
      ]
      return [
        {
          title: t('Which squares lie in the middle columns?', '只看左右位置，哪些格子会亮？'),
          body: t(
            'Imagine a board with a light in every square. Light a square as x passes 0.25 and dim it past 0.75. Move y up and down. Every square in the same column still gets the same score because only x goes into the switches.',
            '想象棋盘上每格都有灯。横坐标 x 经过 0.25 时灯逐渐亮，经过 0.75 时灯逐渐暗。上下移动 y 看看。同一列的亮度始终相同，因为开关只读 x。',
          ),
          formula: `B(x) ≈ ${n(strip(x))}`,
          work: [
            op(t('Enter', '越过左边界'), `σ(${k} × (${x} − 0.25))`, sigmoid(k * (x - 0.25))),
            op(t('Leave', '越过右边界'), `σ(${k} × (${x} − 0.75))`, sigmoid(k * (x - 0.75))),
            op(t('This column', '当前列亮度'), `${fmt(sigmoid(k * (x - 0.25)))} − ${fmt(sigmoid(k * (x - 0.75)))}`, strip(x)),
          ],
          figure: {
            kind: 'grid',
            label: t('Vertical band', '竖向条带'),
            values: grid((a) => strip(a)),
            active,
          },
        },
        {
          title: t('Turn the strip sideways', '再把灯带横过来'),
          body: t(
            'Use the same two edges on y. Now all squares in one row get the same score. Move x without changing y. Can you point to the patch that both strips would light?',
            '把同样的两个开关接到纵坐标 y 上，这次同一行的灯同样亮。保持 y 不动，左右移动 x。试着指出哪块区域能同时落在两条亮带里。',
          ),
          formula: `B(y) ≈ ${n(strip(y))}`,
          work: [
            op(t('Enter', '越过下边界'), `σ(${k} × (${y} − 0.25))`, sigmoid(k * (y - 0.25))),
            op(t('Leave', '越过上边界'), `σ(${k} × (${y} − 0.75))`, sigmoid(k * (y - 0.75))),
            op(t('This row', '当前行亮度'), `${fmt(sigmoid(k * (y - 0.25)))} − ${fmt(sigmoid(k * (y - 0.75)))}`, strip(y)),
          ],
          figure: {
            kind: 'grid',
            label: t('Horizontal band', '横向条带'),
            values: grid((_, b) => strip(b)),
            active,
          },
        },
        {
          title: t('Keep only the overlap', '怎样只留下两条亮带的交叉处？'),
          body: t(
            `One bright strip gives about 1. Two give about 2. Choose 1.5 halfway between them. Subtract it from the sum ${n(strip(x) + strip(y))}, then multiply by 12 to make the switch sharper. Soft edges still give partial light.`,
            `一条亮带约得 1 分，两条都亮约得 2 分。把门槛设在正中间的 1.5。当前两项相加是 ${n(strip(x) + strip(y))}，减去门槛再乘 12，让开关切换得更快。边缘仍会有半明半暗的格子。`,
          ),
          formula: `T = σ(12 × (${n(strip(x))} + ${n(strip(y))} − 1.5)) ≈ ${n(tower(x, y, k))}`,
          work: [
            op(t('Add the strips', '两带相加'), sumTerms([strip(x),strip(y)]), strip(x) + strip(y)),
            op(t('Pass threshold', '跨过门槛多少'), `${fmt(strip(x) + strip(y))} − 1.5`, strip(x) + strip(y) - 1.5),
            op(t('Tile', '重叠亮度'), `σ(12 × ${fmt(strip(x) + strip(y) - 1.5)})`, tower(x,y,k)),
          ],
          figure: {
            kind: 'grid',
            label: t('Tile activation', '小块激活值'),
            values: grid((a, b) => tower(a, b, k)),
            active,
          },
        },
        {
          title: t('Build a hill and a hollow', '一块抬高，一块压低，能拼出什么地形？'),
          body: t(
            'Give the first patch a height of 0.8. Shift a copy 0.4 right and 0.4 up, then subtract 0.4 times its brightness. Where both are fully lit the height would be 0.8 − 0.4 = 0.4. Smaller patches let us follow finer changes.',
            '第一块完全亮时抬高 0.8。复制一块，往右、往上各挪 0.4，完全亮时压低 0.4。如果两块都全亮，叠在一起就高 0.8 − 0.4 = 0.4。用更小的块拼，就能跟上更细的起伏。',
          ),
          formula: 'S = 0.8T(x,y) − 0.4T(x−0.4,y−0.4)',
          work: [
            op(t('Raise', '第一块抬高'), `0.8 × ${fmt(tower(x,y,k))}`, 0.8 * tower(x,y,k)),
            op(t('Shift', '挪过的新位置'), `(${x} − 0.4, ${y} − 0.4)`, '(' + fmt(x-0.4) + ', '+fmt(y-0.4)+')'),
            op(t('Lower', '第二块压低'), `0.4 × ${fmt(tower(x-0.4,y-0.4,k))}`, 0.4 * tower(x-0.4,y-0.4,k)),
            op(t('Height', '最终高度'), `${fmt(0.8 * tower(x,y,k))} − ${fmt(0.4 * tower(x-0.4,y-0.4,k))}`, 0.8 * tower(x,y,k) - 0.4 * tower(x-0.4,y-0.4,k)),
          ],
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
      'Stand at x = 0.5 and y = 0. Does being in the bright column alone make the patch light up?',
      '站在 x = 0.5、y = 0 的地方，只踩中亮列，交叉处的灯就会亮吗？',
    ],
    answer: [
      'With steep edges one strip contributes nearly 1 and the other nearly 0. Their sum falls short of 1.5. Move y to 0.5 to let both strips contribute and watch the patch brighten.',
      '边缘很陡时，一条带约得 1 分，另一条约得 0 分，加起来够不到 1.5。把 y 移到 0.5，两条带都贡献分数，交叉处就亮起来了。',
    ],
  },
]
