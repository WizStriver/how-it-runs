import type { Frame, Pair, PaperNode, Reading } from './types'
import { adamSteps, beamTrace, corpusBleu, learningRate, spanScore } from './experimental-math'

const pair = (en: string, zh: string): Pair => [en, zh]
const number = (n: number | string): Pair => [String(n), String(n)]
const row = (en: string, zh: string, value: string, magnitude?: number): Reading =>
  ({ label: [en, zh], value, magnitude })
const frame = (title: Pair, detail: Pair, ...rows: Reading[]): Frame => ({ title, detail, rows })
const need = (id: string, en: string, zh: string) => ({ id, ask: pair(en, zh) })
const fixed = (value: number, digits = 3) => value.toFixed(digits)

const complexity: PaperNode = {
  id: 'complexity', section: '§4 · Table 1',
  title: pair('When does connecting every pair cost less?', '每两个位置都连起来，什么时候反而省计算？'),
  intro: pair('Let each token carry eight numbers. Change the sentence length and separate total work from waiting for earlier positions.', '每个词元携带 8 个数。改变句长，把总工作量和等待前一个位置的时间分开看。'),
  control: pair('Tokens in the sequence', '序列中的词元数'),
  options: [number(4), number(16)],
  needs: [need('path-count', 'How many hops separate two distant tokens?', '两个相隔很远的词元要传递几次才能相遇？')],
  run(i) {
    const n = [4, 16][i], d = 8, k = 2, r = 2
    const full = n * n * d, recurrent = n * d * d
    const conv = k * n * d * d, local = r * n * d
    return {
      frames: [
        frame(pair('Count links before counting arithmetic', '先数连接，再数计算'),
          pair('A full attention row compares one query with every key. A local row looks only in a window of size r. Edge effects and constant factors are omitted in Table 1.', '全局注意力的一行把一个查询与所有键比较。局部注意力只看大小为 r 的窗口。表 1 的数量级忽略边界和常数。'),
          row('Full · n × n', '全局 · n × n', n + ' × ' + n + ' = ' + n*n),
          row('Local · n × r', '局部 · n × r', n + ' × 2 = ' + n*r)),
        frame(pair('Estimate the mixing work', '估算位置间混合所需计算'),
          pair('Substitute n and d into the leading terms. A recurrent step mixes d input channels into d outputs. The convolution here has kernel width k = 2. These proxies exclude projections, FFNs and hardware effects.', '把 n、d 代入主项。递归的一步从 d 个输入通道混出 d 个输出。示例卷积核宽 k = 2。此处估算不含投影、前馈网络、硬件差异。'),
          row('Full · n²d', '全局 · n²d', String(full), full / Math.max(full,conv)),
          row('Recurrent · nd²', '递归 · nd²', String(recurrent), recurrent / Math.max(full,conv)),
          row('Convolution · knd²', '卷积 · knd²', String(conv), conv / Math.max(full,conv)),
          row('Local · rnd', '局部 · rnd', String(local), local / Math.max(full,conv))),
        frame(pair('Compare waiting and travel distance', '比较等待与传播距离'),
          pair('Each row shows sequential operations within one layer, then the longest communication path across enough layers. The logarithmic convolution path requires dilation. Next-token generation still waits for earlier generated tokens.', '左侧量级是单层沿位置串行执行的次数，右侧是层数足够时最长的通信路径。卷积的对数路径需要膨胀卷积。生成下一个词元时仍要等待前面的输出。'),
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
  id: 'path-count', section: '§2, §4',
  title: pair('How far can one message travel in a step?', '一步能把消息传多远？'),
  intro: pair('Eight people stand in a line. Person 1 has a message for person 8. Tokens face the same question when a later word needs earlier information.', '八个人排成一列，第 1 人要给第 8 人传话。后面的词想用到前面的词时，也会遇到这个问题。'),
  control: pair('Delivery rule', '传递规则'),
  options: [pair('One neighbor per step', '每步只给下一个人'), pair('Everyone hears directly', '一步可直达所有人')], needs: [],
  run(i) {
    const hops = i === 0 ? 7 : 1
    return {
      frames: [0, 1, hops].map((step, index) => {
        const last = i === 0 ? step + 1 : step === 0 ? 1 : 8
        return frame([pair('Place the message', '放下消息'), pair('Send once', '传递一次'), pair('Read at the destination', '在终点读取')][index],
          i === 0 ? pair('Each hop advances the frontier by one seat. Count arrows, starting at zero on seat 1.', '每次传递，最远到达的位置前进一格。数箭头，从第 1 个座位的零步开始。') :
            pair('The rule permits a direct edge from seat 1 to seat 8. Other recipients can receive in the same round.', '规则允许第 1 个座位直接传给第 8 个座位，其他人也可在同一轮收到。'),
          row('Hops', '已传递次数', String(step)), row('Reachable seats', '已经收到的座位', Array.from({length:last}, (_, k) => k + 1).join(' · '), last/8))
      }),
      question: pair('What is the shortest path from seat 1 to seat 8 under this rule?', '按当前规则，第 1 个座位到第 8 个座位的最短路径有几步？'),
      answers: [number(7), number(1)], correct: i,
      reason: pair('Seat 8 is reached after ' + hops + (hops === 1 ? ' hop.' : ' hops.'), '第 8 个座位在 ' + hops + ' 步后收到消息。'),
    }
  },
}
const training: PaperNode = {
  id: 'training', section: '§5',
  title: pair('How does seeing the answer teach a weight?', '看到参考答案之后，权重是怎样学会调整的？'),
  intro: pair('A training pair supplies both the source and a reference translation. Isolate one target position and one weight so you can watch its next prediction change.', '一对训练句子包含原文和参考译文。只看一个目标位置、一个权重，观察它下次预测会怎样改变。'),
  control: pair('Reference token after “the”', '“the” 后的参考词元'),
  options: [pair('cat', 'cat（猫）'), pair('dog', 'dog（狗）')],
  needs: [
    need('batching', 'What does one batch of paired translations contain?', '一批互译句子里究竟包含什么？'),
    need('adam', 'How does Adam turn the slope into a weight update?', 'Adam 怎样把斜率变成一次权重更新？'),
    need('schedule', 'Why does the step size rise and then fall?', '为什么步长会先增后减？'),
    need('smoothing', 'What happens if the reference receives less than 100% of the target mass?', '如果把一部分目标概率分给参考词以外的词，会怎样？'),
    need('dropout', 'Which signal survives when dropout blocks a branch?', '随机丢弃关掉一条支路时，什么信号还能通过？'),
  ],
  run(i) {
    const target = i === 0 ? 'cat' : 'dog'
    const slope = i === 0 ? -0.5 : 0.5
    const delta = adamSteps([slope], 0.2)[0].delta
    const cat = 1 / (1 + Math.exp(-delta))
    const targetP = i === 0 ? cat : 1-cat
    return {
      frames: [
        frame(pair('Predict from the reference prefix', '根据参考译文的前缀预测'),
          pair('During training the decoder sees the shifted target prefix. Here the two choices start tied. The correct next token supplies the learning signal after prediction.', '训练时，解码器接收右移后的参考译文前缀。这里两个备选词得分相同。模型先预测，再从实际下一个词获得学习信号。'),
          row('Visible target input', '当前可见的目标输入', '〈start〉 the'), row('Reference next token', '参考译文的下一个词元', target),
          row('P(cat) · P(dog)', 'P(cat) · P(dog)', '0.500 · 0.500')),
        frame(pair('Turn the miss into a direction', '把误差变成调整方向'),
          pair('Raise w to favor cat, lower it to favor dog. For this two-choice loss the slope is P(cat) minus the reference indicator. We use an unsmoothed target here to isolate the update.', '增大 w 有利于 cat，减小则有利于 dog。此二选一损失的斜率等于 P(cat) 减去 cat 的参考标记。这里先用未经平滑的目标观察单次更新。'),
          row('Reference indicator · cat', 'cat 的参考标记', String(1-i)), row('Slope', '斜率', '0.5 − ' + (1-i) + ' = ' + slope)),
        frame(pair('Predict again with the updated weight', '用更新后的权重再预测'),
          pair('For visibility, use an illustrative Adam step size of 0.2. The original model uses the changing schedule below. Loss is −ln of the probability assigned to the reference.', '为看清变化，示例的 Adam 步长取 0.2。原模型使用下方实验中的动态步长。损失等于参考词概率取自然对数再取负数。'),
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
  id: 'gradient', section: '§5.3',
  title: pair('Which direction is downhill?', '朝哪个方向走会下坡？'),
  intro: pair('A loss is a number we try to make smaller. Move one dial slightly to read the local slope of a toy loss curve.', '损失是想让它变小的数。稍稍拨动一个旋钮，就能估算示例损失曲线在当前位置的斜率。'),
  options: [number(0), number(2)], control: pair('Starting weight w', '起始权重 w'), needs: [],
  run(i) {
    const w = i*2, loss = (x:number)=>(x-1)**2, slope = 2*(w-1), next = w - 0.1*slope
    return {
      frames: [
        frame(pair('Probe either side', '查看左右两边'), pair('Use L(w) = (w − 1)². A smaller number means a better fit.', '令 L(w) = (w − 1)²。数值越小，拟合得越好。'),
          row('L(w − 0.1)', 'L(w − 0.1)', fixed(loss(w-.1),2)), row('L(w + 0.1)', 'L(w + 0.1)', fixed(loss(w+.1),2))),
        frame(pair('Step against the slope', '沿斜率反方向迈一步'), pair('Divide the change in height by the 0.2 distance between probes. Move 0.1 times that slope in the opposite direction.', '把高度变化除以两个探测点之间的距离 0.2。取斜率的 0.1 倍，朝反方向移动。'),
          row('Slope', '斜率', fixed(slope,1)), row('w → w − 0.1 × slope', 'w → w − 0.1 × 斜率', w + ' → ' + fixed(next,1)), row('Loss', '损失', '1.00 → '+fixed(loss(next),2))),
      ],
      question: pair('Which way lowers the loss from here?', '从此处出发，哪个方向会让损失下降？'),
      answers: [pair('Increase w', '增大 w'), pair('Decrease w', '减小 w')], correct: i,
      reason: pair('The slope is ' + slope + '. Moving to ' + fixed(next,1) + ' reduces loss to ' + fixed(loss(next),2) + '.', '斜率为 ' + slope + '，移到 ' + fixed(next,1) + ' 后损失降为 ' + fixed(loss(next),2) + '。'),
    }
  },
}
const adam: PaperNode = {
  id: 'adam', section: '§5.3',
  title: pair('How does Adam remember an earlier slope?', 'Adam 怎样记住上一步的斜率？'),
  intro: pair('Take two steps on a single parameter. Keep the first slope at +1 and reverse the second to see why a running average matters.', '只更新一个参数。第一步斜率固定为 +1，改变第二步的方向，看移动平均怎样留下上一步的痕迹。'),
  control: pair('Second slope', '第二步斜率'), options: [number('+1'), number('−1')],
  needs: [need('gradient', 'How do I tell which direction lowers a loss?', '怎样判断往哪里走会让损失变小？')],
  run(i) {
    const g = i === 0 ? 1 : -1
    const [one,two] = adamSteps([1,g], .1)
    return {
      frames: [
        frame(pair('Start two running averages', '从零开始记两笔均值'), pair('m tracks slopes, v tracks squared slopes. Use the paper’s β₁ = 0.9 and β₂ = 0.98. A fixed illustrative rate of 0.1 makes the arithmetic visible.', 'm 记录斜率的移动平均，v 记录斜率平方的移动平均。用论文中的 β₁ = 0.9、β₂ = 0.98。此例将步长固定为 0.1，方便观察。'),
          row('m₁ = .9m₀ + .1g₁', 'm₁ = .9m₀ + .1g₁', fixed(one.first,2)), row('v₁ = .98v₀ + .02g₁²','v₁ = .98v₀ + .02g₁²',fixed(one.second,2))),
        frame(pair('Correct for starting at zero', '校正零起点带来的偏差'), pair('After t steps divide m by 1 − β₁ᵗ and v by 1 − β₂ᵗ. The signed average remembers the first step. Squaring erases the sign in the second average.', '经过 t 步后，m 除以 1 − β₁ᵗ、v 除以 1 − β₂ᵗ。有符号的均值记住第一步，斜率平方的均值则不区分正负。'),
          row('m₂ → m̂₂', 'm₂ → m̂₂', fixed(two.first,2)+' → '+fixed(two.mean,4)), row('v₂ → v̂₂', 'v₂ → v̂₂',fixed(two.second,4)+' → '+fixed(two.square,2))),
        frame(pair('Move the weight', '更新权重'), pair('Subtract rate × m̂/(√v̂ + 10⁻⁹). Opposing slopes partially cancel in the numerator.', '用当前权重减去步长 × m̂/(√v̂ + 10⁻⁹)。若两次斜率相反，分子会部分抵消。'),
          row('First update', '第一次更新量', fixed(one.delta,4)), row('Second update', '第二次更新量',fixed(two.delta,4)), row('w after two updates', '两步后的 w',fixed(two.weight,4))),
      ],
      question: pair('What is the approximate second weight update?', '第二步的权重变化量大约是多少？'),
      answers: [number('−0.1000'), number('+0.0053')], correct: i,
      reason: pair('For slopes +1 and ' + g + ', the corrected mean is ' + fixed(two.mean,4) + ' and Δw = ' + fixed(two.delta,4) + '.', '两步斜率为 +1、' + g + ' 时，校正后均值为 ' + fixed(two.mean,4) + '，Δw = ' + fixed(two.delta,4) + '。'),
    }
  },
}
const schedule: PaperNode = {
  id: 'schedule', section: '§5.3 · Eq. 3',
  title: pair('Which limit sets the learning rate?', '究竟是哪一项决定学习率？'),
  intro: pair('The learning rate sets the size of the optimizer’s move. Track two competing limits as training progresses.', '学习率决定优化器迈多大一步。随训练进行，跟踪两个相互制约的上限。'),
  options: [number(2000), number(4000), number(16000)], control: pair('Training step', '训练步数'), needs: [],
  run(i) {
    const step = [2000,4000,16000][i], warm = step*4000**-1.5/Math.sqrt(512), decay = 1/Math.sqrt(step*512)
    const rate = learningRate(step)
    return {
      frames: [
        frame(pair('Compare both limits', '比较两个上限'), pair('Width is 512 and warmup lasts 4,000 steps. The first branch grows linearly with step. The second falls with its inverse square root.', '模型宽度为 512，预热期 4000 步。第一项随步数线性增长；第二项随步数的平方根倒数递减。'),
          row('step / (√512 × 4000¹·⁵)', 'step / (√512 × 4000¹·⁵)',fixed(warm,7),warm/Math.max(warm,decay)),
          row('1 / √(512 × step)', '1 / √(512 × step)',fixed(decay,7),decay/Math.max(warm,decay))),
        frame(pair('Choose the smaller one', '取其中较小的一项'), pair('The branches meet at step 4,000. Quadrupling the step after that peak halves the learning rate.', '两项在 4000 步相遇；过了峰值，步数变成四倍时学习率减半。'),
          row('Current rate', '当前学习率',fixed(rate,7), rate/learningRate(4000)),row('Peak at 4,000', '4000 步时的峰值',fixed(learningRate(4000),7),1)),
      ],
      question: pair('Which branch controls this step?', '当前这一步由哪一项决定？'),
      answers: [pair('Linear warmup', '线性预热项'),pair('Both tie', '两项相等'),pair('Inverse-square-root decay', '平方根倒数衰减项')], correct: i,
      reason: pair('At step ' + step + ', the smaller limit gives a rate of ' + fixed(rate,7) + '.', '第 ' + step + ' 步取两项的较小值，学习率为 ' + fixed(rate,7) + '。'),
    }
  },
}
const batching: PaperNode = {
  id: 'batching', section: '§5.1–5.2',
  title: pair('Why group translations by length?', '为什么按长度组织翻译训练批次？'),
  intro: pair('A token is a piece of text, sometimes only part of a word. Parallel processing often pads shorter rows to a common length. Pack four source rows into two batches of two.', '词元是一小段文本，有时只是词的一部分。为并行计算，较短的行通常要填充到同样长。把四行原文分成两批，每批两行。'),
  control: pair('Pairing rule', '分组规则'), options: [pair('Mix lengths', '混合长短句'), pair('Group similar lengths', '把相近长度分组')], needs: [],
  run(i) {
    const groups = i === 0 ? [[2,6],[3,7]] : [[2,3],[6,7]]
    const padding = groups.map(([a,b]) => Math.abs(a-b))
    return {
      frames: [
        frame(pair('Lay out the source rows', '排出两批原文'), pair('The data contain 18 real source tokens in either arrangement. Each training example also has a paired target translation.', '两种排列都含 18 个真实的原文词元，每个训练样本还配有一条目标译文。'),
          ...groups.map(([a,b],j) => row('Batch '+(j+1)+' lengths', '第 '+(j+1)+' 批长度', a+' · '+b))),
        frame(pair('Fill unused slots', '填满空槽'), pair('Each pair fills up to its longer row. A padding mask keeps these filler positions out of the learning target.', '每组向最长的行补齐。填充掩码会将占位符排除在学习目标之外。'),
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
  id:'smoothing', section:'§5.4 · Table 3D',
  title:pair('What target does a less certain teacher give?', '降低参考答案的确定性后，学习目标变成什么？'),
  intro:pair('Use three possible next tokens. The first is the reference. Keep the model’s prediction fixed while changing the target it trains against.', '设下一个词元有三种可能，第一项是参考词。固定模型预测，只改它要逼近的目标。'),
  options:[number('ε = 0'),number('ε = 0.1')], control:pair('Label smoothing', '标签平滑'),
  needs:[need('probability','How can several alternatives share one unit of probability?', '几个选项怎样分享总量为 1 的概率？')],
  run(i) {
    const epsilon = i*.1, target=[1-epsilon,epsilon/2,epsilon/2], prediction=[.98,.01,.01]
    const loss = -target.reduce((s,t,j)=>s+t*Math.log(prediction[j]),0)
    return {
      frames:[
        frame(pair('Spread the target mass', '分配目标概率'),pair('In this three-token example ε is divided equally across the two alternatives. The model still sees the same reference word.', '此三词元示例把 ε 平均分给两个备选词，实际参考词保持不变。'),
          ...target.map((v,j)=>row(['Reference','Alternative A','Alternative B'][j],['参考词','备选 A','备选 B'][j],fixed(v,2),v))),
        frame(pair('Measure the same confident prediction', '衡量同一份很自信的预测'),pair('Cross-entropy averages −ln(predicted probability) using those targets as weights. A tiny probability on an alternative now counts when the target gives it weight.', '交叉熵用各项目标概率作权重，对「预测概率的负对数」求加权平均。如果备选词获得目标权重，给它极小的概率也会产生损失。'),
          row('Model probabilities', '模型预测概率','0.98 · 0.01 · 0.01'),row('Cross-entropy', '交叉熵',fixed(loss))),
      ],
      question:pair('What target does each alternative receive?', '每个备选词分到的目标概率是多少？'),
      answers:[number('0.00'),number('0.05')],correct:i,
      reason:pair('Each gets ε/2 = '+fixed(epsilon/2,2)+'. The loss for the fixed prediction is '+fixed(loss)+'.', '每个备选词得到 ε/2 = '+fixed(epsilon/2,2)+'。固定预测在此目标下的损失为 '+fixed(loss)+'。'),
    }
  },
}
const dropout: PaperNode = {
  id:'dropout', section:'§5.4',
  title:pair('What survives a dropped signal?', '丢掉一个信号后，什么还在？'),
  intro:pair('Trace one coordinate before normalization. A direct residual input carries 2; the learned branch contributes 0.9 before dropout.', '跟踪归一化前的一个坐标。残差直连的输入为 2，旁边的子层在随机丢弃之前输出 0.9。'),
  options:[pair('Drop this coordinate', '本次丢弃此坐标'),pair('Keep this coordinate', '本次保留此坐标')],control:pair('Training mask at this coordinate', '此坐标的训练掩码'),needs:[],
  run(i) {
    const branch = i*.9/(1-.1)
    return {
      frames:[
        frame(pair('Apply the mask to the branch', '掩码作用于子层支路'),pair('Use base dropout probability 0.1. Under inverted dropout a kept value is divided by 0.9 so its average over many masks remains unchanged.', '基础模型的丢弃概率为 0.1。用反向缩放的 dropout，保留值除以 0.9，从而让许多次随机掩码下的平均值保持不变。'),
          row('Mask', '掩码',String(i)),row('Branch output after masking', '掩码后的支路输出',fixed(branch,1),branch)),
        frame(pair('Add the direct input', '加上直连输入'),pair('The paper applies dropout before the residual addition and normalization, and also to the sum of embeddings and positions in both stacks. At inference inverted dropout passes the original branch through.', '论文在残差相加、归一化之前对子层输出做 dropout，也对两个栈底部的词嵌入与位置编码之和做 dropout。推理时反向缩放的 dropout 直接通过原始支路值。'),
          row('Training sum', '本次训练相加', '2 + '+fixed(branch,1)+' = '+fixed(2+branch,1)),
          row('Inference sum', '推理时相加','2 + 0.9 = 2.9')),
      ],
      question:pair('Which number enters normalization on this training pass?', '在本次训练中，送入归一化的是哪个数？'),
      answers:[number('2.0'),number('3.0')],correct:i,reason:pair('The direct path always contributes 2. The masked branch adds '+fixed(branch,1)+', totaling '+fixed(2+branch,1)+'.','直连路径始终带来 2，掩码后的支路贡献 '+fixed(branch,1)+'，总和是 '+fixed(2+branch,1)+'。'),
    }
  },
}
const evidence: PaperNode = {
  id:'evidence', section:'§6–7 · Tables 2–4',
  title:pair('What did the translation experiments establish?', '翻译实验到底验证了什么？'),
  intro:pair('Read one test set from Table 2. Compare the base and big models on the same dataset and attach the paper edition to the score.', '选取表 2 的一个测试集，在同一数据集上比较基础模型和大模型，并为数字标明论文版本。'),
  control:pair('Test set and edition', '测试集与版本'),
  options:[pair('EN→DE · 2017','英→德 · 2017'),pair('EN→FR · 2017','英→法 · 2017'),pair('EN→FR · arXiv v7','英→法 · arXiv v7')],
  needs:[
    need('beam','Can a second-best first word yield the best complete translation?', '第一个词排名第二，整句还能排名第一吗？'),
    need('bleu','How does BLEU count word order and penalize a short output?', 'BLEU 怎样考虑词序，又怎样惩罚太短的译文？'),
    need('ablations','How much does one measured architecture change affect the development score?', '只看选定的一项结构改动，开发集指标偏移了多少？'),
    need('parsing','How do we score a model that predicts phrase brackets instead of translated words?', '输出短语括号而非译词时，怎样评分？'),
    need('head-evidence','Does a strong attention link guarantee a large contribution?', '注意力连线很强，就一定贡献很大吗？'),
  ],
  run(i) {
    const base = i===0 ? 27.3 : 38.1, big = [28.4,41,41.8][i], difference=big-base
    return {
      frames:[
        frame(pair('Read a matched test set', '在同一个测试集上比较'),pair('WMT newstest2014 is held out from training. BLEU measures agreement with reference translations. Compare scores within each language pair and evaluation setup.', 'WMT newstest2014 独立于训练数据。BLEU 衡量译文与参考译文的符合程度。比较分数时应保持语种、评测流程一致。'),
          row('Base · test BLEU', '基础模型 · 测试集 BLEU',fixed(base,1),base/50),
          row('Big · test BLEU', '大模型 · 测试集 BLEU',fixed(big,1),big/50)),
        frame(pair('Check what else changed', '检查同时变化的条件'),pair('The big model changes width, head count and training duration together. Table 2 estimates total floating-point work from hardware and time. The paper averages the last 5 base checkpoints or 20 big checkpoints for these tests.', '大模型同时改变了宽度、头数和训练时长。表 2 根据硬件和时长估算训练浮点运算量。这些测试分别平均基础模型最后 5 个、大模型最后 20 个保存点的参数。'),
          row('Training FLOPs · base / big','训练浮点运算量 · 基础 / 大模型','3.3×10¹⁸ / 2.3×10¹⁹'),
          row('Big − base · BLEU', '大模型 − 基础模型 · BLEU',fixed(difference,1))),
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
  id:'beam', section:'§6.1',
  title:pair('When does greedy decoding lose a translation?', '贪心解码什么时候会错过更好的整句？'),
  intro:pair('Decode a two-word toy translation of “il court”. Paths carry the product of their word probabilities. Every two-word path then ends with probability 1.', '解码法语 “il court” 的两词示例译文。路径概率等于沿途各词的条件概率相乘。每条两词路径之后都以概率 1 结束。'),
  control:pair('Paths to keep per step', '每步保留的路径数'),options:[number(1),number(2)],
  needs:[need('probability','How does a score become a share of the next-token probability?', '分数怎样变成下一个词元的概率份额？')],
  run(i) {
    const {kept,expanded,winner}=beamTrace(i+1)
    return {
      frames:[
        frame(pair('Prune the first fork', '在第一个岔口剪枝'),pair('The model assigns he 0.60 and it 0.40. Keep only as many leading prefixes as the beam width permits.', '模型给 he 分配 0.60、给 it 分配 0.40。按束宽，只保留排在前面的相应数量的前缀。'),
          ...kept.map(b=>row('Keep '+b.prefix,'保留 '+b.prefix,fixed(b.chance,2),b.chance))),
        frame(pair('Expand every surviving prefix', '展开每条存活的前缀'),pair('After he, runs has probability .51 and rests .49. After it, the split is .95 and .05. Multiply by the prefix probability, then rank all surviving expansions together.', '在 he 后，runs 和 rests 的概率为 .51、.49；在 it 后则为 .95、.05。乘以前缀概率，再把所有存活分支一起排序。'),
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
  id:'bleu',section:'§6.1 · Table 2',
  title:pair('Which words and word sequences count toward BLEU?', 'BLEU 会给哪些词与词序计分？'),
  intro:pair('Use one reference: “the black bird flies home”. Count matching sequences of one to four consecutive words before applying the penalty for brevity.', '参考译文为 “the black bird flies home”。先数连续 1 至 4 个词的匹配，再考虑候选译文过短的惩罚。'),
  control:pair('Candidate translation', '候选译文'),options:[pair('the black bird flies flies','the black bird flies flies'),pair('the black bird flies','the black bird flies'),pair('the black bird flies home','the black bird flies home')],needs:[],
  run(i) {
    const reference='the black bird flies home'.split(' ')
    const candidate = [reference.slice(0,4).concat('flies'),reference.slice(0,4),reference][i]
    const {matches,totals,precisions,bp,score}=corpusBleu([{candidate,reference}])
    return {
      frames:[
        frame(pair('Clip repeated matches', '给重复匹配设上限'),pair('A word sequence can match only as many times as it occurs in the reference. For example, two copies of “flies” can claim at most one unigram match.', '同一片段的匹配次数最多等于它在参考译文中的次数。两个 flies 在单词这一项上最多只算一次匹配。'),
          ...matches.map((m,j)=>row((j+1)+'-gram matches / total',(j+1)+' 元片段 · 匹配 / 总数',m+' / '+totals[j],precisions[j]))),
        frame(pair('Apply the length penalty', '应用长度惩罚'),pair('Aggregate counts over a corpus, take the geometric mean of the four precisions, then multiply by BP = min(1, exp(1 − reference length / candidate length)). Here the corpus contains one sentence and uses no smoothing.', '在整个语料上汇总计数，取四种精确率的几何平均，再乘 BP = min(1, exp(1 − 参考长度 / 候选长度))。示例语料只有一句，未使用平滑。'),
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
  id: 'ablations', section: '§6.2 · Table 3A–E',
  title: pair('What happens when one design setting changes?', '只改变一项设计设置，分数怎么变？'),
  intro: pair('Compare a reported variant with the base row. All rows here use English–German newstest2013 development data and omit checkpoint averaging.', '把论文报告的一种变体与基础行比较。这些行都在英德 newstest2013 开发集上测量，均未平均保存点参数。'),
  control: pair('Variant relative to base', '相对于基础模型的变体'),
  options: [
    pair('One head', '单头'), pair('16 key dimensions', '键宽 16'), pair('Wider FFN', '更宽的前馈层'),
    pair('No dropout', '关闭随机丢弃'), pair('No smoothing', '关闭标签平滑'), pair('Learned positions', '学习位置编码'),
  ],
  needs: [need('smoothing', 'How does changing the target change the loss of a confident prediction?', '改变目标分布，怎样影响同一个自信预测的损失？')],
  run(i) {
    const settings = ['h: 8 → 1; dₖ,dᵥ: 64 → 512', 'dₖ: 64 → 16', 'dFF: 2048 → 4096', 'p: 0.1 → 0', 'ε: 0.1 → 0', 'sin/cos → Epos']
    const bleu = [24.9,25.1,26.2,24.6,25.3,25.7][i], ppl = [5.29,5.16,4.75,5.77,4.67,4.92][i]
    const delta = bleu - 25.8
    return {
      frames: [
        frame(pair('Hold the evaluation fixed', '固定评测条件'), pair('Table 3 reports BLEU and per-wordpiece perplexity (PPL). Lower PPL means the reference pieces were easier to predict on average. Changes in PPL and BLEU can point in different directions.', '表 3 同时报 BLEU 与按子词计算的困惑度 PPL。PPL 越低，参考子词平均越容易预测。PPL 和 BLEU 的变化方向可能不同。'),
          row('Changed setting', '改变的设置',settings[i]),row('Base · PPL / BLEU','基础模型 · PPL / BLEU','4.92 / 25.8'),
          row('Variant · PPL / BLEU','变体 · PPL / BLEU',fixed(ppl,2)+' / '+fixed(bleu,1))),
        frame(pair('Read the measured difference', '读取测得的差值'),pair('The single-head run widens that head to keep total attention width comparable. The learned-position row differs by only 0.1 BLEU. Each row describes a particular experiment; a new corpus or training recipe can change the result.', '单头实验同时加宽该头，以保持总注意力宽度可比。学习位置编码一行仅差 0.1 个 BLEU 点。每行描述一次特定实验；换数据或训练方法，结果可能改变。'),
          row('Δ PPL', 'PPL 差值',fixed(ppl-4.92,2)),row('Δ BLEU','BLEU 差值',fixed(delta,1))),
      ],
      question: pair('Which direction did development BLEU move for the selected variant?', '选中变体的开发集 BLEU 朝哪个方向变化？'),
      answers: [pair('Lower', '下降'),pair('Higher','上升')],correct: delta>0 ? 1 : 0,
      reason: pair('The selected row gives '+fixed(bleu,1)+' against 25.8 for base, a difference of '+fixed(delta,1)+' BLEU on newstest2013.', '该行在 newstest2013 上测得 '+fixed(bleu,1)+'，基础值为 25.8，相差 '+fixed(delta,1)+' 个 BLEU 点。'),
    }
  },
}
const parsing: PaperNode = {
  id:'parsing',section:'arXiv v7 · §6.3 · Table 4',
  title:pair('Can the same decoder produce a phrase tree?', '同一个解码思路能输出短语树吗？'),
  intro:pair('A bracketed parse marks which neighboring words form a phrase and what kind it is. Decode brackets as a sequence, then check the labeled spans they enclose.', '括号树标明相邻的哪些词构成短语，以及短语属于哪一类。解码器可以逐个生成括号和词，再对其中带标签的区间评分。'),
  control:pair('Predicted label for words 3–4', '第 3–4 词的预测短语标签'),options:[pair('NP · noun phrase','NP · 名词短语'),pair('VP · verb phrase','VP · 动词短语')],needs:[],
  run(i) {
    const label = i===0 ? 'NP' : 'VP'
    const gold = ['NP:1-2','VP:3-4']
    const predicted = ['NP:1-2',label+':3-4']
    const scores = spanScore(predicted,gold)
    return {
      frames:[
        frame(pair('Find the word boundaries', '找词的边界'),pair('For “the birds eat seeds”, score two brackets in this toy example. NP covers “the birds” (words 1–2). VP covers “eat seeds” (words 3–4). Ignore the root and word tags here.', '对 “the birds eat seeds”，小实验只评估两对括号。NP 圈出 the birds（第 1–2 词），VP 圈出 eat seeds（第 3–4 词）。此处忽略根结点与词性。'),
          row('Reference spans', '参考区间', gold.join(' · ')),row('Predicted spans','预测区间',predicted.join(' · '))),
        frame(pair('Match both label and boundaries', '同时匹配标签和边界'),pair('Precision is matches divided by predicted spans. Recall is matches divided by reference spans. F1 equals 2 × matches / (predicted count + reference count).', '精确率是匹配数除以预测数，召回率是匹配数除以参考数。F1 等于 2 × 匹配数 /（预测数 + 参考数）。'),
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
const headEvidence: PaperNode = {
  id:'head-evidence',section:'arXiv v7 · Figs. 3–5',
  title:pair('What does a dark attention link actually show?', '一条颜色深的注意力连线说明了什么？'),
  intro:pair('The paper visualizes encoder heads with long-distance and pronoun-related patterns. Test what you can infer from a link weight alone using a fresh two-token example.', '论文展示了编码器中与长程依赖及代词相关的注意力图案。用一个新的双词元示例，检查仅凭连线权重能推断什么。'),
  control:pair('Value coordinate on token A', '词元 A 的一个值坐标'),options:[number(0),number(4)],
  needs:[need('mix','How do weights and carried values combine in a head?', '一个头怎样把注意力权重和传递的值结合起来？')],
  run(i) {
    const a=i*4, ca=.8*a, cb=.2*2
    return {
      frames:[
        frame(pair('Hold the attention row fixed', '固定同一行注意力'),pair('These are invented weights and values. In both cases token A gets the darkest link. Read the ranking, then inspect one value coordinate.', '权重和数值均为教学构造。两种条件下，A 的连线都最深。先读权重排名，再查看值向量的一个坐标。'),
          row('Weight A','权重 A','0.8',.8),row('Weight B','权重 B','0.2',.2),row('A value / B value','A 的值 / B 的值',a+' / 2')),
        frame(pair('Compute the contribution', '计算实际贡献'),pair('Multiply each weight by its value on this coordinate. A pattern in a head can suggest a linguistic hypothesis. Additional layers and the rest of the model determine a final prediction.', '将每个权重乘以该坐标的值。某个头的图案可以启发语言学假设；最终预测还受到其他层和其余路径的影响。'),
          row('A · 0.8 × value','A · 0.8 × 值',fixed(ca,1),ca/3.2),row('B · 0.2 × 2','B · 0.2 × 2',fixed(cb,1),cb/3.2),row('Coordinate output','该坐标的输出',fixed(ca+cb,1))),
      ],
      question:pair('Which token contributes more to this output coordinate?', '哪个词元对这个输出坐标的贡献更大？'),
      answers:[number('B'),number('A')],correct:i,
      reason:pair('A contributes '+fixed(ca,1)+' and B contributes '+fixed(cb,1)+', even though the weight on A remains 0.8.', 'A 贡献 '+fixed(ca,1)+'，B 贡献 '+fixed(cb,1)+'，两种设置下 A 的权重始终为 0.8。'),
    }
  },
}

export const experimentNodes: PaperNode[] = [
  complexity, pathCount, training, batching, adam, gradient, schedule, smoothing, dropout,
  evidence, beam, bleu, ablations, parsing, headEvidence,
]
