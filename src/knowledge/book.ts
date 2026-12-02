import type { Bridge, LessonEdges } from './types'
import { bookPrimitives, p } from './book-primitives'
import { bookPatterns } from './book-patterns'
import { bookOperators } from './book-operators'
import { bookOptimization } from './book-optimization'

export const bookNodes = [...bookPrimitives, ...bookPatterns, ...bookOptimization, ...bookOperators]
const ask = (id: string, en: string, zh: string): Bridge => ({ id, ask: p(en, zh) })

export const bookEdges: LessonEdges = {
  'nielsen-neurons': [
    ask(
      'book-sigmoid',
      'With my two switches and bias, how far open is the smooth gate?',
      '按我选的两个开关和偏置，平滑门开了多少？',
    ),
  ],
  'nielsen-digits': [
    ask('book-pixel', 'Which input wire reads the pixel I flipped?', '我翻转的像素连到第几个输入格？'),
    ask(
      'vector',
      'Which label owns the largest output entry for this glyph?',
      '当前字形的输出行中，最大读数对应哪个标签？',
    ),
  ],
  'nielsen-descent': [
    ask(
      'book-mean',
      'Which signed slope does my selected batch pass to the weight?',
      '我选的小批量给权重传去多大的平均斜率？',
    ),
    ask(
      'gradient',
      'How far does this learning rate move the weight against the batch slope?',
      '按当前步长沿批次斜率的反方向走，权重最后落在哪？',
    ),
  ],
  'nielsen-ch2-matrix-forward': [
    ask(
      'affine',
      'How do the first row of weights and its bias form one hidden score?',
      '第一行权重和偏置怎样合成一个隐藏元的总分？',
    ),
    ask(
      'book-chain',
      'What happens to the first hidden error when its own gate is applied?',
      '第一隐藏元的误差信号乘以它自己的门斜率之后还剩多少？',
    ),
  ],
  'nielsen-ch2-bp-equations': [
    ask(
      'book-chain',
      'How does the error reaching this output become a weight gradient?',
      '传到这个输出的误差怎样变成权重梯度？',
    ),
  ],
  'nielsen-ch2-minibatch-step': [
    ask(
      'book-mean',
      'What happens when the sample gradients for this weight disagree?',
      '样本给这个权重的梯度方向有分歧时，怎样合并？',
    ),
  ],
  'nielsen-ch2-speed-big-picture': [
    ask(
      'gradient',
      'How many forward evaluations does this one-sided slope check need for all parameters?',
      '用单侧差分检查当前所有参数的斜率，需要前向计算多少次？',
    ),
  ],
  'nielsen-ch3-cross-entropy-softmax': [
    ask(
      'book-sigmoid',
      'Why is the quadratic-loss gradient smaller at my chosen score?',
      '为什么在我选的总分下，平方损失的梯度更小？',
    ),
    ask(
      'probability',
      'How much probability does the correct label keep after boosting its rival?',
      '提高竞争类别得分后，正确标签还分到多少概率？',
    ),
  ],
  'nielsen-ch3-overfitting-l1-l2': [
    ask(
      'book-heldout',
      'Which error measures the fit on the unseen validation points?',
      '哪个误差能反映对未参与拟合的验证点预测得怎样？',
    ),
    ask(
      'book-shrink',
      'How many fitted coefficients remain above the sparsity cutoff?',
      '按当前拟合与惩罚强度，有多少个系数超过稀疏度统计的阈值？',
    ),
  ],
  'nielsen-ch3-dropout-augmentation': [
    ask(
      'dropout',
      'How many hidden outputs in this displayed training mask still contribute?',
      '这次显示的训练掩码保留了几个隐藏元的输出？',
    ),
    ask(
      'mix',
      'How does the average training logit compare with test-time scaling here?',
      '当前设置下，对训练掩码取平均后，能得到哪个测试时的分数？',
    ),
  ],
  'nielsen-ch3-weight-init': [
    ask(
      'spread',
      'With this many inputs, how wide is the naive starting-score distribution?',
      '在当前输入数量下，朴素初始化所得总分的分布有多宽？',
    ),
  ],
  'nielsen-ch3-hyperparams-splits': [
    ask(
      'book-heldout',
      'When does patience expire on this validation curve?',
      '按当前验证曲线和耐心值，训练在哪一轮停止？',
    ),
  ],
  'nielsen-ch3-momentum-neurons-stories': [
    ask(
      'book-velocity',
      'How much of a previous move survives at my current momentum setting?',
      '我选择的动量系数能把上一步位移保留多少？',
    ),
  ],
  'nielsen-bumps': [
    ask(
      'book-interval',
      'At my probe position, how much remains after subtracting the two gates?',
      '在我的探测位置，两扇门相减后还剩多少？',
    ),
  ],
  'nielsen-approximation': [
    ask(
      'book-interval',
      'How wide is a single interval with this many plateaus?',
      '按现在的平台数，一个区间有多宽？',
    ),
  ],
  'nielsen-towers': [
    ask(
      'book-interval',
      'Does the current point open both one-dimensional gates at once?',
      '当前探测点能同时打开两个方向的门吗？',
    ),
  ],
  'nielsen-ch5-vanishing-exploding': [
    ask(
      'book-chain',
      'What first-layer gradient arrives after multiplying through this depth?',
      '沿当前深度把局部倍率逐层相乘，第一层收到多少梯度？',
    ),
  ],
  'nielsen-ch5-wide-matrix-products': [
    ask(
      'dot',
      'What first coordinate returns if only the first output sends an error?',
      '若只有第一个输出传回误差，起点误差的第一个坐标是多少？',
    ),
  ],
  'nielsen-ch5-other-obstacles': [
    ask(
      'book-sigmoid',
      'How responsive is the first layer with my chosen activation and scale?',
      '按我选的激活和初始化尺度，第一层平均有多敏感？',
    ),
  ],
  'nielsen-convolution': [
    ask(
      'book-window',
      'What response does the current filter produce at this window?',
      '在我选的窗口处，当前滤镜的响应是多少？',
    ),
    ask(
      'book-pool',
      'Which value survives pooling at this filter position?',
      '当前滤镜位置所属的池化块会留下哪个数？',
    ),
  ],
  'nielsen-train-convnet': [
    ask(
      'book-branches',
      'How much does one shared filter weight move when all its uses vote?',
      '把所有位置的贡献汇总后，一个共享滤镜权重会移动多少？',
    ),
    ask(
      'probability',
      'What probability did the selected reference class receive before the filter update?',
      '滤镜更新之前，所选真实类别分到多少概率？',
    ),
  ],
  'nielsen-vision-evaluation': [
    ask(
      'mix',
      'How much ensemble probability goes to the selected true class?',
      '按当前混合比例，真实类别分到多少集成概率？',
    ),
  ],
  'nielsen-sequence-memory': [
    ask(
      'book-chain',
      'How much of the starting memory survives repeated multiplication by this gate?',
      '反复乘以当前遗忘门之后，原来的记忆还剩多少？',
    ),
  ],
  'nielsen-generative-models': [
    ask(
      'book-sigmoid',
      'Given this visible bit, what is the probability that the hidden bit is on?',
      '固定当前可见位后，隐藏位取 1 的概率是多少？',
    ),
  ],
  'nielsen-feedback': [
    ask(
      'book-sample',
      'Which unfamiliar requests actually enter my feedback measurement?',
      '哪些陌生请求实际进入了当前的反馈统计？',
    ),
  ],
  'nielsen-simple-rules': [
    ask(
      'book-sample',
      'Do my observations reach the one position where these two rules disagree?',
      '现有的观测有没有覆盖两条规则给出不同预测的那一格？',
    ),
  ],
}
