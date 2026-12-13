import type { Pair, Unit } from './types'

export const chapterNames: Pair[] = [
  ['Neurons and learning', '神经元与学习'],
  ['Backpropagation', '反向传播'],
  ['Learning in practice', '改进学习效果'],
  ['Universal approximation', '通用逼近'],
  ['Unstable gradients', '不稳定的梯度'],
  ['Deep learning', '深度学习'],
  ['Simple explanations', '简单的解释'],
]
export const courseName = {
  en: 'Neural Networks and Deep Learning',
  'zh-CN': '神经网络与深度学习',
}
export const routeFor = (slug: string) => 'nielsen-' + slug

const cards = {
  neurons: {
    chapter: 1,
    title: ['When does a neuron switch on?', '一个神经元什么时候会亮？'],
    intro: [
      'Two switches control one lamp. Give the lamp 3 points and subtract 2 for each switch you turn on. Can you make the score fall to zero or below?',
      '两个开关控制一盏灯。灯起初有 3 分，每打开一个开关就扣 2 分。你能把分数降到 0 或更低，让灯熄灭吗？',
    ],
  },
  digits: {
    chapter: 1,
    title: ['How can pixels vote for a digit?', '像素怎样变成一个数字判断？'],
    intro: [
      'Is it still a 7 if one dot goes dark? Change one of the 15 squares, then see which of three digits gets the highest score.',
      '数字 7 缺了一小块，还能认出来吗？在 15 个方格里改一格，再看 0、1、7 谁的得分最高。',
    ],
  },
  descent: {
    chapter: 1,
    title: [
      'How does a mini-batch choose an update?',
      '一个小批量怎样决定更新方向？',
    ],
    intro: [
      'Four cards read 0, 1, 3 and 4. You must use the same guess for every card. Would looking at just the first two lead you to a good guess for all four?',
      '四张卡片写着 0、1、3、4。你得用同一个数去猜每张卡的值。只看前两张来改答案，能让四张卡的总误差变小吗？',
    ],
  },
  'ch2-matrix-forward': {
    chapter: 2,
    title: [
      'How does a layer compute all its outputs at once?',
      '一层神经元怎样一次算出所有输出？',
    ],
    intro: [
      'Two judges see the same pair of numbers but give them different importance. Work out the first judge’s score, then read the second row of the same table.',
      '两位评委看到同一对数字，看重的部分却不同。先算第一位的得分，再看同一张表的第二行怎样给出另一份分数。',
    ],
  },
  'ch2-bp-equations': {
    chapter: 2,
    title: [
      'How does one error tell each weight what to change?',
      '一次预测误差怎样分到每个权重？',
    ],
    intro: [
      'A prediction misses its target. Which dial should turn up, and which should turn down? Trace one connection backward, then nudge it to check the prediction.',
      '预测值偏了，该把哪个旋钮调大，哪个调小？沿一条连线往回找，再把它轻轻拨一下，看看误差往哪边变。',
    ],
  },
  'ch2-minibatch-step': {
    chapter: 2,
    title: [
      'How do several examples share one update?',
      '多个样本怎样共同决定一次更新？',
    ],
    intro: [
      'Two practice questions can call for opposite corrections. Give each a turn with the same starting settings, then combine their suggestions before moving a dial.',
      '两道练习题可能要求把同一个旋钮往相反方向调。让它们从同一套设置出发，收齐两份建议再动手。',
    ],
  },
  'ch2-speed-big-picture': {
    chapter: 2,
    title: [
      'What work does backpropagation reuse?',
      '反向传播究竟省去了哪些重复计算？',
    ],
    intro: [
      'To find out which of 100 dials matter, nudge each one and measure how the score changes. This is called a finite difference. How much work can you save by tracing the answer backward once?',
      '想知道 100 个旋钮各起多大作用，可以逐个拨动一点，看分数变化。这叫有限差分。若从答案往回追一次，能省下多少次计算？',
    ],
  },
  'ch3-cross-entropy-softmax': {
    chapter: 3,
    title: [
      'Why can a confidently wrong neuron learn slowly?',
      '一个自信却答错的神经元，为什么会学得很慢？',
    ],
    intro: [
      'The answer is 0 but the machine is almost sure it is 1. Give it 60 tries with each of two scoring rules. Which one helps it change its mind?',
      '正确答案是 0，机器却几乎认定是 1。换两种扣分办法，各练 60 次。哪种办法更快让它改口？',
    ],
  },
  'ch3-overfitting-l1-l2': {
    chapter: 3,
    title: [
      'When does a closer fit make worse predictions?',
      '训练集拟合得更好，预测为什么反而变差？',
    ],
    intro: [
      'Draw a curve through seven shaky pencil marks. Does following every wobble help you guess where the next mark should go? Check on a fresh set of points.',
      '照着七个手绘的点画一条线。连手抖造成的偏差都跟着画，能猜准下一个点吗？用另一组点来检验。',
    ],
  },
  'ch3-dropout-augmentation': {
    chapter: 3,
    title: [
      'What changes when training hides some neurons?',
      '训练时暂时关掉一些神经元，会发生什么？',
    ],
    intro: [
      'Four helpers contribute to one answer. During practice, give each a chance to sit out. When everyone returns, how much should each vote count?',
      '四个帮手合起来给出一个答案。练习时，每个人都有可能临时休息。正式作答时全员到齐，每一票该算多少？',
    ],
  },
  'ch3-weight-init': {
    chapter: 3,
    title: [
      'How large should the starting weights be?',
      '网络刚开始学习时，权重应该多大？',
    ],
    intro: [
      'What happens when hundreds of inputs all add a little to one score? Try giving each connection a smaller starting weight and count how many units still respond.',
      '几百个输入各加一点，合起来会有多大？试着把每条连线的起始权重调小，再数数有多少个神经元还对变化敏感。',
    ],
  },
  'ch3-hyperparams-splits': {
    chapter: 3,
    title: [
      'How do you choose a learning rate and when to stop?',
      '怎样选学习率，又该什么时候停止训练？',
    ],
    intro: [
      'Take a step toward the bottom of a bowl. Too short and you crawl, too long and you overshoot. Try three step sizes, then use fresh questions to decide when to stop practicing.',
      '朝碗底迈一步，步子太小走得慢，太大又会跨过去。先试三种步长，再用没练过的题决定什么时候停。',
    ],
  },
  'ch3-momentum-neurons-stories': {
    chapter: 3,
    title: [
      'What helps an optimizer move through a narrow valley?',
      '误差曲面像一条窄谷时，怎样让优化走得更稳？',
    ],
    intro: [
      'Imagine walking down a valley with steep sides and a nearly flat floor. Can carrying some of your last step help you travel along it without bouncing across it?',
      '想象沿一条两侧陡、谷底缓的山谷往下走。保留上一步的一点速度，能让你少走些左右来回的路吗？',
    ],
  },
  bumps: {
    chapter: 4,
    title: [
      'How can smooth neurons build a local bump?',
      '平滑神经元怎样拼出一块凸台？',
    ],
    intro: [
      'A light should glow only in the middle of a track. Make one switch brighten it near the left edge and a second cancel that light near the right edge.',
      '希望一盏灯只在轨道中间亮。让一个开关在左边把灯点亮，另一个在右边把亮度抵消，看看两端还剩多少光。',
    ],
  },
  approximation: {
    chapter: 4,
    title: [
      'How do small plateaus approximate a curve?',
      '一组小平台怎样逼近整条曲线？',
    ],
    intro: [
      'Build a staircase to follow a winding line. Pick the height of each step from the middle of its stretch, then check where the staircase misses the line most.',
      '用楼梯去贴一条弯曲的线。每一级的高度都照着这一段的中点来定。找一找，楼梯在哪儿离曲线最远？',
    ],
  },
  towers: {
    chapter: 4,
    title: [
      'How do intervals become a two-dimensional tile?',
      '一维区间怎样围成二维小块？',
    ],
    intro: [
      'Lay two strips of tracing paper across a grid, one vertical and one horizontal. Can a cell light up only where both strips cover it?',
      '在方格纸上横放、竖放各一条透明纸带。能让格子只在两条纸带重叠的地方亮起来吗？',
    ],
  },
  'ch5-vanishing-exploding': {
    chapter: 5,
    title: [
      'Why can a gradient disappear or explode?',
      '为什么梯度穿过多层后会消失或爆炸？',
    ],
    intro: [
      'Pass a correction back through several people. If each passes along half, only a quarter is left after two handoffs. What if each sends back more than they received?',
      '把修改意见一站站往回传。每站只传一半，两站后就只剩四分之一。要是每站都放大一点，又会怎样？',
    ],
  },
  'ch5-wide-matrix-products': {
    chapter: 5,
    title: [
      'Can the same layers amplify one direction and erase another?',
      '同一组网络层能放大一个方向，却削弱另一个吗？',
    ],
    intro: [
      'Send a small correction into the first output, then into the second. Both take the same route back. Which correction reaches the start with more of its strength left?',
      '先给第一个输出一点改动，再给第二个同样大的改动。沿同一个网络往回传，哪一次到起点时保留得更多？',
    ],
  },
  'ch5-other-obstacles': {
    chapter: 5,
    title: [
      'How do activation, initialization and momentum interact?',
      '激活函数、初始化与动量怎样共同影响学习？',
    ],
    intro: [
      'Send twelve different numbers through four layers. Can you still tell them apart at the end? Change the starting strength, then see how well the model learns.',
      '把 12 个不同的数送过四层。到了最后还能分得清它们吗？换一组起始权重，再试试模型学得怎么样。',
    ],
  },
  convolution: {
    chapter: 6,
    title: [
      'How does a filter find the same edge twice?',
      '同一个滤波器怎样在不同位置寻找边缘？',
    ],
    intro: [
      'Slide a small window across a picture. Where does the right side get brighter than the left? Use the same nine numbers to check every spot.',
      '让小窗口在图上移动。哪些地方右边比左边亮？用同一组九个数逐处检查，看看哪里最像一道边。',
    ],
  },
  'train-convnet': {
    chapter: 6,
    title: [
      'How does an image error reach a shared filter?',
      '分类误差怎样传回共享滤波器？',
    ],
    intro: [
      'One filter checks 16 patches of a picture. If the final guess is wrong, which patches get a say in how the filter changes?',
      '同一张滤镜看了图片上的 16 个位置。最后猜错了，哪些位置会影响这张滤镜下一次怎么改？',
    ],
  },
  'vision-evaluation': {
    chapter: 6,
    title: [
      'What does a better vision score establish?',
      '图像识别分数变高，能说明什么？',
    ],
    intro: [
      'The right answer comes second. Does that count as success? Rank six labels and compare a test that allows one guess with a test that allows five.',
      '正确答案排第二，算猜对了吗？给六个标签排个序，比较只许猜一次和可以猜五次的两种计分办法。',
    ],
  },
  'sequence-memory': {
    chapter: 6,
    title: [
      'How can a network remember an earlier input?',
      '网络如何记住更早的输入？',
    ],
    intro: [
      'Play one note, then wait in silence. How much of the first note survives six quiet beats? Compare two ways to carry a number forward.',
      '弹一个音，接下来保持安静。过了六拍，还记得第一个音的多少信息？比较两种把数字往后传的办法。',
    ],
  },
  'generative-models': {
    chapter: 6,
    title: [
      'How is generating an input different from labeling it?',
      '生成输入和给输入分类有什么不同？',
    ],
    intro: [
      'One lamp is visible and one is hidden. Guess the hidden lamp from the one you can see, then use that guess to predict what you might see next.',
      '两盏灯，一盏看得见，一盏藏起来。先根据眼前的灯猜背后那盏亮没亮，再倒过来推测下一次可能看到什么。',
    ],
  },
  feedback: {
    chapter: 6,
    title: [
      'When does a better benchmark help real users?',
      '基准分数提高了，用户一定受益吗？',
    ],
    intro: [
      'A new app gets better reviews. Did more people actually finish their tasks? Count everyone who tried, then count just the people who replied.',
      '新版应用收到的好评更多，顺利办完事的人也更多了吗？先统计所有用过的人，再单看愿意反馈的人。',
    ],
  },
  'simple-rules': {
    chapter: 7,
    title: [
      'Does a simple explanation have to be the true one?',
      '一个简单的解释，一定是真的吗？',
    ],
    intro: [
      'A lamp flashes on, off, on, off. Two rules predict the same first six flashes. Which flash should you watch to tell the rules apart?',
      '一盏灯亮、灭、亮、灭。两条规则都能解释前六次闪烁。该盯着第几次看，才能分清哪条规则猜对了？',
    ],
  },
} satisfies Record<string, Pick<Unit, 'chapter' | 'title' | 'intro'>>

export function bookCard(slug: keyof typeof cards) {
  return { slug, ...cards[slug] }
}
export const courseEntries = (Object.keys(cards) as (keyof typeof cards)[]).map(
  bookCard,
)
