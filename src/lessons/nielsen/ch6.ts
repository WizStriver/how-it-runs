import { op, fmt, sumTerms } from './working'
import { bookCard } from './catalog'
import { n, sigmoid, type Unit } from './types'
import {
  scan,
  stroke,
  edges,
  convolve,
  pooling,
  convUpdate,
} from './convolution'

export const ch6: Unit[] = [
  {
    ...bookCard('convolution'),
    sections: ['introducing_convolutional_networks'],
    controls: [
      {
        label: ['Image', '图像'],
        min: 0,
        max: 2,
        step: 1,
        initial: 0,
        options: [
          ['Vertical stroke', '竖笔画'],
          ['Horizontal stroke', '横笔画'],
          ['Bent stroke', '折笔画'],
        ],
      },
      {
        label: ['Filter', '滤波器'],
        min: 0,
        max: 1,
        step: 1,
        initial: 0,
        options: [
          ['Vertical edge', '竖边缘'],
          ['Horizontal edge', '横边缘'],
        ],
      },
      {
        label: ['Window position (0–15)', '窗口位置（0–15）'],
        sweep: {
          label: ['Scan all 16 windows', '扫描全部 16 个窗口'],
          frame: 0,
        },
        min: 0,
        max: 15,
        step: 1,
        initial: 0,
      },
    ],
    frames: ([shape, filter, slot], t) => {
      const image = stroke(shape),
        kernel = edges[filter],
        raw = convolve(image, kernel),
        map = raw.map((row) => row.map((v) => Math.max(v, 0))),
        r = Math.floor(slot / 4),
        c = slot % 4
      const patch: [number, number][] = Array.from({ length: 9 }, (_, k) => [
        r + Math.floor(k / 3),
        c + (k % 3),
      ])
      const products = scan(3, (i, j) => image[r + i][c + j] * kernel[i][j])
      const pooled = pooling(map)
      const firstPool = [map[0][0], map[0][1], map[1][0], map[1][1]]
      const comparison = filter === 0
        ? t('right column minus left column', '右列减左列')
        : t('bottom row minus top row', '下行减上行')
      return [
        {
          title: t('How many places can a little window fit?', '一个小方框有几种放法？'),
          body: t(
            'A 1 marks ink, a 0 marks blank paper. Lay a 3 × 3 window on the 6 × 6 sheet. Its left edge can start at column 0, 1, 2 or 3. The same goes for rows. Slide it through the 4 × 4 = 16 positions.',
            '有笔画的格子记 1，空白记 0。在 6 × 6 的纸上放一个 3 × 3 的框。左边只能从第 0、1、2、3 列开始，上边同样有 4 种选法。移动窗口试试，一共能放 4 × 4 = 16 处。',
          ),
          formula: `(r,c) = (${r},${c})  ·  6−3+1 = 4`,
          work: [
            op(t('Top left', '起点行、列'), `${slot} ÷ 4`, t('row ' + r + ', remainder ' + c, '第 ' + r + ' 行，余数 ' + c)),
            op(t('Rows', '读取行号'), `${r} … ${r} + 2`, [r, r + 1, r + 2].join(', ')),
            op(t('Columns', '读取列号'), `${c} … ${c} + 2`, [c, c + 1, c + 2].join(', ')),
          ],
          figure: {
            kind: 'grid',
            label: t('Input pixels and current window', '输入像素与当前窗口'),
            values: image,
            active: patch,
          },
        },
        {
          title: t('Which side has more ink?', '框里哪一边的墨更多？'),
          body: t(
            `Use this rule for the highlighted patch, ${comparison}. Multiply cells on the side you add by 1, the other side by −1, and the middle by 0. Add the nine numbers below. This unflipped filter is called convolution in these networks.`,
            `只算高亮的九格，按「${comparison}」比较两侧墨量。要加的一边乘 1，要减的一边乘 −1，中间乘 0。把下方九个数相加就得 ${raw[r][c]}。这里滤波器不翻转，数学上叫互相关，卷积网络里习惯叫卷积。`,
          ),
          formula: `z = ${products.flat().join(' + ')} = ${raw[r][c]}`,
          work: [
            ...products.map((line, i) => op(
              t('Image row ' + (r + i), '图像第 ' + (r + i) + ' 行'),
              kernel[i].map((v, j) => `${image[r + i][c + j]}×(${v})`).join(' + '),
              line.reduce((a, b) => a + b, 0),
            )),
            op(t('Sum rows', '三行合计'), sumTerms(products.map(line => line.reduce((a, b) => a + b, 0))), raw[r][c]),
          ],
          figure: {
            kind: 'grid',
            label: t('Nine contributions', '九项贡献'),
            values: products,
          },
        },
        {
          title: t('Keep the matches, drop the negative scores', '只想找这个方向的边，负分怎么办？'),
          body: t(
            `Use the same nine weights at all 16 spots. Wherever the other side wins, round the negative score up to zero. This rule is called ReLU. At row ${r}, column ${c}, ${raw[r][c]} becomes ${map[r][c]}. Switch the filter and check the same spot.`,
            `16 处都用同样的九个权重。如果另一边的墨更多，得分就为负，把它改成 0。这个规则叫 ReLU。第 ${r} 行第 ${c} 列从 ${raw[r][c]} 变成 ${map[r][c]}。换个滤波器，再看同一格。`,
          ),
          formula: `a[${r},${c}] = max(0,${raw[r][c]}) = ${map[r][c]}`,
          work: [
            op(t('Raw sum', '窗口原得分'), sumTerms(products.flat()), raw[r][c]),
            op(t('Clamp at zero', '负分归零'), `max(0, ${raw[r][c]})`, map[r][c]),
            op(t('Map entry', '写回坐标'), `[${r}, ${c}]`, map[r][c]),
          ],
          figure: {
            kind: 'grid',
            label: t('Feature map', '特征图'),
            values: map,
            active: [[r, c]],
          },
        },
        {
          title: t('Save one number for every four squares', '四个格子只留一个数，留哪个？'),
          body: t(
            `The first block contains ${firstPool.join(', ')}. Keep its largest value, ${pooled[0][0]}. Do this for each group of four and the 16 scores become 4. This is max pooling. A small shift within a block can leave its winner unchanged, but crossing into another block can matter.`,
            `左上角四格是 ${firstPool.join('、')}，只保留最大的 ${pooled[0][0]}。每四格做一次，16 个分数变成 4 个，这叫最大池化。笔画在同一块内平移一点，最大值可能不变，跨到隔壁块就可能改答案。`,
          ),
          formula: t(
            '6×6 → valid 3×3 → 4×4 → max pool → 2×2',
            '6×6 → 不补边的 3×3 卷积 → 4×4 → 最大池化 → 2×2',
          ),
          work: [
            op(t('Top pair', '左上块的上排'), `max(${firstPool[0]}, ${firstPool[1]})`, Math.max(firstPool[0], firstPool[1])),
            op(t('Lower pair', '左上块的下排'), `max(${firstPool[2]}, ${firstPool[3]})`, Math.max(firstPool[2], firstPool[3])),
            op(t('Winner', '两排取大'), `max(${Math.max(firstPool[0], firstPool[1])}, ${Math.max(firstPool[2], firstPool[3])})`, pooled[0][0]),
          ],
          figure: {
            kind: 'grid',
            label: t('Pooled map', '池化后的图'),
            values: pooled,
            active: [[Math.floor(r / 2), Math.floor(c / 2)]],
          },
        },
      ]
    },
    challenge: [
      'If the window slides one square, do we need nine new weights?',
      '窗口挪一格，需要再准备九个权重吗？',
    ],
    answer: [
      'Keep the same nine weights. Each position gives another number on the map. A second filter could look for a different edge and give a second map.',
      '还是用原来那九个权重。每挪一格，图上就多一个结果。另换一张滤波器去找别的边，才会再得到一张图。',
    ],
  },
  {
    ...bookCard('train-convnet'),
    sections: [
      'convolutional_neural_networks_in_practice',
      'the_code_for_our_convolutional_networks',
    ],
    controls: [
      {
        label: ['Training example', '训练样本'],
        min: 0,
        max: 1,
        step: 1,
        initial: 0,
        options: [
          ['Vertical stroke', '竖笔画'],
          ['Horizontal stroke', '横笔画'],
        ],
      },
      {
        label: ['Step size η', '步长 η'],
        min: 0,
        max: 0.5,
        step: 0.05,
        initial: 0.2,
      },
      {
        label: ['Inspect filter', '观察滤波器'],
        min: 0,
        max: 1,
        step: 1,
        initial: 0,
        options: [
          ['Filter A', '滤波器 A'],
          ['Filter B', '滤波器 B'],
        ],
      },
    ],
    frames: ([shape, rate, h], t) => {
      const { before, after, kernelGrad, errors, winners, image } = convUpdate(shape, rate),
        labels = [t('Vertical', '竖'), t('Horizontal', '横')]
      const rawMap = convolve(image, edges[h])
      const active = winners[h].map(({row,column}) => row * 4 + column)
      const signals = h ? [0.18,-0.08] : [-0.12,0.09]
      const strongest = kernelGrad[h].flat().map(Math.abs)
      const big = strongest.indexOf(Math.max(...strongest))
      const exp = before.logits.map(z => Math.exp(z))
      const fromA = before.flat.slice(0,4).reduce((s,v) => s + v,0)
      const fromB = before.flat.slice(4).reduce((s,v) => s + v,0)
      return [
        {
          title: t('Turn one stroke into eight clues', '一笔画怎么变成八条线索？'),
          body: t(
            'Use one filter for each edge direction. Both start at 0.35 times the previous weights and add 0.05 before ReLU. Each gives 16 scores. Keep the largest of each four. Read A then B in row order, giving 4 + 4 = 8 clues.',
            '横竖两个方向各用一张滤波器。起始权重取上节的 0.35 倍，先加 0.05 再过 ReLU。每张得 16 个分数，每四格取最大值。先 A 后 B，逐行读出 4 + 4 = 8 条线索。',
          ),
          formula: '1×6×6 → 2×4×4 → 2×2×2 → 8',
          strip: [
            {name:t('Input','输入'), cells:image},
            {name:t('Filter','滤波器'), cells:edges[h]},
            {name:t('Scores','得分'), cells:before.maps[h], active},
            {name:t('Winners','取最大'), cells:pooling(before.maps[h])},
          ],
          probe: {
            label: t('Inspect one location','看任一位置的得分'),
            choices: rawMap.flat().map((v,s) => ({
              name: `${h ? 'B' : 'A'} [${Math.floor(s/4)},${s%4}]`,
              rows: [
                op(t('Filter sum','按方向相减'),sumTerms(edges[h].flat().map((w,j) => w * image[Math.floor(s/4)+Math.floor(j/3)][s%4+j%3])),v),
                op(t('Score','加偏置后取正'), `max(0, 0.35 × (${v}) + 0.05)`,before.maps[h][Math.floor(s/4)][s%4]),
              ],
            })),
          },
          work: [
            op(t('A winners', 'A 四个赢家'), sumTerms(before.flat.slice(0,4)), fromA),
            op(t('B winners', 'B 四个赢家'), sumTerms(before.flat.slice(4)), fromB),
            op(t('Vertical', '竖笔画得分'), `−0.12 × ${fmt(fromA)} + 0.18 × ${fmt(fromB)}`, before.logits[0]),
            op(t('Horizontal', '横笔画得分'), `0.09 × ${fmt(fromA)} − 0.08 × ${fmt(fromB)}`, before.logits[1]),
          ],
          figure: {
            kind: 'bars',
            label: t('Features passed to readout', '交给分类层的特征'),
            labels: before.flat.map((_, i) => (i < 4 ? 'A' : 'B') + (i % 4)),
            values: before.flat,
          },
        },
        {
          title: t('How much probability went to the right answer?', '给正确答案分到了多少概率？'),
          body: t(
            `The two scores are ${before.logits.map(v => n(v)).join(' and ')}. Softmax raises e to each score and divides by the sum. The correct label gets ${n(before.probs[shape])}. Its loss is −ln(${n(before.probs[shape])}). To find each score’s correction signal, subtract 1 for the right choice and 0 for the other.`,
            `两项得分是 ${before.logits.map(v => n(v)).join(' 和 ')}。用两项得分分别作 e 的指数，再把两个结果各自除以它们的和，这叫 softmax。正确答案分到 ${n(before.probs[shape])}，损失就是 −ln(${n(before.probs[shape])})。正确项的概率减 1，另一项减 0，就得到各自的纠错信号。`,
          ),
          formula: `p−y = [${errors.map((v) => n(v)).join(', ')}]  ·  C = ${n(before.loss)}`,
          work: [
            op(t('Four A scores','A 四项合计'),sumTerms(before.flat.slice(0,4)),fromA),
            op(t('Four B scores','B 四项合计'),sumTerms(before.flat.slice(4)),fromB),
            op(t('Vertical','竖笔画'), `−0.12 × ${fmt(fromA)} + 0.18 × ${fmt(fromB)}`, before.logits[0]),
            op(t('Horizontal','横笔画'), `0.09 × ${fmt(fromA)} − 0.08 × ${fmt(fromB)}`, before.logits[1]),
            op(t('Exponents', '分别求指数'), `exp([${before.logits.map(v => fmt(v)).join(', ')}])`, exp.map(v=>fmt(v)).join(', ')),
            op(t('Right answer', '正确项概率'), `${fmt(exp[shape])} ÷ (${sumTerms(exp)})`, before.probs[shape]),
            op(t('Signal', '正确项纠错'), `${fmt(before.probs[shape])} − 1`, errors[shape]),
            op(t('Loss', '扣多少分'), `−ln(${fmt(before.probs[shape])})`, before.loss),
          ],
          figure: {
            kind: 'bars',
            label: t('Probabilities before update', '更新前概率'),
            labels,
            values: before.probs,
          },
        },
        {
          title: t('Who should get the correction?', '一张滤波器用了 16 次，听谁的？'),
          body: t(
            `Send the correction to the winner in each block. Take the first tied winner and stop at any ReLU that was off. Multiply each surviving signal by its original pixel, then add across windows. Select any of the nine filter weights below to follow its share.`,
            `每组只把信号传给取最大值时的赢家，并列取第一个。碰到没打开的 ReLU 就停。剩下的信号分别乘上当时读到的像素，再把所有窗口的结果相加。在下方选一个滤波器权重，核对每个窗口分给它多少。`,
          ),
          formula: `∂C/∂K[u,v] = Σᵣ꜀ δ[r,c] x[r+u,c+v]  ·  η = ${rate}`,
          strip: [
            {name:t('Input','输入'), cells:image},
            {name:t('Winners','胜出位置'), cells:before.maps[h], active},
          ],
          probe: {
            label: t('Inspect a filter weight','查看 9 个权重中的一个'),
            initial:big,
            choices: kernelGrad[h].flat().map((v,s) => {
              const u = Math.floor(s/3), offset = s%3
              const parts = winners[h].map(({row,column,grad}) => grad * image[row+u][column+offset])
              return {
                name: `K[${u}, ${offset}]`,
                rows: [
                  op(t('Pool signal','回到池化层'), `${fmt(errors[0])} × (${signals[0]}) + (${fmt(errors[1])}) × (${signals[1]})`, errors[0]*signals[0] + errors[1]*signals[1]),
                  ...winners[h].map(({row,column,grad},i) => op(
                    t('Pixel','像素') + ` [${row+u}, ${column+offset}]`, `${fmt(grad)} × ${image[row+u][column+offset]}`, parts[i])),
                  op(t('Total','合计'), sumTerms(parts) || '0', v),
                ],
              }
            }),
          },
          work: [],
          figure: {
            kind: 'grid',
            label: t(
              'Gradient of selected 3 × 3 filter',
              '选中滤波器的 3 × 3 梯度',
            ),
            values: kernelGrad[h],
          },
        },
        {
          title: t('Try the same stroke again', '调过一次，再认这笔画'),
          body: t(
            `Each filter weight starts at −0.35, 0 or 0.35. Subtract ${n(rate)} times its correction signal. Update all other weights and offsets by the same rule. Try step size 0, then 0.2. Even a lower loss here leaves new handwriting untested.`,
            `滤波器权重从 −0.35、0 或 0.35 开始，减去各自的纠错信号乘以步长 ${n(rate)}。其他权重和偏置也照这个规则改。步长先试 0，再试 0.2。即使这道题的损失下降，还得拿没练过的笔迹来考。`,
          ),
          formula: `C: ${n(before.loss)} → ${n(after.loss)}`,
          probe: {
            label: t('Follow one weight','跟着一个权重看'),
            initial: big,
            choices: kernelGrad[h].flat().map((grad, i) => {
              const weight = edges[h].flat()[i] * 0.35
              return {
                name: `K[${Math.floor(i / 3)}, ${i % 3}]`,
                rows: [
                  op(t('Change', '调多少'), `−${rate} × (${fmt(grad)})`, -rate * grad),
                  op(t('New weight', '新权重'), sumTerms([weight, -rate * grad]), weight - rate * grad),
                ],
              }
            }),
          },
          work: [
            op(t('Recheck loss', '重算扣分'), `−ln(${fmt(after.probs[shape])})`, after.loss),
            op(t('Change', '和上次相比'), `${fmt(after.loss)} − ${fmt(before.loss)}`, after.loss - before.loss),
          ],
          figure: {
            kind: 'table',
            head: [
              t('Label', '标签'),
              t('Before', '更新前'),
              t('After', '更新后'),
            ],
            rows: labels.map((l, i) => [
              l,
              n(before.probs[i]),
              n(after.probs[i]),
            ]),
            highlight: shape,
          },
        },
      ]
    },
    challenge: [
      'At step size 0, does a nonzero correction change the next guess?',
      '步长调成 0，即使有纠错信号，下次猜测还会变吗？',
    ],
    answer: [
      'The guess, loss and slope can all be nonzero. But a slope of 3 would change a weight by 0 × 3 = 0. With every parameter unchanged, the same input gets the same answer.',
      '猜测、损失和斜率都可能不为 0。可即使斜率是 3，步长乘斜率也只有 0 × 3 = 0。所有参数都没变，同一输入得到的答案就一样。',
    ],
  },
  {
    ...bookCard('vision-evaluation'),
    sections: [
      'convolutional_neural_networks_in_practice',
      'recent_progress_in_image_recognition',
    ],
    controls: [
      {
        label: ['True class (0–5)', '真实类别（0–5）'],
        min: 0,
        max: 5,
        step: 1,
        initial: 2,
      },
      {
        label: ['Share from model B', '模型 B 的占比'],
        min: 0,
        max: 1,
        step: 0.1,
        initial: 0.5,
      },
    ],
    frames: ([label, mix], t) => {
      const a = [0.35, 0.25, 0.2, 0.1, 0.06, 0.04],
        b = [0.08, 0.2, 0.42, 0.05, 0.15, 0.1],
        p = a.map((v, i) => v * (1 - mix) + b[i] * mix)
      const order = p.map((_, i) => i).sort((i, j) => p[j] - p[i] || i - j),
        rank = order.indexOf(label) + 1
      return [
        {
          title: t('Two judges disagree about the picture', '两位评委意见不同，怎么合票？'),
          body: t(
            `For class C0, judge A gives 0.35 and B gives 0.08. Give B a ${n(mix * 100)}% share. The combined vote is ${n(1 - mix)} × 0.35 + ${n(mix)} × 0.08 = ${n(p[0])}. Use the same split for the other five choices. Can you make C2 win?`,
            `对 C0，评委 A 给 0.35，B 给 0.08。让 B 占 ${n(mix * 100)}%，合起来就是 ${n(1 - mix)} × 0.35 + ${n(mix)} × 0.08 = ${n(p[0])}。其余五项也照这个比例算。能让 C2 排第一吗？`,
          ),
          formula: `p = ${n(1 - mix)}pₐ + ${n(mix)}pᵦ`,
          work: a.map((v,i) => op('C'+i, `${fmt(1-mix)} × ${v} + ${fmt(mix)} × ${b[i]}`,p[i])),
          figure: {
            kind: 'bars',
            label: t('Ensemble probability', '集成概率'),
            labels: a.map((_, i) => 'C' + i),
            values: p,
          },
        },
        {
          title: t('Do you get one guess or five?', '只能猜一次，还是能猜五次？'),
          body: t(
            `Sort the six choices from high to low, breaking ties by smaller class number. The right answer C${label} is in place ${rank}. Top-1 gives a point only for first place. Top-5 gives a point for any of the first five. Try a label in second place.`,
            `把六项按分数从高到低排好，同分时编号小的在前。正确答案 C${label} 排第 ${rank}。只许猜一次，只有排第一才得分，叫 top-1。允许猜五次，排进前五都得分，叫 top-5。试着把第二名设成正确答案。`,
          ),
          formula: `rank(C${label}) = ${rank}  ·  top-1 = ${Number(rank === 1)}  ·  top-5 = ${Number(rank <= 5)}`,
          work: [
            op(t('Right class', '正确项分数'), `${fmt(1-mix)} × ${a[label]} + ${mix} × ${b[label]}`, p[label]),
            op(t('Ahead of it', '排在它前面的类别'), rank > 1 ? order.slice(0,rank-1).map(v=>'C'+v).join(', ') : t('None','没有'), rank - 1),
            op(t('Rank', '它的名次'), `${rank-1} + 1`, rank),
          ],
          figure: {
            kind: 'table',
            head: [t('Rank', '排名'), t('Class', '类别'), 'p'],
            rows: order.map((id, i) => [i + 1, 'C' + id, n(p[id])]),
            highlight: rank - 1,
          },
        },
        {
          title: t('Can we compare scores from different contests?', '两场比赛的分数能直接比吗？'),
          body: t(
            'Reading every digit of a street number is harder to score than naming a single object. Before comparing the studies in the book, ask what pictures they used, how many labels were possible and how many guesses counted. One study even learns from pictures without labels.',
            '猜一张图里是什么，和读对门牌上的整串数字，评分规则就不同。比较书里的研究前，先核对用什么图、有多少种答案、允许猜几次。表中还有一项研究连训练图的标签都没用。',
          ),
          formula: '2012 → 2014',
          work: [
            op(t('One guess', '只猜一次'), t('Rank '+rank+' ≤ 1?', '第 '+rank+' 名进第一了吗？'), Number(rank===1)),
            op(t('Five guesses', '允许猜五次'), t('Rank '+rank+' ≤ 5?', '第 '+rank+' 名进前五了吗？'), Number(rank<=5)),
            op(t('Fair comparison', '公平比较'), t('Same picture','同一张图'), t('Also match the rule','还要统一评分规则')),
          ],
          figure: {
            kind: 'table',
            head: [t('Case', '案例'), t('Question', '研究问题')],
            rows: [
              [
                'LRMD',
                t(
                  'Features learned from unlabeled images',
                  '无标签图像能学出哪些特征',
                ),
              ],
              [
                'KSH',
                t(
                  'Supervised classification on ILSVRC',
                  '在 ILSVRC 上监督分类',
                ),
              ],
              [
                'GoogLeNet',
                t('Deeper, multi-scale processing', '更深、多尺度的处理'),
              ],
            ],
          },
        },
        {
          title: t('Which change actually helped?', '多猜对了一张，功劳算谁的？'),
          body: t(
            'Imagine adding shifted copies of the pictures and a new layer together. A better score could come from either. Try each change separately, choose on validation examples and use fresh test pictures for the final check. Keep the failed attempts in the record too.',
            '假如同时加入平移过的图片，再加一层网络，多猜对一张可能是哪一项的功劳？把两项分开试，先用验证图片挑方案，最后拿留出的测试图片检查。没奏效的尝试也记下来。',
          ),
          formula: t(
            'Train → select on validation → test once',
            '训练 → 在验证集上选择 → 最后测测试集',
          ),
          work: [
            op(t('A alone', '只听 A'), `C${label}`, a[label]),
            op(t('Change B', '只改 B 的份额'), `${fmt(1-mix)} × ${a[label]} + ${mix} × ${b[label]}`, p[label]),
            op(t('Same class', '同一类别的变化'), `${fmt(p[label])} − ${a[label]}`, n(p[label] - a[label], 6)),
            op(t('Limit', '证据范围'), t('One example','只试了一张图'), t('Check new images','再看新图片')),
          ],
          figure: {
            kind: 'table',
            head: [t('Change', '改动'), t('What it tests', '验证的问题')],
            rows: [
              [
                t('Augment', '扩充数据'),
                t(
                  'Sensitivity to small label-preserving changes',
                  '对保持标签的小变化是否稳健',
                ),
              ],
              [
                t('Dropout', '随机失活'),
                t('Co-adaptation in dense features', '稠密特征的共同依赖'),
              ],
              [
                t('Ensemble', '集成'),
                t('Complementary errors across models', '模型的错误能否互补'),
              ],
            ],
          },
        },
      ]
    },
    challenge: [
      'For the right answer C2, can changing the mix improve top-1 without improving top-5?',
      '正确答案是 C2，能让第一名猜对，又让前五名的成绩不变吗？',
    ],
    answer: [
      'With A alone C2 has 0.20 and ranks third. With B alone it has 0.42 and ranks first. It is in the top five both times, so only the one-guess score changes.',
      '只听 A，C2 得 0.20，排第三。只听 B，C2 得 0.42，排第一。两次都进了前五，所以只有「猜一次」的成绩变了。',
    ],
  },
  {
    ...bookCard('sequence-memory'),
    sections: ['other_approaches_to_deep_neural_nets'],
    controls: [
      {
        label: ['Repeated steps', '重复步数'],
        min: 2,
        max: 12,
        step: 1,
        initial: 6,
      },
      {
        label: ['Recurrent weight', '循环权重'],
        min: 0.2,
        max: 1.6,
        step: 0.2,
        initial: 0.8,
      },
      {
        label: ['Forget gate f', '遗忘门 f'],
        min: 0,
        max: 1,
        step: 0.1,
        initial: 0.9,
      },
    ],
    frames: ([steps, w, f], t) => {
      const times = Array.from({ length: steps + 1 }, (_, i) => i),
        h = [0.8],
        c = [0.8]
      for (let i = 1; i <= steps; i++) {
        h.push(Math.tanh(w * h[i - 1]))
        c.push(f * c[i - 1])
      }
      const influence = h.slice(1).map(v => w * (1 - v * v))
      const previousGain = influence.slice(0,-1).reduce((a,v) => a * v, 1)
      return [
        {
          title: t('How long does a note last?', '不再写新消息，旧消息能留多久？'),
          body: t(
            `Write 0.8 once. On each silent step multiply the previous number by ${n(w)}, then use tanh to keep it between −1 and 1. The first step gives tanh(${n(0.8 * w)}) ≈ ${n(h[1])}. Reusing the same rule over time makes this a recurrent network.`,
            `先记下 0.8，之后不再输入新消息。每步都把上次的数乘 ${n(w)}，再用 tanh 把它压到 −1 和 1 之间。第一步是 tanh(${n(0.8 * w)}) ≈ ${n(h[1])}。反复把上次的结果送回同一套规则，就成了循环网络。`,
          ),
          formula: `hₜ = tanh(${n(w)}hₜ₋₁)`,
          work: [
            op(t('First product', '第一次相乘'), `0.8 × ${fmt(w)}`, 0.8 * w),
            op(t('First memory', '第一次写回'), `tanh(${fmt(0.8 * w)})`, h[1]),
            op(t('Last copy', '最后写回'), `tanh(${fmt(h[steps - 1])} × ${fmt(w)})`, h[steps]),
          ],
          figure: {
            kind: 'lines',
            xLabel: t('Time', '时间'),
            yLabel: 'h',
            x: times,
            series: [{ name: 'RNN', values: h }],
          },
        },
        {
          title: t('Would a tiny change still matter?', '第一笔写偏一点，最后还能看出来吗？'),
          body: t(
            `If the first note changes by a tiny amount, the next changes by about ${n(w * (1 - h[1] ** 2))} times as much. That factor is the weight times the slope of tanh. Multiply the bars to trace the original change. For the reused weight itself, add contributions from all its uses.`,
            `最初的数动一点，下一步约动这个幅度的 ${n(w * (1 - h[1] ** 2))} 倍。这个倍数来自权重乘上 tanh 的斜率。把图中各步的倍数连乘，就能追踪最初那点改动。若改的是共用权重，还得加上每次使用它的贡献。`,
          ),
          formula: `∂hₜ/∂h₀ = ∏ w(1−hᵢ²) ≈ ${n(
            h.slice(1).reduce((p, v) => p * w * (1 - v * v), 1),
            5,
          )}`,
          work: [
            op(t('First factor', '第一步倍率'), `${fmt(w)} × (1 − ${fmt(h[1])}²)`, influence[0]),
            op(t('Before last', '最后一步前'), steps > 1 ? influence.slice(0,-1).map(v => fmt(v)).join(' × ') : '1', previousGain),
            op(t('Include last', '再乘最后一步'), `${fmt(previousGain)} × ${fmt(influence.at(-1)!)}`, previousGain * influence.at(-1)!),
          ],
          figure: {
            kind: 'bars',
            label: t('Local slopes', '各步局部斜率'),
            labels: times.slice(1).map(String),
            values: h.slice(1).map((v) => w * (1 - v * v)),
          },
        },
        {
          title: t('Choose a fraction to keep', '如果每次都能决定留下几成呢？'),
          body: t(
            `Give the number a separate memory cell, as in an LSTM. Shut off new writing. The forget gate keeps ${n(f * 100)}% each step, so the first copy holds 0.8 × ${n(f)} = ${n(c[1])}. Compare f = 1 and f = 0. A separate output gate controls what others can read.`,
            `像 LSTM 那样给旧消息单独留一个记忆格。关掉新写入，让遗忘门每步保留 ${n(f * 100)}%，第一步就剩 0.8 × ${n(f)} = ${n(c[1])}。对比 f = 1 和 f = 0。真正让外面读到多少，另有输出门控制。`,
          ),
          formula: `cₜ = f cₜ₋₁ + i ĝ,  i=0  →  c${steps} = 0.8 × ${n(f)}^${steps} ≈ ${n(c.at(-1)!)}`,
          work: [
            op(t('First copy', '第一次保留'), `0.8 × ${fmt(f)}`, c[1]),
            op(t('Last copy', '最后一次保留'), `${fmt(c[steps-1])} × ${fmt(f)}`, c[steps]),
            op(t('Retained', '还剩最初的几成'), `${fmt(c[steps])} ÷ 0.8`, fmt(c[steps] / 0.8 * 100) + '%'),
          ],
          figure: {
            kind: 'lines',
            xLabel: t('Time', '时间'),
            yLabel: t('State', '状态'),
            x: times,
            series: [
              { name: 'RNN h', values: h },
              { name: 'LSTM c', values: c },
            ],
          },
        },
        {
          title: t('What should we remember for?', '留住这些信息，是为了答什么题？'),
          body: t(
            'After a few notes you can guess the next note and compare it to the score. Translation can check the next token against a reference. In a game, a move may only pay off many turns later. The reward over time tells the player which decisions helped.',
            '听完几个音，可以猜下一音，再对照乐谱。翻译时可以把下一个词元和参考译文对照。下棋时，一步棋的好处可能很多回合后才显现，这时就得看长期奖励。',
          ),
          formula: t(
            'state → prediction or action → next state',
            '状态 → 预测或行动 → 下一状态',
          ),
          work: [
            op(t('Switch state', '循环开关的状态'), t('After '+steps+' steps', steps+' 步后'), h[steps]),
            op(t('Memory cell', '记忆格'), `0.8 × ${fmt(f)}^${steps}`, c[steps]),
            op(t('Missing test', '还缺什么证据'), t('Remembered a number','保留了一个数'), t('Test next note or reward','验证下一音或实际奖励')),
          ],
          figure: {
            kind: 'table',
            head: [t('Task', '任务'), t('Learning signal', '学习信号')],
            rows: [
              [
                t('Language', '语言'),
                t('Next observed token', '实际的下一词元'),
              ],
              [
                t('Music', '音乐'),
                t('Next event in the score', '乐谱中的下一事件'),
              ],
              [t('Game', '游戏'), t('Reward over time', '随时间获得的奖励')],
            ],
          },
        },
      ]
    },
    challenge: [
      'Without any new writing, what keeps the original 0.8 for every step?',
      '不再写新消息，怎样让每一步都记着最初的 0.8？',
    ],
    answer: [
      'Set f = 1. Even after six copies, 0.8 × 1⁶ = 0.8. This tracks the memory cell. What a full LSTM shows outside also depends on tanh and its output gate.',
      '设 f = 1。复制六次后，0.8 × 1⁶ 仍是 0.8。这里看的是记忆格里的数，完整 LSTM 对外显示的结果还要经过 tanh 和输出门。',
    ],
  },
  {
    ...bookCard('generative-models'),
    sections: [
      'other_approaches_to_deep_neural_nets',
      'on_the_future_of_neural_networks',
    ],
    controls: [
      {
        label: ['Coupling w', '耦合权重 w'],
        min: -3,
        max: 3,
        step: 0.5,
        initial: 2,
      },
      {
        label: ['Input bit v', '输入位 v'],
        min: 0,
        max: 1,
        step: 1,
        initial: 1,
      },
    ],
    frames: ([w, v], t) => {
      const states = [
          [0, 0],
          [0, 1],
          [1, 0],
          [1, 1],
        ],
        scores = states.map(([x, h]) => Math.exp(w * x * h)),
        Z = scores.reduce((a, b) => a + b),
        p = scores.map((z) => z / Z)
      const hidden = sigmoid(w * v),
        next = (1 - hidden) * 0.5 + hidden * sigmoid(w)
      return [
        {
          title: t('List the four ways two lights can look', '两盏灯有几种亮法？'),
          body: t(
            `One light is visible and one is hidden. Each can be on or off. Give three arrangements a weight of 1 and the both-on arrangement a weight of e raised to ${n(w)}, about ${n(scores[3])}. Divide each by the total ${n(Z)} for its probability. This is a tiny restricted Boltzmann machine.`,
            `一盏灯看得见，一盏藏着，每盏都能亮或灭。给其中三种情况各记 1 份，两盏都亮时记 e 的 ${n(w)} 次方，约 ${n(scores[3])} 份。各自除以总份数 ${n(Z)} 就是概率。这是一个极小的受限玻尔兹曼机。`,
          ),
          formula: `E(v,h) = −wvh   ·   Z = Σ exp(−E) ≈ ${n(Z)}`,
          work: [
            op(t('Both on', '两盏都亮'), `exp(${w} × 1 × 1)`, scores[3]),
            op(t('All four', '全部份数'), sumTerms(scores), Z),
            op(t('Both on share', '都亮的概率'), `${fmt(scores[3])} ÷ ${fmt(Z)}`, p[3]),
          ],
          figure: {
            kind: 'table',
            head: ['v', 'h', 'E', 'P(v,h)'],
            rows: states.map(([x, h], i) => [x, h, -w * x * h, n(p[i])]),
          },
        },
        {
          title: t('Is the hidden light on?', '看到一盏灯，能猜出另一盏吗？'),
          body: t(
            `Keep only the two rows with visible light v = ${v}. The hidden light being off has weight 1. Being on has weight ${n(Math.exp(w * v))}. Its share is ${n(Math.exp(w * v))} ÷ (1 + ${n(Math.exp(w * v))}) ≈ ${n(hidden)}. Set v to 0 and see why the odds become even.`,
            `只保留能看见的灯 v = ${v} 的两行。隐藏灯灭占 1 份，亮占约 ${n(Math.exp(w * v))} 份。亮的概率是 ${n(Math.exp(w * v))} ÷ (1 + ${n(Math.exp(w * v))}) ≈ ${n(hidden)}。把 v 调到 0，看看为什么亮和灭各占一半。`,
          ),
          formula: `P(h=1 | v=${v}) = σ(wv) ≈ ${n(hidden)}`,
          work: [
            op(t('Hidden off', '隐藏灯灭'), `exp(${w} × ${v} × 0)`, 1),
            op(t('Hidden on', '隐藏灯亮'), `exp(${w} × ${v} × 1)`, Math.exp(w * v)),
            op(t('Chance of on', '亮的概率'), `${fmt(Math.exp(w*v))} ÷ (1 + ${fmt(Math.exp(w*v))})`, hidden),
          ],
          figure: {
            kind: 'bars',
            label: t('Hidden-bit probability', '隐藏位概率'),
            labels: ['h=0', 'h=1'],
            values: [1 - hidden, hidden],
          },
        },
        {
          title: t('Now generate the visible light again', '反过来，再决定一次看得见的灯亮不亮'),
          body: t(
            `If the hidden light is off, the visible light comes on half the time. If it is on, the chance is ${n(sigmoid(w))}. Weight these two chances by how likely each hidden state was. The result ${n(next)} is the probability after one Gibbs step.`,
            `隐藏灯灭时，看得见的灯有一半机会亮。隐藏灯亮时，机会约为 ${n(sigmoid(w))}。把两种机会分别乘上隐藏灯灭、亮的概率，再相加，就得到 ${n(next)}。这算出了一步吉布斯采样后的概率。`,
          ),
          formula: `P(v′=1 | v) = (1−pₕ) × 0.5 + pₕσ(w) ≈ ${n(next)}`,
          work: [
            op(t('If off', '走灭这一路'), `(1 − ${fmt(hidden)}) × 0.5`, (1 - hidden) * 0.5),
            op(t('If on', '走亮这一路'), `${fmt(hidden)} × ${fmt(sigmoid(w))}`, hidden * sigmoid(w)),
            op(t('Either path', '两路相加'), sumTerms([(1 - hidden) * 0.5, hidden * sigmoid(w)]), next),
          ],
          figure: {
            kind: 'bars',
            label: t('Generated-bit probability', '生成位概率'),
            labels: ['v′=0', 'v′=1'],
            values: [1 - next, next],
          },
        },
        {
          title: t('Did the model actually help someone?', '模型能生成东西，就一定帮得上忙吗？'),
          body: t(
            'Guessing whether a light is on and making a new light pattern are different tests. A helpful interface needs another check. Did people finish their task? The book asks how the people who use a system shape the data available for its next version.',
            '猜灯亮没亮、生成一组新灯光，各有各的检验办法。要判断界面是否有用，还得看人有没有办成事。下一版能学到什么，也受到哪些人来用、哪些人愿意反馈的影响。',
          ),
          formula: t(
            'input → model → interaction → observed data',
            '输入 → 模型 → 交互 → 被观测的数据',
          ),
          work: [
            op(t('Repeat input', '生成原值的概率'), v === 1 ? 'P(1)' : '1 − P(1)', v === 1 ? next : 1 - next),
            op(t('New question', '换个检验目标'), t('Task completed?','任务办成了吗？'), t('No task outcomes here','此处没有完成记录')),
          ],
          figure: {
            kind: 'table',
            head: [t('Claim', '主张'), t('Evidence to seek', '需要的证据')],
            rows: [
              [
                t('Recognizes an object', '能认物体'),
                t('Held-out labeled examples', '留出的带标签样本'),
              ],
              [
                t('Models the input', '能建模输入'),
                t('Distribution on unseen observations', '对未见观测的分布'),
              ],
              [
                t('Understands intent', '能理解意图'),
                t(
                  'Task success across users and settings',
                  '跨用户、环境的实际任务成功率',
                ),
              ],
            ],
          },
        },
      ]
    },
    challenge: [
      'If w = 0, can seeing one light tell you whether the other is on?',
      '把 w 调到 0，看见一盏灯亮，能帮你猜另一盏的状态吗？',
    ],
    answer: [
      'All four arrangements now have weight 1 because e⁰ = 1. Whichever visible light state you choose, the hidden light is on in one of its two equally likely rows. Its chance stays at one half.',
      '因为 e⁰ = 1，四种亮法现在各占 1 份。无论能看见的灯亮还是灭，剩下两种情况中都是一种亮、一种灭，机会各一半。',
    ],
  },
]
