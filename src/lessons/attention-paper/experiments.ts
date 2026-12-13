import { testScores, variation, trainingRound, batchRows, targetShares, bleuRound, letterPairs, lengthScore } from './experimentSamples'
import type { Frame, Pair, PaperNode, Reading } from './types'
import { adamSteps, beamTrace, corpusBleu, learningRate, pathFrontier, scheduleSteps, spanScore } from './experimental-math'

const pair = (en: string, zh: string): Pair => [en, zh]
const number = (n: number | string): Pair => [String(n), String(n)]
const row = (en: string, zh: string, value: string, magnitude?: number): Reading =>
  ({ label: [en, zh], value, magnitude })
const frame = (title: Pair, detail: Pair, ...rows: Reading[]): Frame => ({ title, detail, rows })
function need(id: string, en: string, zh: string, apply: (choice: number) => Pair, choiceFor?: (choice: number) => number) {
  return { id, ask: pair(en, zh), apply, choiceFor }
}
const referenceWord = (choice: number) => choice === 0 ? 'cat' : 'dog'
const publishedScore = (choice: number) => [28.4, 41.0, 41.8][choice].toFixed(1)
const fixed = (value: number, digits = 3) => value.toFixed(digits)

const complexity: PaperNode = {
  view: { figure: () => import('./ScalePictures').then(m => m.Links) },
  id: 'complexity', section: '§4 · Table 1',
  title: pair('When does connecting every pair cost less?', '每两个位置都连起来，什么时候反而省计算？'),
  intro: pair('If everyone in a group can talk at once, how much work is it to hear everyone? Compare sentences of four and sixteen pieces, called tokens. Each carries eight numbers. Count how many pairs have to meet, then how long the last one waits.',
    '如果大家能同时说话，听完所有人的意见还要做多少事？把句子切成 4 小段或 16 小段，每段叫一个词元，带着 8 个数。先数要比较多少对，再看最后一个要等多久。'),
  control: pair('Tokens in the sequence', '序列中的词元数'),
  options: [number(4), number(16)],
  needs: [need('path-count', 'How many relays separate the first and last tokens?', '首尾两个词元之间要传递几次？',
    i => {
      const n = [4, 16][i]
      return pair('For your '+n+' tokens, a chain takes '+(n-1)+' hops from first to last. Full attention can connect them in one layer even when its arithmetic cost is greater.',
        '你的序列有 '+n+' 个词元。逐个传递需要 '+(n-1)+' 步，全局注意力一层即可连通首尾，即使它的计算主项更大。')
    })],
  run(i) {
    const n = [4, 16][i], d = 8, k = 2, r = 2
    const full = n * n * d, recurrent = n * d * d
    const conv = k * n * d * d, local = r * n * d
    return {
      frames: [
        frame(pair('Count links before counting arithmetic', '先数连接，再数计算'),
          pair(`Each of the ${n} pieces can check all ${n} pieces, including itself. That makes ${n*n} links. If each can check just two, we get about ${n*2}. The paper ignores small differences at the ends of the sentence.`,
            `让 ${n} 个词元各自查看 ${n} 个位置，也算自己，共 ${n*n} 条连线。要是每个只能看两个位置，就约有 ${n*2} 条。和论文一样，先忽略句子两端的小差别。`),
          row('Full · n × n', '全局 · n × n', n + ' × ' + n + ' = ' + n*n),
          row('Local · n × r', '局部 · n × r', n + ' × 2 = ' + n*r)),
        frame(pair('Estimate the mixing work', '估算位置间混合所需计算'),
          pair(`A full comparison uses 8 numbers per link, about ${n*n} × 8 = ${full}. A recurrent layer processes one word at a time and mixes 8 inputs into 8 outputs, about ${n} × 8 × 8 = ${recurrent}. A convolution here reads two words at a time. These counts leave out other layers and hardware.`,
            `全局比较时，每条连线算 8 格，约 ${n*n} × 8 = ${full}。循环网络逐词处理，每个词把 8 个输入混成 8 个输出，约 ${n} × 8 × 8 = ${recurrent}。这里的卷积每次读两个词。这些估算只计这部分工作，实际耗时还受设备和其他层影响。`),
          row('Full · n²d', '全局 · n²d', n+' × '+n+' × '+d+' = '+full, full / Math.max(full,conv)),
          row('Recurrent · nd²', '递归 · nd²', n+' × '+d+' × '+d+' = '+recurrent, recurrent / Math.max(full,conv)),
          row('Convolution · knd²', '卷积 · knd²', k+' × '+n+' × '+d+' × '+d+' = '+conv, conv / Math.max(full,conv)),
          row('Local · rnd', '局部 · rnd', r+' × '+n+' × '+d+' = '+local, local / Math.max(full,conv))),
        frame(pair('Compare waiting and travel distance', '比较等待与传播距离'),
          pair('Read each pair as rounds of waiting in one layer, then hops from the first word to the last. O(1) means a fixed number of rounds as the sentence grows. O(n) grows with sentence length. If each layer doubles the reach, 1 → 2 → 4 → 8 → 16 takes four layers. This is the log₂ n in the table for k = 2. A local window spanning r positions needs roughly n/r hops. Writing the translation still takes one word at a time.',
            '每行先看一层里要等几轮，再看首尾传话要跳几次。O(1) 表示句子变长，轮数也固定。O(n) 表示句长翻倍，轮数也约翻倍。膨胀卷积若每层把范围翻倍，1 → 2 → 4 → 8 → 16 共四层，这就是表中 k = 2 时的 log₂ n。若局部每次跨约 r 个位置，大约要跳 n/r 次。写译文时依然要一个词接一个词地写。'),
          row('Full attention', '全局注意力', 'O(1) · O(1)'), row('Recurrent', '递归', 'O(n) · O(n)'),
          row('Dilated convolution', '膨胀卷积', 'O(1) · O(logₖ n)'), row('Local attention', '局部注意力', 'O(1) · O(n/r)')),
      ],
      question: pair('Which mixing term is smaller at this length?', '对于当前句长，哪种混合计算的主项较小？'),
      answers: [pair('Full attention', '全局注意力'), pair('Recurrence', '递归')], correct: i,
      reason: pair('At n = ' + n + ' and d = 8, n²d = ' + full + ' while nd² = ' + recurrent + '. Their ratio is n/d = ' + n/d + '.', 'n = ' + n + '、d = 8 时，n²d = ' + full + '，nd² = ' + recurrent + '，二者比值 n/d = ' + n/d + '。'),
    }
  },
}
const pathCount: PaperNode = {
  view: { figure: () => import('./ExperimentFigure').then(m => m.SeatPath) },
  id: 'path-count', section: '§2, §4',
  title: pair('How far can one message travel in a step?', '一步能把消息传多远？'),
  intro: pair('Seat eight needs the message on seat one. Compare whispering only to the person next to you with announcing it to everyone. Each seat stands for a word that might need a clue from the start of a sentence.',
    '第八个座位需要第一个座位的消息。试试只告诉身边的人，再试试让所有人都听见。每个座位代表句子里的一个词，末尾的词可能需要开头的线索。'),
  control: pair('Delivery rule', '传递规则'),
  options: [pair('One neighbor per step', '每步只给下一个人'), pair('Everyone hears directly', '一步可直达所有人')], needs: [],
  run(i) {
    const hops = pathFrontier(i, 2).hops
    return {
      frames: [0, 1, 2].map(index => {
        const {hops: step, reachable: last} = pathFrontier(i, index)
        return frame([pair('Place the message', '放下消息'), pair('Send once', '传递一次'), pair('Read at the destination', '在终点读取')][index],
          i === 0 ? pair(`The first person already knows the message. After ${step} handoffs the last person to hear it is in seat ${last}. Count the gaps between seats to see why eight people need seven handoffs.`,
            `第一个人已经知道消息。传了 ${step} 次，最远到第 ${last} 个座位。数座位之间的空隙，就能看出为什么八个人只需传七次。`) :
            pair('The person in seat 1 can speak directly to seat 8. Everyone else can listen in the same round. The last seat has to wait for only one announcement.',
              '第 1 个座位可以直接说给第 8 个座位听。其他人也能同时听到，所以最后一个座位只用等一轮。'),
          row('Hops', '已传递次数', String(step)), row('Reachable seats', '已经收到的座位', Array.from({length:last}, (_, k) => k + 1).join(' · '), last/8))
      }),
      question: pair('What is the shortest path from seat 1 to seat 8 under this rule?', '按当前规则，第 1 个座位到第 8 个座位的最短路径有几步？'),
      answers: [number(7), number(1)], correct: i,
      reason: pair('Seat 8 is reached after ' + hops + (hops === 1 ? ' hop.' : ' hops.'), '第 8 个座位在 ' + hops + ' 步后收到消息。'),
    }
  },
}
const training: PaperNode = {
  view: { figure: () => import('./TrainingNumbers').then(m => m.Training) },
  id: 'training', section: '§5',
  title: pair('How does seeing the answer teach a weight?', '看到参考答案之后，权重是怎样学会调整的？'),
  intro: pair('Fill in “the ___” with cat or dog. The first guess is a tie. Reveal the answer, adjust just one number and see whether the correct word gets a better chance on the next try.',
    '给 the ___ 填上 cat（猫）或 dog（狗）。第一次猜测，两者机会各半。揭晓答案后，只调一个数，再猜一次，看看正确的词能不能多拿一点机会。'),
  control: pair('Reference token after “the”', '“the” 后的参考词元'),
  options: [pair('cat', 'cat（猫）'), pair('dog', 'dog（狗）')],
  needs: [
    need('batching', 'Where does the reference word for this update come from?', '这次更新所用的参考词来自哪里？',
      i => pair('In your batch the paired reference translation contains “the '+referenceWord(i)+'”. The decoder receives “the” before it is asked to predict “'+referenceWord(i)+'”.',
        '你的批次中，配对的参考译文含有 “the '+referenceWord(i)+'”。解码器先接收 the，再被要求预测 '+referenceWord(i)+'。')),
    need('adam', 'How does Adam turn the slope into a weight update?', 'Adam 怎样把斜率变成一次权重更新？',
      i => pair('Back at the first update, Adam’s corrected slope has sign '+(i ? '+' : '−')+'. With the toy rate of 0.2, subtracting the normalized slope moves w to '+(i ? '−0.2' : '+0.2')+'.',
        '回到第一次更新，Adam 校正后的斜率符号是 '+(i ? '+' : '−')+'。示例步长取 0.2，减去归一化的斜率后，w 变为 '+(i ? '−0.2' : '+0.2')+'。')),
    need('schedule', 'What would set the size of this move in the original model?', '在原模型中，这一步迈多大由什么决定？',
      i => pair('The schedule supplies a positive rate, while the slope sets the sign. For reference “'+referenceWord(i)+'”, a different rate changes how far w moves in the same direction.',
        '学习率调度提供正的步长，斜率决定方向。参考词为 '+referenceWord(i)+' 时，更换学习率会改变 w 沿当前方向移动的幅度。'), () => 1),
    need('smoothing', 'What changes if the reference gets less than all of the target mass?', '如果不给参考词全部目标概率，斜率会怎样？',
      i => pair('In your two-word vocabulary, moving 0.1 from “'+referenceWord(i)+'” to the other word changes the slope from '+(i ? '+0.5 to +0.4' : '−0.5 to −0.4')+' at the initial tie.',
        '在你的双词表里，把 0.1 从 '+referenceWord(i)+' 分给另一个词时，起始平局位置的斜率从 '+(i ? '+0.5 变为 +0.4' : '−0.5 变为 −0.4')+'。'), () => 1),
    need('dropout', 'When a branch is dropped, can the decoder still receive its input?', '丢弃子层支路后，解码器还能接收到原输入吗？',
      i => pair('On the “'+referenceWord(i)+'” example, dropout can change hidden activations while the residual input survives. The paired reference and the rule for comparing the prediction to it stay fixed.',
        '参考词为 '+referenceWord(i)+' 时，dropout 可以改变隐藏层活动，残差直连仍传递输入。配对参考词和比较预测与参考的规则保持相同。')),
  ],
  run(i) {
    const { target, slope, delta, cat, targetP } = trainingRound(i)
    return {
      frames: [
        frame(pair('Predict from the reference prefix', '根据参考译文的前缀预测'),
          pair(`The model sees “the” and guesses before we show it “${target}”. We start its dial w at zero, so both words get the same score and split 100% equally. In training, pairing each position with the following word gives us the answer to check against.`,
            `只给模型看 the，猜完才告诉它答案是 ${target}。一开始旋钮 w 在零，两词得分相等，所以各占一半。训练时，把每个位置和它后面的词配成一对，就有了能核对的答案。`),
          row('Visible target input', '当前可见的目标输入', '〈start〉 the'), row('Reference next token', '参考译文的下一个词元', target),
          row('P(cat) · P(dog)', 'P(cat) · P(dog)', '0.500 · 0.500')),
        frame(pair('Turn the miss into a direction', '把误差变成调整方向'),
          pair(`The dial raises the score for cat. Give cat a target of 1 when it is correct and 0 otherwise. For this two-word loss, the slope is its chance minus its target. We got ${slope}, so we should turn the dial ${i ? 'down' : 'up'} to make the mistake smaller.`,
            `旋钮越大越偏向猫。答案是猫时，给猫的目标是 1，否则是 0。在这道二选一题里，损失的斜率等于猫的概率减去目标值。算得 ${slope}，所以要把旋钮调${i ? '小' : '大'}，让错误变小。`),
          row('Reference indicator · cat', 'cat 的参考标记', String(1-i)), row('Slope', '斜率', '0.5 − ' + (1-i) + ' = ' + slope)),
        frame(pair('Predict again with the updated weight', '用更新后的权重再预测'),
          pair(`Adam uses the sign of this first slope to move w by about 0.2, a step we picked for visibility. The chance of ${target} rises from 50% to ${fixed(100 * targetP, 1)}%. We track the penalty with −ln(chance), which falls as the correct word gets more likely. The paper varies the step size.`,
            `第一次更新时，Adam 根据斜率的正负把 w 移动约 0.2。这里把步子设大一点方便看，论文会逐步调节。正确答案 ${target} 的概率从 50% 升到 ${fixed(100 * targetP, 1)}%。用概率的自然对数取负数来记损失，答对的机会越大，损失越小。`),
          row('w before → after', 'w 更新前 → 更新后', '0 → ' + fixed(delta,2)),
          row('P(cat) · P(dog)', 'P(cat) · P(dog)', fixed(cat) + ' · ' + fixed(1-cat)),
          row('Loss before → after', '损失更新前 → 更新后', '0.693 → ' + fixed(-Math.log(targetP)))),
      ],
      question: pair('Which direction did this reference move w?', '这个参考词让 w 朝哪个方向变化？'),
      answers: [pair('Up, favoring cat', '增大，更偏向 cat'), pair('Down, favoring dog', '减小，更偏向 dog')], correct: i,
      reason: pair('The reference was ' + target + '. The slope was ' + slope + ', so w moved to ' + fixed(delta,2) + ' and P(' + target + ') rose to ' + fixed(targetP) + '.', '参考词是 ' + target + '，斜率为 ' + slope + '，w 调至 ' + fixed(delta,2) + '，P(' + target + ') 升到 ' + fixed(targetP) + '。'),
    }
  },
}
const gradient: PaperNode = {
  view: { figure: () => import('./ScalePictures').then(m => m.Gradient) },
  id: 'gradient', section: '§5.3',
  title: pair('Which direction is downhill?', '朝哪个方向走会下坡？'),
  intro: pair('Turn a dial toward 1. The penalty is how far you miss, squared, so missing by two costs four. Start on either side and see how two tiny moves reveal which way is downhill.',
    '把旋钮调到 1 就算成功。偏差自己乘自己就是损失，所以偏 2 要扣 4 分。从两边分别出发，轻轻往左、往右试一试，哪边会下坡？'),
  options: [number(0), number(2)], control: pair('Starting weight w', '起始权重 w'), needs: [],
  run(i) {
    const w = i*2, loss = (x:number)=>(x-1)**2, slope = 2*(w-1), next = w - 0.1*slope
    return {
      frames: [
        frame(pair('Probe either side', '查看左右两边'), pair(`The dial is at ${w}. Try ${fixed(w - 0.1, 1)} and ${fixed(w + 0.1, 1)}. For each trial subtract 1 and square the result. The lower number marks the better direction. We call this penalty L(w) = (w − 1)².`,
          `旋钮停在 ${w}。试试 ${fixed(w - 0.1, 1)} 和 ${fixed(w + 0.1, 1)}，每次把读数减 1 再平方，哪边小就往哪边走。这份损失写作 L(w) = (w − 1)²。`),
          row('L(w − 0.1)', 'L(w − 0.1)', fixed(w-.1,1)+' → ('+fixed(w-1.1,1)+')² = '+fixed(loss(w-.1),2)), row('L(w + 0.1)', 'L(w + 0.1)', fixed(w+.1,1)+' → ('+fixed(w-.9,1)+')² = '+fixed(loss(w+.1),2))),
        frame(pair('Step against the slope', '沿斜率反方向迈一步'), pair(`Read the slope as the change in penalty divided by the distance between trials. Here the distance is 0.2. Subtract a tenth of the slope from the old setting, ${w} − 0.1 × (${slope}) = ${next}. Did the penalty fall?`,
          `用右边的损失减左边的损失，除以试探点的距离 0.2，得到斜率。从旧读数减掉斜率的十分之一，${w} − 0.1 × (${slope}) = ${next}。损失降了吗？`),
          row('Slope', '斜率', '('+fixed(loss(w+.1),2)+' − '+fixed(loss(w-.1),2)+') ÷ 0.2 = '+fixed(slope,1)), row('w → w − 0.1 × slope', 'w → w − 0.1 × 斜率', w + ' → ' + fixed(next,1)), row('Loss', '损失', '1.00 → '+fixed(loss(next),2))),
      ],
      question: pair('Which way lowers the loss from here?', '从此处出发，哪个方向会让损失下降？'),
      answers: [pair('Increase w', '增大 w'), pair('Decrease w', '减小 w')], correct: i,
      reason: pair('The slope is ' + slope + '. Moving to ' + fixed(next,1) + ' reduces loss to ' + fixed(loss(next),2) + '.', '斜率为 ' + slope + '，移到 ' + fixed(next,1) + ' 后损失降为 ' + fixed(loss(next),2) + '。'),
    }
  },
}
const adam: PaperNode = {
  view: { figure: () => import('./TrainingNumbers').then(m => m.Adam) },
  id: 'adam', section: '§5.3',
  title: pair('How does Adam remember an earlier slope?', 'Adam 怎样记住上一步的斜率？'),
  intro: pair('Yesterday the slope pointed uphill to the right. Today it might point the other way. Should we turn the dial all the way back? Adam remembers both the direction and size of earlier slopes. Try changing just the second slope.',
    '上一步发现右边高，下一步又可能发现左边高。要把刚调过的旋钮完全拧回去吗？Adam 会记住以前的方向和幅度。只换第二步的斜率试试看。'),
  control: pair('Second slope', '第二步斜率'), options: [number('+1'), number('−1')],
  needs: [need('gradient', 'Which way would the newest slope alone move the weight?', '只看最新一次斜率，权重会往哪边走？',
    i => pair('Your newest slope is '+(i ? '−1' : '+1')+', pointing downhill toward '+(i ? 'larger' : 'smaller')+' w. Adam also remembers the first +1 slope, so its second move is '+(i ? '+0.0053' : '−0.1000')+'.',
      '你最新的斜率为 '+(i ? '−1' : '+1')+'，下坡方向是让 w '+(i ? '变大' : '变小')+'。Adam 还记得第一次的 +1，因此第二次移动量为 '+(i ? '+0.0053' : '−0.1000')+'。'), i => 1-i)],
  run(i) {
    const g = i === 0 ? 1 : -1
    const [one,two] = adamSteps([1,g], .1)
    return {
      frames: [
        frame(pair('Start two running averages', '从零开始记两笔均值'), pair('Start both notes at zero. The direction note m keeps 90% of its old value and 10% of the new slope, so 0.9 × 0 + 0.1 × 1 = 0.1. The size note v keeps 98% and adds 2% of the squared slope, giving 0.02.',
          '两份记录都从 0 开始。方向记录 m 留下 90% 的旧值，加上 10% 的新斜率，所以 0.9 × 0 + 0.1 × 1 = 0.1。大小记录 v 留下 98% 的旧值，加上 2% 的斜率平方，得到 0.02。'),
          row('m₁ = .9m₀ + .1g₁', 'm₁ = .9m₀ + .1g₁', fixed(one.first,2)), row('v₁ = .98v₀ + .02g₁²','v₁ = .98v₀ + .02g₁²',fixed(one.second,2))),
        frame(pair('Correct for starting at zero', '校正零起点带来的偏差'), pair(`The second slope is ${g}. Our direction note becomes 0.9 × 0.1 + 0.1 × (${g}) = ${fixed(two.first, 2)}. Starting at zero diluted both notes. Divide by the weight actually given to the two observations, 1 − 0.9² for m and 1 − 0.98² for v.`,
          `第二次斜率是 ${g}。方向记录变成 0.9 × 0.1 + 0.1 × (${g}) = ${fixed(two.first, 2)}。起初填的零拉低了两份记录。把它们各自除以两次观察合计的份额，m 除以 1 − 0.9²，v 除以 1 − 0.98²。`),
          row('m₂ → m̂₂', 'm₂ → m̂₂', fixed(two.first,2)+' → '+fixed(two.mean,4)), row('v₂ → v̂₂', 'v₂ → v̂₂',fixed(two.second,4)+' → '+fixed(two.square,2))),
        frame(pair('Move the weight', '更新权重'), pair('Divide the corrected direction by the square root of the corrected size, adding a tiny 10⁻⁹ to the divisor. Multiply by −0.1 to move downhill. Compare the second move with the first. Opposite slopes partly cancel in the direction note.',
          '用修正后的方向记录除以大小记录的平方根，分母再加极小的 10⁻⁹ 防止除零。乘 −0.1 就是这一步往下坡走的量。比较前后两步，反向的斜率会在方向记录里互相抵消一部分。'),
          row('First update', '第一次更新量', fixed(one.delta,4)), row('Second update', '第二次更新量',fixed(two.delta,4)), row('w after two updates', '两步后的 w',fixed(two.weight,4))),
      ],
      question: pair('What is the approximate second weight update?', '第二步的权重变化量大约是多少？'),
      answers: [number('−0.1000'), number('+0.0053')], correct: i,
      reason: pair('For slopes +1 and ' + g + ', the corrected mean is ' + fixed(two.mean,4) + ' and Δw = ' + fixed(two.delta,4) + '.', '两步斜率为 +1、' + g + ' 时，校正后均值为 ' + fixed(two.mean,4) + '，Δw = ' + fixed(two.delta,4) + '。'),
    }
  },
}
const schedule: PaperNode = {
  view: { figure: () => import('./ExperimentFigure').then(m => m.RatePlot) },
  id: 'schedule', section: '§5.3 · Eq. 3',
  title: pair('Which limit sets the learning rate?', '究竟是哪一项决定学习率？'),
  intro: pair('When learning starts, a large step could overshoot. Later, small steps help fine-tune the result. Compare steps 2,000, 4,000 and 16,000 to see when the paper stops increasing the step size, called the learning rate.',
    '刚开始学，步子太大容易走过头。后面做细调时也需要小步子。试试第 2000、4000 和 16000 步，找出论文里什么时候停止加大步子。控制步子大小的数叫学习率。'),
  options: scheduleSteps.map(number), control: pair('Training step', '训练步数'), needs: [],
  run(i) {
    const step = scheduleSteps[i], warm = step*4000**-1.5/Math.sqrt(512), decay = 1/Math.sqrt(step*512)
    const rate = learningRate(step)
    return {
      frames: [
        frame(pair('Compare both limits', '比较两个上限'), pair('The paper picks a width of 512 and warms up for 4,000 steps. At step t, calculate t ÷ (4000 × √4000) for the rising limit and 1 ÷ √t for the falling one. Divide both by √512 so wider models can take smaller steps.',
          '论文的基础模型每行 512 格，先预热 4000 步。第 t 步时，上升的一项算 t ÷ (4000 × √4000)，下降的一项算 1 ÷ √t。最后两项都除以 √512，模型越宽，步子相应越小。'),
          row('step / (√512 × 4000¹·⁵)', 'step / (√512 × 4000¹·⁵)',fixed(warm,7),warm/Math.max(warm,decay)),
          row('1 / √(512 × step)', '1 / √(512 × step)',fixed(decay,7),decay/Math.max(warm,decay))),
        frame(pair('Choose the smaller one', '取其中较小的一项'), pair('Use the smaller number. Both rules agree at step 4,000. By step 16,000 the count has grown fourfold and its square root has doubled, so the rate is half as large.',
          '取两项中更小的数。第 4000 步两者相等。到第 16000 步，步数变成四倍，平方根变成两倍，学习率就只剩一半。'),
          row('Current rate', '当前学习率',fixed(rate,7), rate/learningRate(4000)),row('Peak at 4,000', '4000 步时的峰值',fixed(learningRate(4000),7),1)),
      ],
      question: pair('Which branch controls this step?', '当前这一步由哪一项决定？'),
      answers: [pair('Linear warmup', '线性预热项'),pair('Both tie', '两项相等'),pair('Inverse-square-root decay', '平方根倒数衰减项')], correct: i,
      reason: pair('At step ' + step + ', the smaller limit gives a rate of ' + fixed(rate,7) + '.', '第 ' + step + ' 步取两项的较小值，学习率为 ' + fixed(rate,7) + '。'),
    }
  },
}
const batching: PaperNode = {
  view: { figure: () => import('./TrainingNumbers').then(m => m.Padding) },
  id: 'batching', section: '§5.1–5.2',
  title: pair('Why group translations by length?', '为什么按长度组织翻译训练批次？'),
  intro: pair('Four sentences take 2, 3, 6 and 7 boxes. One box holds a word or part of a word, called a token. Pack them two at a time into rectangles. Can you waste fewer boxes just by changing the pairs?',
    '四句话分别要写 2、3、6、7 格。一格放一个词或词的一部分，叫词元。每两句排成一个长方形。只改配对方式，能少空几格吗？'),
  control: pair('Pairing rule', '分组规则'), options: [pair('Mix lengths', '混合长短句'), pair('Group similar lengths', '把相近长度分组')],
  needs: [need('subwords', 'When a batch counts tokens, must a token be an entire word?', '批次按词元计数时，一个词元必须是完整单词吗？',
    i => pair('BPE merges create units smaller than or equal to words. The four source lengths here already count those units; the '+(i ? 'similar-length' : 'mixed-length')+' grouping changes padding, not these 18 real units.',
      'BPE 合并得到的单位可以只是词的一部分。这里四句的长度已经按词元计数；'+(i ? '按相近长度' : '混合长短句')+'分组会改变填充量，18 个真实词元仍然相同。'))],
  run(i) {
    const { groups, padding } = batchRows(i)
    return {
      frames: [
        frame(pair('Lay out the source rows', '排出两批原文'), pair('The data contain 18 real source tokens in either arrangement. Each training example also has a paired target translation.', '两种排列都含 18 个真实的原文词元，每个训练样本还配有一条目标译文。'),
          ...groups.map(([a,b],j) => row('Batch '+(j+1)+' lengths', '第 '+(j+1)+' 批长度', a+' · '+b))),
        frame(pair('Fill unused slots', '填满空槽'), pair(`Each pair needs two equally wide rows. The first pair wastes ${groups[0][1]} − ${groups[0][0]} = ${padding[0]} slots and the next wastes ${padding[1]}. The extra slots are marked so they do not count as words for learning.`,
          `每对句子要排成同样宽的两行。第一对多出 ${groups[0][1]} − ${groups[0][0]} = ${padding[0]} 个空格，第二对多 ${padding[1]} 个。把空格标出来，训练就会跳过它们。`),
          ...padding.map((n,j)=>row('Padding · batch '+(j+1), '第 '+(j+1)+' 批填充数',String(n),n/4)),
          row('Total padding', '填充总数',String(padding[0]+padding[1]))),
        frame(pair('Scale up to the paper', '对照论文的规模'), pair('WMT14 English–German uses a shared byte-pair vocabulary of about 37k and 4.5M sentence pairs. English–French has 36M pairs and 32k word pieces. A batch has roughly 25k source and 25k target tokens.', 'WMT14 英德有约 450 万对句子，源和目标共用约 3.7 万个字节对编码词元。英法有 3600 万对句子、3.2 万个子词。每批原文和译文各约 2.5 万个词元。'),
          row('GPUs', 'GPU 数量', '8 × P100'),row('Base · steps / time', '基础模型 · 步数 / 时间','100,000 · ≈12 h'),row('Big · steps / time', '大模型 · 步数 / 时间','300,000 · ≈84 h')),
      ],
      question: pair('How many source padding slots did this arrangement use?', '当前分组一共使用了几个原文填充槽？'),
      answers: [number(8),number(2)], correct:i,
      reason: pair('Padding totals '+padding[0]+' + '+padding[1]+' = '+(padding[0]+padding[1])+' slots. Both arrangements carry the same 18 tokens.', '填充总数为 '+padding[0]+' + '+padding[1]+' = '+(padding[0]+padding[1])+' 个槽位。两种排列都包含相同的 18 个词元。'),
    }
  },
}
const smoothing: PaperNode = {
  view: { figure: () => import('./TrainingNumbers').then(m => m.Smoothing) },
  id:'smoothing', section:'§5.4 · Table 3D',
  title:pair('What target does a less certain teacher give?', '降低参考答案的确定性后，学习目标变成什么？'),
  intro:pair('Imagine dividing 100 target points among three possible words. You can give all 100 to the correct word or save ten to share between the other two. The model still predicts 98%, 1% and 1%. Which rule makes that confidence cost more?',
    '把 100 分分给三个备选词。可以把 100 分全给正确答案，也可以留出 10 分让另外两个词平分。模型始终猜 98%、1%、1%。哪种规则下，猜得这么肯定反而会多扣分？'),
  options:[number('ε = 0'),number('ε = 0.1')], control:pair('Label smoothing', '标签平滑'),
  needs: [need('share', 'How should I split a fixed amount between equally likely alternatives?', '当两个备选词同等对待时，怎样平分一份固定的概率？',
    i => pair('Your reference keeps '+(i ? '0.90' : '1.00')+'. Splitting the remaining '+(i ? '0.10' : '0.00')+' equally gives each alternative '+(i ? '0.05' : '0.00')+'.',
      '你的参考词保留 '+(i ? '0.90' : '1.00')+'。余下 '+(i ? '0.10' : '0.00')+' 平分后，每个备选词得到 '+(i ? '0.05' : '0.00')+'。'), () => 2)],
  run(i) {
    const { epsilon, target, prediction, loss } = targetShares(i)
    return {
      frames:[
        frame(pair('Spread the target mass', '分配目标概率'),pair(`The first word is the reference. Here ε is the fraction we set aside for alternatives. Give each of them ε ÷ 2 = ${fixed(target[1],2)} and leave the first word 1 − ε = ${fixed(target[0],2)}. This is label smoothing.`,
          `第一个词是参考答案。把给其他词预留的比例记作 ε，另外两个词各分 ε ÷ 2 = ${fixed(target[1],2)}，第一个词留下 1 − ε = ${fixed(target[0],2)}。这叫标签平滑。`),
          ...target.map((v,j)=>row(['Reference','Alternative A','Alternative B'][j],['参考词','备选 A','备选 B'][j],fixed(v,2),v))),
        frame(pair('Measure the same confident prediction', '衡量同一份很自信的预测'),pair('A 1% guess would cost −ln(0.01) ≈ 4.61 if it were correct. A 98% guess costs only about 0.02. Multiply each cost by the target share from the previous step and add. This weighted cost is cross-entropy.',
          '如果猜中机会只有 1%，对应的代价是 −ln(0.01) ≈ 4.61。机会有 98% 时，代价只有约 0.02。把每个代价乘以上一步的目标份额再相加，得到的加权代价叫交叉熵。'),
          row('Model probabilities', '模型预测概率',prediction.map(p => fixed(p,2)).join(' · ')),row('Cross-entropy', '交叉熵',fixed(loss))),
      ],
      question:pair('What target does each alternative receive?', '每个备选词分到的目标概率是多少？'),
      answers:[number('0.00'),number('0.05')],correct:i,
      reason:pair('Each gets ε/2 = '+fixed(epsilon/2,2)+'. The loss for the fixed prediction is '+fixed(loss)+'.', '每个备选词得到 ε/2 = '+fixed(epsilon/2,2)+'。固定预测在此目标下的损失为 '+fixed(loss)+'。'),
    }
  },
}
const dropout: PaperNode = {
  view: { figure: () => import('./ScalePictures').then(m => m.DropPath) },
  id:'dropout', section:'§5.4',
  title:pair('What survives a dropped signal?', '丢掉一个信号后，什么还在？'),
  intro:pair('Two paths meet. One always delivers 2, the other normally delivers 0.9. During practice we randomly silence the second path one time in ten. How can it still deliver 0.9 on average?',
    '两条路在同一个加法口汇合。第一条总送来 2，第二条平时送来 0.9。练习时让第二条路随机停下，概率是十分之一。怎么让它平均每次仍送来 0.9？'),
  options:[pair('Drop this coordinate', '本次丢弃此坐标'),pair('Keep this coordinate', '本次保留此坐标')],control:pair('Training mask at this coordinate', '此坐标的训练掩码'),needs:[need('weighted-outcomes','How can the average stay at 0.9 while this pass keeps or drops the whole value?', '单次要么全保留要么全丢弃，平均怎么还能是 0.9？',
    i=>pair('This draw contributes '+i+'. Over many draws the branch contributes 0.9 × 1 + 0.1 × 0 = 0.9 on average before adding the direct path.',
      '本次支路贡献 '+i+'，而多次抽取的期望是 0.9 × 1 + 0.1 × 0 = 0.9，然后再加直连输入。'))],
  run(i) {
    const branch = i*.9/(1-.1)
    return {
      frames:[
        frame(pair('Apply the mask to the branch', '掩码作用于子层支路'),pair('When the second path stays on, divide its signal by its chance of staying on, 0.9 ÷ 0.9 = 1. When it drops out, it delivers zero. Across many trials, about nine in ten give 1, for an average of 0.9.',
          '保留时，把第二条路的信号除以保留概率，0.9 ÷ 0.9 = 1。丢弃时送来 0。重复许多次，大约每十次有九次送来 1，平均就是 0.9。这叫随机丢弃。'),
          row('Mask', '掩码',String(i)),row('Branch output after masking', '掩码后的支路输出',fixed(branch,1),branch)),
        frame(pair('Add the direct input', '加上直连输入'),pair('Add the original 2 to the amount that made it through. The paper does this before putting the row on a common scale. During actual translation the second path simply delivers 0.9. The paper also uses dropout on word and position sums.',
          '把始终送来的 2 加到刚才通过的数上。论文先做这个加法，再统一整行的尺度。真正翻译时，第二条路直接送来 0.9。论文也在词和位置相加后使用随机丢弃。'),
          row('Training sum', '本次训练相加', '2 + '+fixed(branch,1)+' = '+fixed(2+branch,1)),
          row('Inference sum', '推理时相加','2 + 0.9 = 2.9')),
      ],
      question:pair('Which number enters normalization on this training pass?', '在本次训练中，送入归一化的是哪个数？'),
      answers:[number('2.0'),number('3.0')],correct:i,reason:pair('The direct path always contributes 2. The masked branch adds '+fixed(branch,1)+', totaling '+fixed(2+branch,1)+'.','直连路径始终带来 2，掩码后的支路贡献 '+fixed(branch,1)+'，总和是 '+fixed(2+branch,1)+'。'),
    }
  },
}
const evidence: PaperNode = {
  view: { figure: () => import('./ScoreNumbers').then(m => m.Published) },
  id:'evidence', section:'§6–7 · Tables 2–4',
  title:pair('What did the translation experiments establish?', '翻译实验到底验证了什么？'),
  intro:pair('Two translators take the same test. How many more points did the larger model earn? Start with a pair of scores in Table 2. Then switch between the 2017 paper and its later revision to check which number you would quote.',
    '两个翻译器做同一张试卷。大模型多得了几分？先看表 2 里同一场考试的两个成绩。再换到论文的另一个版本，核对引述时该用哪个数。'),
  control:pair('Test set and edition', '测试集与版本'),
  options:[pair('EN→DE · 2017','英→德 · 2017'),pair('EN→FR · 2017','英→法 · 2017'),pair('EN→FR · arXiv v7','英→法 · arXiv v7')],
  needs:[
    need('beam', 'Which translations even reach the BLEU evaluation?', '哪些候选译文有机会进入 BLEU 评测？',
      i => pair('The big-model score of '+publishedScore(i)+' BLEU was measured after beam-4 decoding with α = 0.6. Search changes the candidate sent to the evaluator, even with fixed model weights.',
        '大模型的 '+publishedScore(i)+' 个 BLEU 点是在束宽 4、α = 0.6 解码后评得的。同一套权重下，搜索规则仍可改变送入评测的译文。'), () => 1),
    need('bleu', 'How does BLEU count word order and penalize a short output?', 'BLEU 怎样考虑词序，又怎样惩罚太短的译文？',
      i => pair('Read '+publishedScore(i)+' as a corpus score combining clipped 1–4-gram matches and a brevity penalty. It cannot be read as a percentage of correctly translated sentences.',
        '把 '+publishedScore(i)+' 理解为综合截断 1–4 元匹配与长度惩罚的语料得分，不能把它当成译对的句子百分比。'), () => 1),
    need('ablations', 'Does the test score reveal which design change helped?', '仅凭测试分数能看出是哪一项改动起了作用吗？',
      i => pair('The '+publishedScore(i)+' score compares the whole big configuration. Use a matched development comparison to isolate a design setting; Table 3 uses newstest2013 rather than the test set used here.',
        '这里的 '+publishedScore(i)+' 分对应整个大模型配置。要研究单一设置，要看控制条件的比较；表 3 使用 newstest2013 开发集，与此处的测试集不同。')),
    need('parsing', 'What evidence comes from a task other than translation?', '除了翻译，论文还用什么任务检验这个思路？',
      i => pair('Your '+publishedScore(i)+' is a translation BLEU. Parsing supplies separate evidence measured in labeled bracket F1 (91.3 and 92.7), using a four-layer model trained for that task.',
        '当前 '+publishedScore(i)+' 是翻译 BLEU。另一项证据来自针对解析任务训练的四层模型，用带标签括号的 F1 计分（91.3 和 92.7）。')),
    need('interpretation', 'Could an attention map alone explain the measured translation score?', '仅凭一张注意力图，能解释测到的翻译分数吗？',
      i => pair('A head map can suggest a token dependency. The score of '+publishedScore(i)+' comes from complete translations across the test corpus, after mixing values and passing through all later layers.',
        '某个头的图可以提示词之间的依赖。'+publishedScore(i)+' 分则来自测试语料上的完整译文，经历了值的混合以及后续所有层的计算。'), () => 1),
  ],
  run(i) {
    const { base, big, difference } = testScores(i)
    return {
      frames:[
        frame(pair('Read a matched test set', '在同一个测试集上比较'),pair(`Both models translated the same unseen sentences from newstest2014. BLEU rewards overlap with human translations. Compare within one language pair and scoring method. Subtract the base score ${base.toFixed(1)} from the big score ${big.toFixed(1)}.`,
          `两个模型都翻译训练时没见过的 newstest2014 句子。BLEU 按译文和参考译文重合的片段给分。先对齐语言和评分方法，再拿大模型的 ${big.toFixed(1)} 分减去基础模型的 ${base.toFixed(1)} 分。`),
          row('Base · test BLEU', '基础模型 · 测试集 BLEU',fixed(base,1),base/50),
          row('Big · test BLEU', '大模型 · 测试集 BLEU',fixed(big,1),big/50)),
        frame(pair('Check what else changed', '检查同时变化的条件'),pair('A higher score alone cannot tell us which change helped. The larger model changed width, head count and training time together. The paper estimates work from hardware and time. It averages the last 5 saved models for base and 20 for big.',
          '只看涨了几分，很难说是哪一处起了作用。模型宽度、头数和训练时间都变了。论文根据设备和时间估算计算量，基础版取最后 5 次保存的参数平均，大模型取最后 20 次。'),
          row('Training FLOPs · base / big','训练浮点运算量 · 基础 / 大模型','3.3×10¹⁸ / 2.3×10¹⁹'),
          row('Big − base · BLEU', '大模型 − 基础模型 · BLEU',fixed(big,1)+' − '+fixed(base,1)+' = '+fixed(difference,1))),
        frame(pair('Identify the edition', '确认版本'),pair('For English–French the 2017 proceedings give 41.0. The arXiv v7 abstract and Table 2 give 41.8; its §6.1 prose still gives 41.0. The models and measurements shown here are published results.', '英法大模型在 2017 会议版为 41.0。arXiv v7 的摘要和表 2 为 41.8，§6.1 正文仍为 41.0。此处展示的是作者报告的模型与指标。'),
          row('2017 · EN→FR big', '2017 · 英法大模型','41.0'),row('arXiv v7 · Table 2', 'arXiv v7 · 表 2','41.8')),
      ],
      question:pair('How many BLEU points separate base and big in the selected test?', '当前测试中，两种规模相差几个 BLEU 点？'),
      answers:[number('1.1'),number('2.9'),number('3.7')],correct:i,
      reason:pair(fixed(big,1)+' − '+fixed(base,1)+' = '+fixed(difference,1)+' BLEU. The experiment compares entire training configurations.',fixed(big,1)+' − '+fixed(base,1)+' = '+fixed(difference,1)+' 个 BLEU 点。实验比较的是整套训练配置。'),
    }
  },
}
const beam: PaperNode = {
  view: { figure: () => import('./ExperimentFigure').then(m => m.BeamTree) },
  id:'beam', section:'§6.1',
  title:pair('When does greedy decoding lose a translation?', '贪心解码什么时候会错过更好的整句？'),
  intro:pair('For the French “il court”, the first word could be “he” or “it”. Suppose “he” looks better at first. Is it safe to discard “it” before seeing the next word? Keep one or two starts and compare the completed translations. Both stop after two words.',
    '翻译法语 il court，开头可能选 he 或 it。假设 he 眼下更有希望，还没看下一个词就淘汰 it，安全吗？试试只留一个开头，再试试留两个。这里都在两个词后结束。'),
  control:pair('Paths to keep per step', '每步保留的路径数'),options:[number(1),number(2)],
  needs: [
    need('length-penalty', 'Could a length penalty reverse the ranking of our completed candidates?', '长度惩罚会颠倒这里完整候选译文的排名吗？',
      i => pair('All complete candidates in your width-'+(i+1)+' search contain two words, so the same positive length factor divides every log score. The ranking is unchanged.',
        '你当前的束宽为 '+(i+1)+'，所有完整候选句都有两个词。每个对数分数都除以相同的正系数，因此排名不变。'), () => 1),
    need('probability', 'How can the first two words divide the probability mass?', '第一步的两个候选词怎样瓜分概率？',
    i => pair('Here the first row assigns 0.60 to he and 0.40 to it. With width '+(i+1)+', '+(i ? 'both probabilities become prefix factors.' : 'only the 0.60 prefix survives.'),
      '这里第一行将 0.60 分给 he、0.40 分给 it。束宽为 '+(i+1)+' 时，'+(i ? '两个数都会成为后继路径概率的因子。' : '只有 0.60 的前缀能够继续。')))],
  run(i) {
    const {kept,expanded,winner}=beamTrace(i+1)
    return {
      frames:[
        frame(pair('Prune the first fork', '在第一个岔口剪枝'),pair('Out of 100 tries our example gives 60 to he and 40 to it. The beam width tells us how many starts to keep. At width one, a greedy search keeps only he. At width two, it gets another chance too.',
          '假设 100 次里 he 占 60 次，it 占 40 次。保留几个开头就叫束宽。宽度为 1 时，贪心地只留 he。宽度为 2 时，it 还有下一轮机会。'),
          ...kept.map(b=>row('Keep '+b.prefix,'保留 '+b.prefix,fixed(b.chance,2),b.chance))),
        frame(pair('Expand every surviving prefix', '展开每条存活的前缀'),pair('After he, the model gives runs 51% and rests 49%. So “he runs” gets 0.60 × 0.51 = 0.306. If it survived, “it runs” gets 0.40 × 0.95 = 0.380. Compare whole phrases now.',
          '接在 he 后面，runs 占 51%，rests 占 49%。所以 he runs 得 0.60 × 0.51 = 0.306。如果保留了 it，it runs 就得到 0.40 × 0.95 = 0.380。现在比较完整短语。'),
          ...expanded.map(b=>row(b.text,b.text,fixed(b.chance),b.chance))),
        frame(pair('Select the complete path', '选择完整译文'),pair('All paths here have equal length. For translation the paper kept 4 beams and used a length penalty with α = 0.6, allowing up to input length + 50 tokens with early termination.', '此处路径等长。论文翻译实验用束宽 4、长度惩罚系数 α = 0.6，最多输出「输入长度 + 50」个词元，并可提前结束。'),
          row('Winning sentence', '胜出句子',winner.text), row('Joint probability','联合概率',fixed(winner.chance),winner.chance)),
      ],
      question:pair('Which sentence survives as the winner?', '哪一句最终获胜？'),answers:[pair('he runs','he runs'),pair('it runs','it runs')],correct:i,
      reason:pair('Width '+(i+1)+' selects “'+winner.text+'” with joint probability '+fixed(winner.chance)+'. A path discarded at the first word cannot be recovered later.', '束宽 '+(i+1)+' 选出 “'+winner.text+'”，联合概率为 '+fixed(winner.chance)+'。第一步剪掉的前缀无法在后面找回。'),
    }
  },
}
const bleu: PaperNode = {
  view: { figure: () => import('./ScoreNumbers').then(m => m.ClippedPhrases) },
  id:'bleu',section:'§6.1 · Table 2',
  title:pair('Which words and word sequences count toward BLEU?', 'BLEU 会给哪些词与词序计分？'),
  intro:pair('A translator repeats “flies” to pad a sentence. Should it earn credit twice? Try a repetition, a missing word and an exact copy of “the black bird flies home”. BLEU checks neighboring words as well as individual words.',
    '译文把 flies 写两遍来凑长度，能得两次分吗？参考句是 the black bird flies home。试试重复、少写一个词和完全照抄。BLEU 既看单词，也看连在一起的词。'),
  control:pair('Candidate translation', '候选译文'),options:[pair('the black bird flies flies','the black bird flies flies'),pair('the black bird flies','the black bird flies'),pair('the black bird flies home','the black bird flies home')],needs:[need('mean-factor','How are four different precisions combined into one typical factor?', '四种精确率怎样合成一个代表它们的因子？',
    i=>{const reference='the black bird flies home'.split(' ')
      const candidate=[reference.slice(0,4).concat('flies'),reference.slice(0,4),reference][i]
      const {precisions,score,bp}=corpusBleu([{candidate,reference}])
      const mean=(score/(100*bp)).toFixed(3)
      const factors=precisions.map(p=>p.toFixed(2)).join(' × ')
      return pair('The four precisions multiply as '+factors+'. Taking the fourth root gives '+mean+' before the brevity penalty.',
        '四个精确率相乘为 '+factors+'，开四次方得到 '+mean+'，之后才乘长度惩罚。')})],
  run(i) {
    const { reference, candidate, matches, totals, precisions, bp, score } = bleuRound(i)
    return {
      frames:[
        frame(pair('Clip repeated matches', '给重复匹配设上限'),pair('Slide a window of one, two, three, then four words over the candidate. A five-word sentence has four neighboring pairs. Check off each match once in the reference. Only one “flies” is available to check off.',
          '在候选句上划出连续 1、2、3、4 个词的片段。五个词就有四对相邻词。每命中一次，在参考句里划掉一个相同片段。参考句里的 flies 只能划掉一次。'),
          ...matches.map((m,j)=>row((j+1)+'-gram matches / total',(j+1)+' 元片段 · 匹配 / 总数',m+' / '+totals[j],precisions[j]))),
        frame(pair('Apply the length penalty', '应用长度惩罚'),pair('Multiply the four match fractions and take the fourth root. Then multiply by 100 and by the length factor BP. If the candidate is short, BP = exp(1 − reference length ÷ candidate length). Otherwise BP is 1. Here we score one sentence without smoothing. A corpus pools counts first.',
          '把四个命中比例相乘，开四次方，再乘 100 和长度因子 BP。译文短了，BP 就取 e 的（1 − 参考长度 ÷ 候选长度）次方，否则取 1。这里用一句话算，没做平滑。评整批译文要先汇总计数。'),
          row('Candidate / reference length','候选 / 参考长度',candidate.length+' / '+reference.length),
          row('BP', 'BP',fixed(bp),bp), row('BLEU · 0–100', 'BLEU · 0–100',fixed(score,1),score/100)),
      ],
      question:pair('Which BLEU score follows from these counts?', '根据这些计数，BLEU 得分是多少？'),
      answers:[number('66.9'),number('77.9'),number('100.0')],correct:i,
      reason:pair('The clipped counts are '+matches.join(', ')+'. With BP = '+fixed(bp)+', BLEU is '+fixed(score,1)+' on a 100-point scale.', '截断后的匹配数为 '+matches.join('、')+'。BP = '+fixed(bp)+'，在百分制下 BLEU = '+fixed(score,1)+'。'),
    }
  },
}
const ablations: PaperNode = {
  view: { figure: () => import('./ScoreNumbers').then(m => m.Settings) },
  id: 'ablations', section: '§6.2 · Table 3A–E',
  title: pair('What happens when one design setting changes?', '只改变一项设计设置，分数怎么变？'),
  intro: pair('What happens if the model uses one head, or stops dropping signals during practice? Pick one change from Table 3 and compare it with the same starting model on the English–German newstest2013 development set. These rows use individual saved models.',
    '只用一个注意力头，或练习时不再随机丢弃信号，会怎样？从表 3 选一种改法，跟原配置做同一套英德开发集 newstest2013。每行都取单次保存的模型来测。'),
  control: pair('Variant relative to base', '相对于基础模型的变体'),
  options: [
    pair('One head', '单头'), pair('16 key dimensions', '键宽 16'), pair('Wider FFN', '更宽的前馈层'),
    pair('No dropout', '关闭随机丢弃'), pair('No smoothing', '关闭标签平滑'), pair('Learned positions', '学习位置编码'),
  ],
  needs: [
    need('perplexity', 'What does a score in the PPL column actually measure?', 'PPL 这一列究竟量出了什么？',
      i => {
        const ppl = [5.29, 5.16, 4.75, 5.77, 4.67, 4.92][i]
        return pair('The selected variant scores '+fixed(ppl,2)+' per wordpiece. Its geometric-mean probability for the observed pieces is approximately 1/'+fixed(ppl,2)+' = '+fixed(1/ppl,3)+'.',
          '当前变体每个子词的 PPL 为 '+fixed(ppl,2)+'。它给实际子词分配的概率的几何平均约为 1/'+fixed(ppl,2)+' = '+fixed(1/ppl,3)+'。')
      }),
    need('smoothing', 'Why can a lower perplexity coexist with a lower BLEU?', '为什么困惑度降低，BLEU 也可能降低？',
    i => pair('Smoothing changes how the model is trained to distribute probability. The no-smoothing row gives PPL 4.67 and BLEU 25.3 versus base 4.92 and 25.8. Read each metric separately in your selected '+['head','key-width','FFN','dropout','smoothing','position'][i]+' comparison.',
      '平滑会改变目标概率分配。关闭平滑时 PPL 为 4.67、BLEU 为 25.3，基础行为 4.92、25.8。回到所选的'+['头数','键宽','前馈层','随机丢弃','平滑','位置编码'][i]+'比较，要分别解读这两个指标。'), () => 1)],
  run(i) {
    const settings = ['h: 8 → 1; dₖ,dᵥ: 64 → 512', 'dₖ: 64 → 16', 'dFF: 2048 → 4096', 'p: 0.1 → 0', 'ε: 0.1 → 0', 'sin/cos → Epos']
    const change = [
      pair('One head now does the work of eight. Its keys and values widen from 64 to 512 numbers each to keep the total width the same.',
        '把八个头换成一个头。为让总宽度相同，单头的键和值都从 64 个数加宽到 512 个数。'),
      pair('Each key uses 16 numbers instead of 64. This gives each head fewer numbers to compare when matching words.',
        '每个键从 64 个数缩到 16 个数。每个头给两个词打匹配分时，能比较的数变少了。'),
      pair('The middle of the feed-forward network expands from 2,048 to 4,096 numbers. It can hold twice as many intermediate results per word.',
        '前馈网络的中间一层从 2,048 格扩到 4,096 格。处理每个词时，能暂存的中间结果翻倍。'),
      pair('During training, dropout used to hide about one signal in ten. This version keeps them all.',
        '原来训练时会随机遮住约十分之一的信号。关闭随机丢弃后，这些信号全都留下。'),
      pair('Without label smoothing, the training target puts all its weight on the correct answer. PPL improves here even though BLEU falls.',
        '关闭标签平滑后，训练目标把全部分量都给正确答案。这次困惑度降低了，BLEU 却也下降了。'),
      pair('The model learns a row of numbers for each position. The original model calculates them with sine and cosine. PPL stays the same to two decimal places.',
        '原来用正弦和余弦算出位置的表示，现在让模型学出每个位置对应的一行数。困惑度保留两位小数后相同。'),
    ][i]
    const { bleu, ppl, delta } = variation(i)
    return {
      frames: [
        frame(pair('Hold the evaluation fixed', '固定评测条件'), pair('Look at two marks on the same report card. Lower perplexity (PPL) means the model found the reference pieces easier to guess. Higher BLEU means more word groups matched. Can one improve while the other worsens?',
          '同一张成绩单上有两项。困惑度 PPL 越低，参考句里的小片段越容易猜。BLEU 越高，译文跟参考句的词组重合表现越好。有没有一项进步、另一项却退步的情况？'),
          row('Changed setting', '改变的设置',settings[i]),row('Base · PPL / BLEU','基础模型 · PPL / BLEU','4.92 / 25.8'),
          row('Variant · PPL / BLEU','变体 · PPL / BLEU',fixed(ppl,2)+' / '+fixed(bleu,1))),
        frame(pair('Read the measured difference', '读取测得的差值'),pair(`The change is ${bleu.toFixed(1)} − 25.8 = ${delta.toFixed(1)} BLEU points. ${change[0]} These differences describe this test. A new training run could give a different gap.`,
          `这里的分数变化是 ${bleu.toFixed(1)} − 25.8 = ${delta.toFixed(1)}。${change[1]}这是本次实测的差距，换一轮训练可能会变。`),
          row('Δ PPL', 'PPL 差值',fixed(ppl,2)+' − 4.92 = '+fixed(ppl-4.92,2)),row('Δ BLEU','BLEU 差值',fixed(bleu,1)+' − 25.8 = '+fixed(delta,1))),
      ],
      question: pair('Which direction did development BLEU move for the selected variant?', '选中变体的开发集 BLEU 朝哪个方向变化？'),
      answers: [pair('Lower', '下降'),pair('Higher','上升')],correct: delta>0 ? 1 : 0,
      reason: pair('The selected row gives '+fixed(bleu,1)+' against 25.8 for base, a difference of '+fixed(delta,1)+' BLEU on newstest2013.', '该行在 newstest2013 上测得 '+fixed(bleu,1)+'，基础值为 25.8，相差 '+fixed(delta,1)+' 个 BLEU 点。'),
    }
  },
}
const parsing: PaperNode = {
  view: { figure: () => import('./ScoreNumbers').then(m => m.Groups) },
  id:'parsing',section:'arXiv v7 · §6.3 · Table 4',
  title:pair('Can the same decoder produce a phrase tree?', '同一个解码思路能输出短语树吗？'),
  intro:pair('In “the birds eat seeds”, which words say who and which say what they do? Put brackets around both groups. A model can write the brackets one at a time just as it writes a translation. Try changing the label on the second pair.',
    'the birds eat seeds（鸟儿吃种子）里，哪几个词说的是谁，哪几个说的是做什么？把两组词分别圈起来。模型能像写译文那样逐个写出括号。试着改第二组的类别。'),
  control:pair('Predicted label for words 3–4', '第 3–4 词的预测短语标签'),options:[pair('NP · noun phrase','NP · 名词短语'),pair('VP · verb phrase','VP · 动词短语')],needs:[need('overlap-counts','Which brackets count as hits when we score the predicted tree?', '给这棵预测树打分时，哪些括号算命中？',
    i=>pair('Both lists contain 2 spans. '+(i+1)+' labeled spans match exactly, so precision and recall both equal '+(i+1)+'/2 for this prediction.',
      '两张清单各有 2 个区间，标签和边界都匹配的有 '+(i+1)+' 个。因此精确率和召回率这次恰好都是 '+(i+1)+'/2。'))],
  run(i) {
    const label = i===0 ? 'NP' : 'VP'
    const gold = ['NP:1-2','VP:3-4']
    const predicted = ['NP:1-2',label+':3-4']
    const scores = spanScore(predicted,gold)
    return {
      frames:[
        frame(pair('Find the word boundaries', '找词的边界'),pair('For “the birds eat seeds”, score two brackets in this toy example. NP covers “the birds” (words 1–2). VP covers “eat seeds” (words 3–4). Ignore the root and word tags here.', '对 “the birds eat seeds”，小实验只评估两对括号。NP 圈出 the birds（第 1–2 词），VP 圈出 eat seeds（第 3–4 词）。此处忽略根结点与词性。'),
          row('Reference spans', '参考区间', gold.join(' · ')),row('Predicted spans','预测区间',predicted.join(' · '))),
        frame(pair('Match both label and boundaries', '同时匹配标签和边界'),pair(`A pair counts only if the enclosed words and the label both match. You got ${scores.hits} of two. Divide the matches by the number guessed for precision, by the number expected for recall. The combined F1 is 2 × ${scores.hits} ÷ (2 + 2).`,
          `括号圈住的词和类别都对才算一次命中。两组中你命中 ${scores.hits} 组。除以猜的组数得精确率，除以应有组数得召回率。综合分 F1 就是 2 × ${scores.hits} ÷ (2 + 2)。`),
          row('Precision / recall','精确率 / 召回率',fixed(scores.precision,1)+' / '+fixed(scores.recall,1)),
          row('Toy F1', '示例 F1',fixed(scores.f1*100,1),scores.f1)),
        frame(pair('Read the separate WSJ experiment', '对照独立的 WSJ 实验'),pair('arXiv v7 used a four-layer, width-1024 Transformer. The WSJ-only setting used about 40k training sentences. The semi-supervised experiment used additional parsed data. Scores below are labeled F1 on WSJ section 23.', 'arXiv v7 使用 4 层、宽度 1024 的 Transformer。仅 WSJ 的配置使用约 4 万个训练句，半监督配置加入额外的已解析数据。下列数值为 WSJ 第 23 节的带标签 F1。'),
          row('WSJ only','仅 WSJ','91.3'),row('Semi-supervised','半监督','92.7'),row('Parsing beam / α','解析束宽 / α','21 / 0.3')),
      ],
      question:pair('What F1 do the two brackets in your toy tree earn?', '你的示例树中两对括号的 F1 是多少？'),
      answers:[number('50.0'),number('100.0')],correct:i,
      reason:pair(scores.hits+' of 2 predicted brackets match both label and boundary. The toy F1 is '+fixed(scores.f1*100,1)+'.', '两个预测括号中有 '+scores.hits+' 个标签和边界都匹配。示例 F1 为 '+fixed(scores.f1*100,1)+'。'),
    }
  },
}
const subwords: PaperNode = {
  view: { figure: () => import('./ScoreNumbers').then(m => m.Symbols) },
  id: 'subwords', section: '§5.1',
  title: pair('How can two letters become a reusable token?', '两个字母怎样合成可复用的词元？'),
  intro: pair('Would you save more typing by replacing “lo” or “ne” with one key? Count which letters sit together most often in low, lower and new. Let new appear more often and see whether your shortcut changes.',
    '想把两个字母合成一个键，选 lo 还是 ne 更省事？数数 low、lower、new 里哪些字母最常挨着。让 new 多出现几次，看看最划算的选择会不会变。'),
  control: pair('Copies of “new”', 'new 的出现次数'),
  options: [number(1), number(4)], needs: [],
  run(i) {
    const { occurrences, ranked, winner, count, example, pieces } = letterPairs(i)
    return {
      frames: [
        frame(pair('Count adjacent symbol pairs', '数相邻符号对'),
          pair('The training words are low × 2, lower × 1 and new × '+occurrences+'. Each occurrence votes once for each neighboring pair, inside that word only.',
            '训练词为 low × 2、lower × 1、new × '+occurrences+'。每次出现都为词内的每一对相邻字母计数，不跨词计数。'),
          ...ranked.map(([key,value]) => row(key.split('').join(' + '),key.split('').join(' + '),String(value),value/count))),
        frame(pair('Join the winning pair', '合并获胜的一对'),
          pair(`When counts tie, take the first pair seen. Glue ${winner[0]} and ${winner[1]} into one piece and use it in “${example}”. Repeating merges builds a list of shortcuts called byte-pair encoding (BPE). Apply them to new text in the order learned.`,
            `并列时先选最早遇到的一对。把 ${winner[0]} 和 ${winner[1]} 粘成一块，再用到 ${example} 里。不断合并就学出一套规则，叫字节对编码（BPE）。处理新文本时要按学到的顺序用这些规则。`),
          row('Merge', '合并', winner[0]+' + '+winner[1]+' → '+winner), row(example,example,pieces.join(' | '))),
      ],
      question: pair('Which pair becomes a new token in this round?', '这一轮哪一对会成为新词元？'),
      answers: [number('lo'),number('ne')], correct:i,
      reason:pair('The pair '+winner+' appears '+count+' times and wins under the tie rule. Applying it to '+example+' gives '+pieces.join(' | ')+'.',
        winner+' 出现 '+count+' 次，根据平局规则胜出。对 '+example+' 应用它，得到 '+pieces.join(' | ')+'。'),
    }
  },
}
const perplexity: PaperNode = {
  id: 'perplexity', section: '§6.2 · Table 3',
  title: pair('How surprising were the reference tokens?', '模型遇到实际词元时有多意外？'),
  intro: pair('In two rounds, the answer got half the chances each time. What if it got three quarters once and one quarter once? Compare how hard the same two words were to guess, even though the average chance looks the same.',
    '连续两次，正确答案都拿到一半的机会。要是一次拿四分之三，另一次只拿四分之一呢？两种情况的平均概率一样，试试猜中这两个词的难度是否一样。'),
  control: pair('Two reference probabilities', '两个实际词元的概率'),
  options: [number('0.50 · 0.50'),number('0.75 · 0.25')], needs: [need('mean-factor','Which equal probability preserves the two observed chances?', '用什么相同的概率替换两步，仍能保留当前乘积？',
    i=>{const g=Math.sqrt(i ? .75*.25 : .5*.5);return pair('The equal chance is '+g.toFixed(3)+' per token. Its reciprocal gives perplexity '+(1/g).toFixed(2)+'.',
      '每个词元取相同概率 '+g.toFixed(3)+' 可保留乘积。再取倒数，困惑度是 '+(1/g).toFixed(2)+'。')},i=>i)],
  run(i) {
    const [p,q] = i === 0 ? [.5,.5] : [.75,.25]
    const typical = Math.sqrt(p*q), ppl = 1/typical
    return {
      frames: [
        frame(pair('Combine the two prediction steps', '把两次预测结合起来'),
          pair(`To get both words, multiply the chance of the first by the chance of the second given the first. Now ask which single chance used twice would give the same product. That is the square root of ${fixed(p*q,4)}, called the geometric mean.`,
            `要连续猜中，把第一次的概率和接着猜中第二次的概率相乘。换成两次一样的概率，哪个数乘自己能得到同样的结果？求 ${fixed(p*q,4)} 的平方根就知道了，这叫几何平均。`),
          row('Product', '乘积', p+' × '+q+' = '+fixed(p*q,4)), row('Square root of product', '乘积的平方根','√'+fixed(p*q,4)+' ≈ '+fixed(typical,4),typical)),
        frame(pair('Take its reciprocal', '取倒数'),
          pair('Divide 1 by that typical chance to get perplexity. A value of 2 feels like choosing between two equally likely answers each time. This is also the exponential of the average negative log probability. Keep the same text units when comparing models.',
            '用 1 除以这个代表性的概率，就得到困惑度。结果是 2，难度就相当于每次在两个等可能的答案中选一个。它也等于平均负对数概率取指数。比较模型时要用相同的分词方式。'),
          row('PPL', 'PPL', '1 / '+fixed(typical,4)+' ≈ '+fixed(ppl,2))),
      ],
      question: pair('What perplexity follows from these two observations?', '这两次观测得到的困惑度是多少？'),
      answers: [number('2.00'),number('2.31')], correct:i,
      reason:pair('Their geometric-mean probability is '+fixed(typical,4)+', so PPL is '+fixed(ppl,2)+'.',
        '两者的概率几何平均为 '+fixed(typical,4)+'，因此困惑度为 '+fixed(ppl,2)+'。'),
    }
  },
}
const lengthPenalty: PaperNode = {
  view: { figure: () => import('./ScoreNumbers').then(m => m.LengthNumbers) },
  id:'length-penalty', section:'§6.1 · GNMT Eq. 14',
  title:pair('How can length normalization change which sentence wins?', '长度归一化怎样改变译文排名？'),
  intro:pair('A one-word answer gets 0.30. A five-word answer gets 0.25 after five chances to lose points. Should we give the longer answer some credit? Try the length adjustment used in the paper, from Wu and colleagues (2016).',
    '一句只写一个词，得 0.30。另一句写五个词，连乘五次后得 0.25。要不要给长句一些补偿？试试论文采用的长度调整办法，来自 Wu 等人 2016 年的工作。'),
  control:pair('Length-penalty exponent', '长度惩罚指数'),options:[number('α = 0'),number('α = 0.6')],needs:[],
  run(i) {
    const { candidates, alpha, scores, factors } = lengthScore(i)
    return {
      frames:[
        frame(pair('Start with sequence probabilities', '从整句概率开始'),
          pair('Each additional word multiplies the sequence probability by a number at most one. The natural logarithm preserves the ranking and turns these products into sums.',
            '每增加一个词，整句概率就乘以一个不超过 1 的数。自然对数保持排名不变，同时把连乘变为连加。'),
          ...candidates.map(({len,p}) => row(len+' tokens · probability → log',len+' 个词元 · 概率 → 对数',fixed(p,2)+' → '+fixed(Math.log(p))))),
        frame(pair('Divide each log score by its length factor', '各自除以长度因子'),
          pair(`The one-word divisor is always 1. For five words it is ((5 + 5) ÷ 6) raised to ${alpha}, about ${fixed(factors[1])}. Dividing a negative score by a number above 1 brings it closer to zero. Check which score is now higher.`,
            `一个词的除数总是 1。五个词的除数是 ((5 + 5) ÷ 6) 的 ${alpha} 次方，约为 ${fixed(factors[1])}。把负数除以大于 1 的数，结果更接近零。再比比谁的分数更高。`),
          ...scores.map((s,j)=>row(candidates[j].len+' tokens · factor / score',candidates[j].len+' 个词元 · 因子 / 分数',fixed(factors[j])+' / '+fixed(s)))),
      ],
      question:pair('Which completed candidate wins under this scoring rule?', '按当前评分规则，哪个已完成候选胜出？'),
      answers:[pair('One token','一个词元'),pair('Five tokens','五个词元')],correct:i,
      reason:pair('Scores are '+fixed(scores[0])+' and '+fixed(scores[1])+'. The candidate with '+candidates[i].len+' token(s) has the higher normalized log score.',
        '两个分数是 '+fixed(scores[0])+' 和 '+fixed(scores[1])+'。含 '+candidates[i].len+' 个词元的候选归一化对数分数较大。'),
    }
  },
}
export const experimentNodes: PaperNode[] = [
  complexity, pathCount, training, batching, adam, gradient, schedule, smoothing, dropout,
  evidence, beam, bleu, ablations, parsing, subwords, perplexity, lengthPenalty,
]
